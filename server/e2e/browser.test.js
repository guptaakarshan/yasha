import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import mongoose from 'mongoose';
import { connectDB } from '../src/config/db.js';
import { databaseConfig } from '../src/config/env.js';
import { connectDevTools, waitFor } from './cdp.js';

const origin = 'http://localhost:5191';
const blockedAssets = ['https://fonts.googleapis.com/*', 'https://fonts.gstatic.com/*', 'https://accounts.google.com/*'];

function launch(executable, args, options) {
  const child = spawn(executable, args, { ...options, stdio: ['ignore', 'pipe', 'pipe'] });
  let output = '';
  for (const stream of [child.stdout, child.stderr]) {
    stream.on('data', chunk => { output = (output + chunk).slice(-5000); });
  }
  let failure;
  child.on('error', error => { failure = error; });
  const diagnostics = () => output ? '\n' + output : '';
  function assertRunning(name) {
    if (failure || child.exitCode !== null || child.signalCode !== null) {
      throw new Error(name + ' exited during startup' + diagnostics(), { cause: failure });
    }
  }
  return { child, assertRunning, diagnostics };
}

test('seeded storefront, isolated shopping, address management and COD placement', { timeout: 150000 }, async () => {
  databaseConfig();
  process.env.CLIENT_ORIGIN = origin;
  const { default: app } = await import('../src/app.js');
  await connectDB();
  let api, vite, chrome, cdp;
  try {
    const { default: Product } = await import('../src/models/Product.js');
    const { default: Variant } = await import('../src/models/Variant.js');
    const {seedDevelopmentCatalog}=await import('../src/services/developmentSeed.js');
    await seedDevelopmentCatalog({stock:20});
    await Product.updateOne({id:'garam-masala'},{$set:{galleryImages:[
      {src:'/images/flours/jowar-flour.jpg',alt:'Test front photo',label:'Front'},
      {src:'/e2e-missing-photo.png',alt:'Test broken photo',label:'Back'},
    ]}});
    await Variant.updateMany({variantId:{$in:['seed-garam-masala-v2','seed-garam-masala-v3']}},{$set:{images:[]}});
    await Variant.updateOne({variantId:'seed-garam-masala-v1'},{$set:{images:[
      {src:'/images/flours/channa-flour.jpg',alt:'Test jar photo'},
    ]}});
    const {default:StoreSettings}=await import('../src/models/StoreSettings.js');
    const {developmentCheckoutRules}=await import('../src/seeds/checkoutDevelopmentRules.js');
    await StoreSettings.create({environment:'development',source:'development-example',rules:developmentCheckoutRules,approvedForProduction:false});
    const fixture = await Product.create({id:'browser-catalog',slug:'browser-catalog',name:'Browser Catalog Flour',category:'Flours',status:'published',catalogVersion:2,desc:'Test fixture',shortDescription:'Test fixture',size:'100g',price:12,image:'/favicon.svg'});
    await Variant.create({product:fixture._id,variantId:'browser-variant',sku:'BROWSER-SKU',name:'100g',packageSize:100,unit:'g',sellingPricePaise:1234,mrpPaise:1500,weightGrams:100,available:true,onHand:5});
    api = app.listen(0, '127.0.0.1');
    await once(api, 'listening');
    vite = launch(process.execPath, ['node_modules/vite/bin/vite.js', '--host', 'localhost', '--port', '5191', '--strictPort'],
      { cwd: '../storefront-react', env: { ...process.env, API_PROXY_TARGET: `http://127.0.0.1:${api.address().port}`, VITE_API_BASE_URL: '/api' } });
    await waitFor('Vite with a ready API proxy', async () => {
      vite.assertRunning('Vite');
      try {
        const response = await fetch(origin + '/api/ready', { signal: AbortSignal.timeout(1000) });
        return response.ok && (await response.json()).success;
      } catch { return false; }
    }, { diagnostics: vite.diagnostics });

    const profile = await mkdtemp(join(tmpdir(), 'yasha-browser-'));
    const executable = process.env.CHROME_PATH || (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : 'google-chrome');
    chrome = launch(executable, ['--headless=new', '--no-sandbox', '--disable-gpu', '--remote-debugging-port=0',
      `--user-data-dir=${profile}`, 'about:blank']);
    const page = await waitFor('Chrome DevTools page (set CHROME_PATH if needed)', async () => {
      chrome.assertRunning('Chrome');
      try {
        const [port] = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split(/\r?\n/);
        const pages = await (await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(1000) })).json();
        return pages.find(target => target.type === 'page' && target.webSocketDebuggerUrl);
      } catch { return false; }
    }, { diagnostics: chrome.diagnostics });
    cdp = await connectDevTools(page.webSocketDebuggerUrl);
    const { command, evaluate, navigate, reload } = cdp;
    await command('Network.enable');
    await command('Network.setBlockedURLs', { urls: blockedAssets });
    await navigate(origin + '/');
    const result = await evaluate('Storefront, catalog and authentication', `(async () => {
      if (!/yasha/i.test(document.querySelector('#root')?.textContent || '')) throw new Error('Storefront did not render: ' + document.body.textContent.slice(0, 300));
      const ready = await (await fetch('/api/ready')).json();
      if (!ready.success) throw new Error('Database not ready');
      const { navigate } = await import('/src/services/router.js');
      const waitFor = async predicate => { for(let i=0;i<80;i++){ if(predicate()) return; await new Promise(resolve=>setTimeout(resolve,100)); } throw new Error('Route/catalog did not render: '+location.href+' '+document.body.textContent.slice(-1600)); };
      navigate('/category/spices?filter=under-200&availability=in-stock&sort=price-asc');
      await waitFor(()=>document.querySelector('h1')?.textContent==='Spices');
      const category=document.querySelector('select[aria-label="Category"]');
      category.value='Roasted Namkeen';category.dispatchEvent(new Event('change',{bubbles:true}));
      await waitFor(()=>location.pathname==='/products');
      const filters=new URLSearchParams(location.search);
      if(filters.get('category')!=='Roasted Namkeen'||filters.get('filter')!=='under-200'||filters.get('availability')!=='in-stock'||filters.get('sort')!=='price-asc')throw new Error('Changing category lost active filters');
      navigate('/products?search=Browser&availability=in-stock&sort=price-asc');
      await waitFor(()=>document.body.textContent.includes('Browser Catalog Flour'));
      await waitFor(()=>!document.body.textContent.includes('Loading shopping data'));
      document.querySelector('button[aria-label="Toggle wishlist"]').click();
      await waitFor(()=>JSON.parse(localStorage.getItem('yasha_guest_shopping_v1')||'{}').wishlist?.includes('browser-catalog'));
      const addButton = [...document.querySelectorAll('button')].find(button=>button.textContent.includes('Add to Cart'));
      if(!addButton) throw new Error('No catalog cart action'); addButton.click();
      navigate('/cart');
      await waitFor(()=>document.body.textContent.includes('BROWSER-SKU'));
      if(!localStorage.getItem('yasha_guest_shopping_v1')?.includes('browser-variant')) throw new Error('Guest cart did not persist');
      navigate('/products/browser-catalog');
      await waitFor(()=>document.querySelector('h1')?.textContent.includes('Browser Catalog Flour'));
      history.back(); await waitFor(()=>location.pathname === '/cart');
      history.forward(); await waitFor(()=>location.pathname === '/products/browser-catalog');
      const direct = await fetch('/products/browser-catalog'); if(!direct.ok) throw new Error('Direct product URL failed');
      navigate('/products/garam-masala');
      await waitFor(()=>document.querySelector('h1')?.textContent.includes('Homemade Garam Masala'));
      const gallery=()=>document.querySelector('[aria-label="Product gallery"]');
      await waitFor(()=>gallery()?.querySelector('[aria-label="Next photo"]'));
      gallery().querySelector('[aria-label="Next photo"]').click();
      await waitFor(()=>gallery().textContent.includes('Photo unavailable'));
      gallery().querySelector('[aria-label="Previous photo"]').click();
      await waitFor(()=>gallery().querySelector('img')?.naturalWidth>0);
      gallery().querySelector('[aria-label="Enlarge product photo"]').click();
      await waitFor(()=>gallery().querySelector('dialog').open);
      [...gallery().querySelectorAll('dialog button')].find(button=>button.textContent==='Close photo').click();
      const choose=label=>[...document.querySelectorAll('button')].find(b=>b.textContent.includes(label));
      const addPackage=async (label,price)=>{
        choose(label).click();
        const add=()=>[...document.querySelectorAll('main button')].find(b=>b.textContent.includes('Add to Cart')&&b.textContent.includes(price));
        await waitFor(add);
        add().click();
      };
      await addPackage('100g Glass Jar','204.00');
      await waitFor(()=>gallery().querySelector('img')?.alt==='Test jar photo');
      if(gallery().querySelector('[aria-label="Next photo"]'))throw new Error('A single variant image must not show gallery navigation');
      await waitFor(()=>JSON.parse(localStorage.getItem('yasha_guest_shopping_v1')||'{}').items?.some(i=>i.variantId==='seed-garam-masala-v1'));
      await addPackage('500g Refill','528.00');
      await waitFor(()=>JSON.parse(localStorage.getItem('yasha_guest_shopping_v1')||'{}').items?.some(i=>i.variantId==='seed-garam-masala-v3'));
      document.querySelector('button[aria-label="Toggle wishlist"]').click();
      await waitFor(()=>JSON.parse(localStorage.getItem('yasha_guest_shopping_v1')||'{}').wishlist?.includes('garam-masala'));
      navigate('/wishlist');await waitFor(()=>document.querySelectorAll('article').length===2);
      navigate('/');
      const auth = await import('/src/services/authService.js');
      const { apiFetch, readJson, configureSession } = await import('/src/services/client.js');
      const email = 'browser-' + Date.now() + '@example.com';
      const registered = await auth.registerUser({ name: 'Browser QA', email, password: 'Password123!' });
      if (!registered.accessToken) throw new Error('Registration failed');
      await auth.logoutUser();
      const login = await auth.loginUser({ email, password: 'Password123!' });
      let token = login.accessToken;
      configureSession({ getToken: () => token, refresh: async () => { const data = await auth.refreshSession(); token = data?.accessToken; return token; } });
      const me = await readJson(await apiFetch('/api/auth/me'));
      const restored = await auth.refreshSession();
      if (!restored.accessToken) throw new Error('Cookie restoration failed');
      token = restored.accessToken;
      const orders = await readJson(await apiFetch('/api/orders/my-orders'));
      if (!Array.isArray(orders.data) || orders.data.length) throw new Error('Empty orders failed');
      await auth.logoutUser();
      if (await auth.refreshSession() !== null) throw new Error('Logout did not revoke cookie');
      return { rendered: true, authenticated: !!me.success, emptyOrders: true, logout: true };
    })()`);
    assert.deepEqual(result, { rendered: true, authenticated: true, emptyOrders: true, logout: true });
    await navigate(origin + '/products/browser-catalog');
    await reload(origin + '/products/browser-catalog');
    const refreshed = await evaluate('Product reload', `(async()=>{for(let i=0;i<80;i++){if(document.querySelector('h1')?.textContent.includes('Browser Catalog Flour'))return true;await new Promise(r=>setTimeout(r,100));}return false;})()`);
    assert.equal(refreshed, true, 'Direct product reload must fetch and render the product');
    await navigate(origin + '/cart');
    await reload(origin + '/cart');
    const cartReload=await evaluate('Guest cart reload', `(async()=>{for(let i=0;i<80;i++){if(document.body.textContent.includes('BROWSER-SKU'))return true;await new Promise(r=>setTimeout(r,100));}return false;})()`);
    assert.equal(cartReload,true,'Guest cart survives refresh');
    await command('Network.setBlockedURLs', { urls: [...blockedAssets, origin + '/api/wishlist/validate'] });
    await reload(origin + '/cart');
    const partial=await evaluate('Wishlist outage with a usable cart', `(async()=>{
      for(let i=0;i<100;i++){
        const text=document.body.textContent;
        if(text.includes('Favourites:')&&document.querySelector('main')?.textContent.includes('BROWSER-SKU')){
          const next=[...document.querySelectorAll('button')].find(b=>b.textContent==='Proceed to checkout');
          if(next&&!next.disabled&&!text.includes('Your cart is empty'))return true;
        }
        await new Promise(r=>setTimeout(r,100));
      }
      throw new Error('Cart was not usable with the wishlist endpoint blocked. Main content: '+document.querySelector('main')?.textContent.slice(0,500));
    })()`);
    assert.equal(partial,true,'A wishlist outage must leave the cart usable');
    await command('Network.setBlockedURLs',{urls:blockedAssets});
    const removal=await evaluate('Wishlist recovery and removal', `(async()=>{
      const {navigate}=await import('/src/services/router.js');
      const wait=async test=>{for(let i=0;i<100;i++){const result=test();if(result)return result;await new Promise(r=>setTimeout(r,100));}throw new Error('Wishlist recovery failed: '+location.pathname);};
      const retry=await wait(()=>[...document.querySelectorAll('button')].find(b=>b.textContent==='Retry shopping'));retry.click();
      navigate('/wishlist');
      const findProduct=()=>[...document.querySelectorAll('article')].find(card=>card.querySelector('h3')?.textContent.includes('Browser Catalog Flour'));
      const heart=await wait(()=>findProduct()?.querySelector('button[aria-label="Toggle wishlist"]'));
      heart.click();
      await wait(()=>JSON.parse(localStorage.getItem('yasha_guest_shopping_v1')).wishlist.length===1&&!findProduct());
      navigate('/products/browser-catalog');
      const favorite=await wait(()=>document.querySelector('h1')?.textContent.includes('Browser Catalog Flour')&&document.querySelector('button[aria-label="Toggle wishlist"]'));
      favorite.click();
      const ids=()=>JSON.parse(localStorage.getItem('yasha_guest_shopping_v1')).wishlist;
      await wait(()=>ids().includes('browser-catalog'));
      const related=await wait(()=>document.querySelector('main article button[aria-label="Toggle wishlist"]'));
      related.click();
      await wait(()=>ids().length===3&&ids().includes('browser-catalog'));
      related.click();
      await wait(()=>ids().length===2&&ids().includes('browser-catalog'));
      return true;
    })()`);
    assert.equal(removal,true);
    const accounts = await evaluate('Account isolation', `(async()=>{
      const {navigate}=await import('/src/services/router.js');
      const auth=await import('/src/services/authService.js');
      const pause=ms=>new Promise(r=>setTimeout(r,ms));
      const wait=async fn=>{for(let i=0;i<150;i++){if(fn())return;await pause(100);}throw new Error('Account UI assertion failed: '+location.pathname+' '+document.body.textContent.slice(0,600));};
      const stamp=Date.now();const emailA='ui-a-'+stamp+'@example.com';const emailB='ui-b-'+stamp+'@example.com';
      await auth.registerUser({name:'UI Account A',email:emailA,password:'Password123!'});await auth.logoutUser();
      await auth.registerUser({name:'UI Account B',email:emailB,password:'Password123!'});await auth.logoutUser();
      const login=async email=>{
        navigate('/account');await wait(()=>document.querySelector('input[placeholder="name@family.com"]'));
        const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
        const input=document.querySelector('input[placeholder="name@family.com"]');setter.call(input,email);input.dispatchEvent(new Event('input',{bubbles:true}));
        const password=document.querySelector('input[type="password"]');setter.call(password,'Password123!');password.dispatchEvent(new Event('input',{bubbles:true}));
        await new Promise(resolve => requestAnimationFrame(resolve));input.closest('form').requestSubmit();await wait(()=>location.pathname!=='/account');
        await wait(()=>!document.body.textContent.includes('Loading shopping data'));
      };
      const logout=async()=>{navigate('/account');await wait(()=>[...document.querySelectorAll('button')].some(b=>b.textContent.trim().endsWith('Sign Out')));[...document.querySelectorAll('button')].find(b=>b.textContent.trim().endsWith('Sign Out')).click();await wait(()=>location.pathname!=='/account');};
      await login(emailA);navigate('/wishlist');await wait(()=>document.querySelectorAll('article').length===2);navigate('/cart');await wait(()=>document.body.textContent.includes('BROWSER-SKU'));
      await logout();navigate('/cart');await wait(()=>document.body.textContent.includes('Your cart is empty'));
      if(document.body.textContent.includes('BROWSER-SKU'))throw new Error('Private account cart leaked to guest');
      await login(emailB);navigate('/wishlist');await wait(()=>document.body.textContent.includes('No favourites saved yet'));navigate('/cart');await wait(()=>document.body.textContent.includes('Your cart is empty'));
      if(document.body.textContent.includes('BROWSER-SKU'))throw new Error('Account A cart leaked to B');
      await logout();await login(emailA);navigate('/cart');await wait(()=>document.body.textContent.includes('BROWSER-SKU'));
      return true;
    })()`);
    assert.equal(accounts,true,'Actual UI login/logout must isolate accounts and merge guest cart');
    const checkout=await evaluate('Checkout and saved addresses', `(async()=>{
      const {navigate}=await import('/src/services/router.js');const pause=ms=>new Promise(r=>setTimeout(r,ms));
      const wait=async fn=>{for(let i=0;i<150;i++){if(fn())return;await pause(100);}throw new Error('Checkout UI failed: '+document.body.textContent.slice(-1500));};
      navigate('/checkout');await wait(()=>document.querySelector('select[aria-label="Delivery method"]')?.options.length>1);
      const fill=async(label,value)=>{const input=document.querySelector('input[aria-label="'+label+'"]');if(!input)throw new Error('Missing input '+label);Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,value);input.dispatchEvent(new Event('input',{bubbles:true}));await new Promise(resolve => requestAnimationFrame(resolve));};
      await fill('Contact name','Checkout UI');await fill('Contact email','checkout-ui@example.com');await fill('Contact phone','9999911111');
      await fill('Shipping Full name','Checkout UI');await fill('Shipping Phone','9999911111');await fill('Shipping Address line 1','10 Test Lane');await fill('Shipping City','New Delhi');await fill('Shipping State','Delhi');await fill('Shipping PIN code','110001');
      document.querySelector('form').requestSubmit();document.querySelector('form').requestSubmit();
      await wait(()=>document.querySelector('section[aria-label="Final checkout review"]'));
      if(!document.body.textContent.includes('Total: INR 744.34'))throw new Error('Server quote total mismatch');
      [...document.querySelectorAll('button')].find(b=>b.textContent==='Validate final review').click();await wait(()=>document.body.textContent.includes('Quote validated. No order has been placed.'));
      [...document.querySelectorAll('button')].find(b=>b.textContent==='Save as new').click();await wait(()=>document.querySelector('select[aria-label="Saved shipping address"]')?.options.length===2);
      const select=document.querySelector('select[aria-label="Saved shipping address"]');select.value=select.options[1].value;select.dispatchEvent(new Event('change',{bubbles:true}));await wait(()=>document.querySelector('input[aria-label="Shipping Address line 1"]')?.value==='10 Test Lane');
      await fill('Shipping Address line 1','11 Updated Lane');[...document.querySelectorAll('button')].find(b=>b.textContent==='Update selected').click();await wait(()=>document.querySelector('select[aria-label="Saved shipping address"]').textContent.includes('11 Updated Lane'));
      await fill('Shipping PIN code','999999');document.querySelector('form').requestSubmit();await wait(()=>document.body.textContent.includes('Delivery is not available for this PIN code'));
      if(document.querySelector('input[aria-label="Shipping Address line 1"]').value!=='11 Updated Lane')throw new Error('Checkout input lost after failure');
      await fill('Shipping PIN code','110001');document.querySelector('form').requestSubmit();await wait(()=>document.querySelector('section[aria-label="Final checkout review"]'));
      return true;
    })()`);
    assert.equal(checkout, true);
    for (const width of [390, 768, 1440]) {
      await command('Emulation.setDeviceMetricsOverride', {width, height:900, deviceScaleFactor:1, mobile:width===390});
      const layout = await evaluate('Checkout viewport', `new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve({
        width: document.documentElement.clientWidth,
        documentWidth: document.documentElement.scrollWidth,
        checkout: !!document.querySelector('section[aria-label="Final checkout review"]'),
        overflow: [...document.querySelectorAll('#root *')].filter(e=>e.getBoundingClientRect().right>document.documentElement.clientWidth+2).slice(0,5).map(e=>[e.tagName,e.className,e.getBoundingClientRect().right])
      }))))`);
      const value = layout;
      assert.ok(value.checkout, 'Checkout review rendered at ' + width);
      assert.ok(value.documentWidth <= value.width + 1, 'Checkout fits viewport at ' + width + ' ' + JSON.stringify(value));
    }
    const {default:CheckoutQuote}=await import('../src/models/CheckoutQuote.js');const {default:Order}=await import('../src/models/Order.js');
    assert.equal(await CheckoutQuote.countDocuments({'input.contact.email':'checkout-ui@example.com'}),2,'Repeated submit must not create duplicate quotes');
    const placed=await evaluate('Account COD placement', `(async()=>{
      const pause=ms=>new Promise(r=>setTimeout(r,ms));
      const wait=async fn=>{for(let i=0;i<150;i++){if(fn())return;await pause(100);}throw new Error('COD placement UI failed: '+location.pathname+' '+document.body.textContent.slice(-1600));};
      const button=[...document.querySelectorAll('button')].find(b=>b.textContent==='Place COD order');
      button.click();button.click();
      await wait(()=>location.pathname.startsWith('/orders/')&&document.body.textContent.includes('Your order is confirmed.'));
      if(!document.body.textContent.includes('Amount due on delivery'))throw new Error('COD amount due absent');
      return location.pathname;
    })()`);
    const orderPath=placed;
    const persisted=await Order.findOne({orderNumber:orderPath.slice(8)});
    assert.equal(await Order.countDocuments({}),1);
    assert.equal(persisted.paymentStatus,'pending');
    assert.equal(persisted.snapshot.totals.totalPaise,74434);
    assert.equal(persisted.cartCleared,true);
    assert.equal((await Variant.findOne({variantId:'browser-variant'})).onHand,4);
    await reload(origin + orderPath);
    const confirmed=await evaluate('Account confirmation reload', `(async()=>{
      for(let i=0;i<100;i++){if(document.body.textContent.includes('Your order is confirmed.'))return true;await new Promise(r=>setTimeout(r,100));}return false;
    })()`);
    assert.equal(confirmed,true,'Confirmation persists across refresh');
    const guestOrder=await evaluate('Guest COD and lost-response retry', `(async()=>{
      const {navigate}=await import('/src/services/router.js');
      const pause=ms=>new Promise(r=>setTimeout(r,ms));
      const wait=async fn=>{for(let i=0;i<150;i++){if(fn())return;await pause(100);}throw new Error('Guest checkout UI failed: '+location.pathname+' '+document.body.textContent.slice(-1500));};
      const button=text=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===text);
      navigate('/cart');await wait(()=>document.body.textContent.includes('Your cart is empty'));
      navigate('/account');const signOut=()=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim().endsWith('Sign Out'));await wait(signOut);signOut().click();await wait(()=>location.pathname!=='/account');
      navigate(${JSON.stringify(orderPath)});await wait(()=>document.body.textContent.includes('Sign in or open this order'));
      navigate('/products/browser-catalog');const add=()=>[...document.querySelectorAll('button')].find(b=>b.textContent.includes('Add to Cart')&&b.textContent.includes('12.34'));await wait(add);add().click();
      navigate('/cart');await wait(()=>document.body.textContent.includes('BROWSER-SKU'));
      navigate('/checkout');await wait(()=>document.querySelector('select[aria-label="Delivery method"]')?.options.length>1);
      const fill=async(label,value)=>{const input=document.querySelector('input[aria-label="'+label+'"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,value);input.dispatchEvent(new Event('input',{bubbles:true}));await new Promise(resolve => requestAnimationFrame(resolve));};
      await fill('Contact name','Guest QA');await fill('Contact email','guest-ui@example.com');await fill('Contact phone','9999911111');
      await fill('Shipping Full name','Guest QA');await fill('Shipping Phone','9999911111');await fill('Shipping Address line 1','20 Test Lane');await fill('Shipping City','New Delhi');await fill('Shipping State','Delhi');await fill('Shipping PIN code','110001');
      document.querySelector('form').requestSubmit();await wait(()=>button('Place COD order'));
      const originalFetch=window.fetch;
      window.fetch=async (...args)=>{
        const result=await originalFetch(...args);
        if(String(args[0]).endsWith('/api/checkout/orders')) throw new TypeError('Lost placement response');
        return result;
      };
      button('Place COD order').click();
      await wait(()=>document.body.textContent.includes('Unable to reach the server'));
      if(!localStorage.getItem('yasha_guest_shopping_v1')?.includes('browser-variant'))throw new Error('Cart cleared before confirmation');
      window.fetch=originalFetch;
      button('Retry order placement').click();
      await wait(()=>location.pathname.startsWith('/orders/')&&document.body.textContent.includes('Your order is confirmed.'));
      const placedPath=location.pathname;
      navigate('/cart');await wait(()=>document.body.textContent.includes('Your cart is empty'));
      navigate(placedPath);await wait(()=>document.body.textContent.includes('Your order is confirmed.'));
      return placedPath;
    })()`);
    const guestPath=guestOrder;
    assert.ok(guestPath.startsWith('/orders/'));
    assert.equal(await Order.countDocuments({}),2);
    const guestRecord=await Order.findOne({orderNumber:guestPath.slice(8)}).select('+idempotencyKey');
    assert.equal(guestRecord.user,null);
    assert.notEqual(guestRecord.idempotencyKey,guestRecord.quoteId,'Guest placement is idempotent across quotes for the same cart version');
    assert.equal((await Variant.findOne({variantId:'browser-variant'})).onHand,3);
    await reload(origin + guestPath);
    const guestReload=await evaluate('Guest confirmation reload', `(async()=>{
      for(let i=0;i<100;i++){if(document.body.textContent.includes('Your order is confirmed.'))return true;await new Promise(r=>setTimeout(r,100));}return false;
    })()`);
    assert.equal(guestReload,true,'Guest access cookie survives refresh');
    for (const width of [390,768,1440]) {
      await command('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:width===390});
      const view=await evaluate('Confirmation viewport', `new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve({
        viewport:document.documentElement.clientWidth,
        scrollWidth:document.documentElement.scrollWidth,
        confirmed:document.body.textContent.includes('Your order is confirmed.')
      }))))`);
      const size=view;
      assert.ok(size.confirmed&&size.scrollWidth<=size.viewport+1,'Order confirmation fits viewport '+width+' '+JSON.stringify(size));
    }
    await navigate(origin + '/products/browser-catalog');
    await waitFor('product gallery',()=>evaluate('product gallery',`!!document.querySelector('[aria-label="Product gallery"]')`));
    for (const width of [360, 768, 1440]) {
      await command('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:width===360});
      const layout = await evaluate('Product layout', `new Promise(resolve => requestAnimationFrame(() => resolve({
        gallery: !!document.querySelector('[aria-label="Product gallery"]'),
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth
      })))`);
      assert.deepEqual(layout,{gallery:true,overflow:false},'Product layout at width '+width);
    }
    assert.equal(await evaluate('Buy Now', `(async()=>{
      const wait=async check=>{for(let i=0;i<100;i++){if(check())return;await new Promise(r=>setTimeout(r,100));}throw new Error('Buy Now not ready at '+location.pathname);};
      await wait(()=>!document.body.textContent.includes('Loading shopping data'));
      [...document.querySelectorAll('button')].find(button=>button.textContent==='Buy Now').click();
      await wait(()=>location.pathname==='/checkout'&&document.body.textContent.includes('Browser Catalog Flour'));
      return true;
    })()`),true);
  } finally {
    cdp?.close();
    chrome?.child.kill();
    vite?.child.kill();
    if (api?.listening) await new Promise(resolve => api.close(resolve));
    try { await mongoose.connection.dropDatabase(); } finally { await mongoose.disconnect(); }
  }
});
