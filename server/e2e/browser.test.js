import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import mongoose from 'mongoose';
import { connectDB } from '../src/config/db.js';
import { databaseConfig } from '../src/config/env.js';

test('seeded storefront, isolated shopping, address management and COD placement', { timeout: 150000 }, async () => {
  databaseConfig();
  process.env.CLIENT_ORIGIN = 'http://localhost:5191';
  const { default: app } = await import('../src/app.js');
  await connectDB();
  const { default: Product } = await import('../src/models/Product.js');
  const { default: Variant } = await import('../src/models/Variant.js');
  const {seedDevelopmentCatalog}=await import('../src/services/developmentSeed.js');
  await seedDevelopmentCatalog({stock:20});
  const {default:StoreSettings}=await import('../src/models/StoreSettings.js');
  const {developmentCheckoutRules}=await import('../src/seeds/checkoutDevelopmentRules.js');
  await StoreSettings.create({environment:'development',source:'development-example',rules:developmentCheckoutRules,approvedForProduction:false});
  const fixture = await Product.create({id:'browser-catalog',slug:'browser-catalog',name:'Browser Catalog Flour',category:'Flours',status:'published',catalogVersion:2,desc:'Test fixture',shortDescription:'Test fixture',size:'100g',price:12,image:'/favicon.svg'});
  await Variant.create({product:fixture._id,variantId:'browser-variant',sku:'BROWSER-SKU',name:'100g',packageSize:100,unit:'g',sellingPricePaise:1234,mrpPaise:1500,weightGrams:100,available:true,onHand:5});
  const api = app.listen(0, '127.0.0.1');
  await new Promise(resolve => api.once('listening', resolve));
  const vite = spawn(process.execPath, ['../storefront-react/node_modules/vite/bin/vite.js', '--host', 'localhost', '--port', '5191', '--strictPort'], { cwd: '../storefront-react', env: { ...process.env, API_PROXY_TARGET: `http://127.0.0.1:${api.address().port}`, VITE_API_BASE_URL: '/api' }, stdio: 'ignore' });
  let chrome; let socket;
  try {
    for (let i = 0; i < 80; i++) {
      try { if ((await fetch('http://localhost:5191')).ok) break; } catch { /* wait for Vite */ }
      await new Promise(resolve => setTimeout(resolve, 250));
    }
    const profile = await mkdtemp(join(tmpdir(), 'yasha-browser-'));
    const executable = process.env.CHROME_PATH || (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : 'google-chrome');
    chrome = spawn(executable, ['--headless=new', '--no-sandbox', '--disable-gpu', '--remote-debugging-port=9229', `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
    chrome.on('error', () => {});
    let pages;
    for (let i = 0; i < 80; i++) {
      try { pages = await (await fetch('http://localhost:9229/json/list')).json(); if (pages.length) break; } catch { /* wait for browser */ }
      await new Promise(resolve => setTimeout(resolve, 250));
    }
    assert.ok(pages?.length, 'Chrome must be installed (or set CHROME_PATH)');
    socket = new WebSocket(pages[0].webSocketDebuggerUrl);
    await new Promise(resolve => socket.addEventListener('open', resolve, { once: true }));
    let sequence = 0;
    const pending = new Map();
    const browserErrors = [];
    socket.addEventListener('message', event => { const message = JSON.parse(event.data); if (message.method === 'Runtime.exceptionThrown') browserErrors.push(message.params.exceptionDetails); if (message.id) { pending.get(message.id)?.(message); pending.delete(message.id); } });
    const command = (method, params) => new Promise(resolve => { const id = ++sequence; pending.set(id, resolve); socket.send(JSON.stringify({ id, method, params })); });
    await command('Runtime.enable', {});
    await command('Network.enable', {});
    await command('Network.setBlockedURLs', { urls:['https://fonts.googleapis.com/*','https://fonts.gstatic.com/*','https://accounts.google.com/*'] });
    await command('Page.navigate', { url: 'http://localhost:5191' });
    await new Promise(resolve => setTimeout(resolve, 3000));
    const result = await command('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: `(async () => {
      for (let i = 0; i < 60 && !/yasha/i.test(document.querySelector('#root')?.textContent || ''); i++) await new Promise(resolve => setTimeout(resolve, 250));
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
      const choose=label=>[...document.querySelectorAll('button')].find(b=>b.textContent.includes(label));
      choose('100g Glass Jar').click();await new Promise(r=>setTimeout(r,100));choose('Add to Cart').click();
      await waitFor(()=>JSON.parse(localStorage.getItem('yasha_guest_shopping_v1')||'{}').items?.some(i=>i.variantId==='seed-garam-masala-v1'));
      choose('500g Refill').click();await new Promise(r=>setTimeout(r,100));choose('Add to Cart').click();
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
    })()` });
    assert.equal(result.result?.exceptionDetails, undefined, JSON.stringify({evaluation:result.result?.exceptionDetails,browserErrors}));
    assert.deepEqual(result.result.result.value, { rendered: true, authenticated: true, emptyOrders: true, logout: true });
    await command('Page.navigate', { url: 'http://localhost:5191/products/browser-catalog' });
    await new Promise(resolve => setTimeout(resolve, 2000));
    await command('Page.reload', {});
    await new Promise(resolve => setTimeout(resolve, 2000));
    const refreshed = await command('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: `(async()=>{for(let i=0;i<80;i++){if(document.querySelector('h1')?.textContent.includes('Browser Catalog Flour'))return true;await new Promise(r=>setTimeout(r,100));}return false;})()` });
    assert.equal(refreshed.result.result.value, true, 'Direct product reload must fetch and render the product');
    await command('Page.navigate', { url: 'http://localhost:5191/cart' });
    await new Promise(resolve=>setTimeout(resolve,1500));
    await command('Page.reload', {});
    await new Promise(resolve=>setTimeout(resolve,1500));
    const cartReload=await command('Runtime.evaluate',{awaitPromise:true,returnByValue:true,expression:`(async()=>{for(let i=0;i<80;i++){if(document.body.textContent.includes('BROWSER-SKU'))return true;await new Promise(r=>setTimeout(r,100));}return false;})()`});
    assert.equal(cartReload.result.result.value,true,'Guest cart survives refresh');
    const blockedAssets=['https://fonts.googleapis.com/*','https://fonts.gstatic.com/*','https://accounts.google.com/*'];
    await command('Network.setBlockedURLs',{urls:[...blockedAssets,'*://localhost:5191/api/wishlist/validate']});
    await command('Page.reload',{});
    const partial=await command('Runtime.evaluate',{awaitPromise:true,returnByValue:true,expression:`(async()=>{
      for(let i=0;i<100;i++){
        const text=document.body.textContent;
        if(text.includes('Favourites:')&&document.querySelector('main')?.textContent.includes('BROWSER-SKU')){
          const next=[...document.querySelectorAll('button')].find(b=>b.textContent==='Proceed to checkout');
          return !!next&&!next.disabled&&!text.includes('Your cart is empty');
        }
        await new Promise(r=>setTimeout(r,100));
      }
      return false;
    })()`});
    assert.equal(partial.result.result.value,true,'A wishlist outage must leave the cart usable');
    await command('Network.setBlockedURLs',{urls:blockedAssets});
    const removal=await command('Runtime.evaluate',{awaitPromise:true,returnByValue:true,expression:`(async()=>{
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
    })()`});
    assert.equal(removal.result?.exceptionDetails,undefined,JSON.stringify(removal.result?.exceptionDetails));
    assert.equal(removal.result.result.value,true);
    const accounts = await command('Runtime.evaluate',{awaitPromise:true,returnByValue:true,expression:`(async()=>{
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
        await pause(100);input.closest('form').requestSubmit();await wait(()=>location.pathname!=='/account');
        await wait(()=>!document.body.textContent.includes('Loading shopping data'));
      };
      const logout=async()=>{navigate('/account');await wait(()=>[...document.querySelectorAll('button')].some(b=>b.textContent.trim().endsWith('Sign Out')));[...document.querySelectorAll('button')].find(b=>b.textContent.trim().endsWith('Sign Out')).click();await wait(()=>location.pathname!=='/account');await pause(300);};
      await login(emailA);navigate('/wishlist');await wait(()=>document.querySelectorAll('article').length===2);navigate('/cart');await wait(()=>document.body.textContent.includes('BROWSER-SKU'));
      await logout();navigate('/cart');await wait(()=>document.body.textContent.includes('Your cart is empty'));
      if(document.body.textContent.includes('BROWSER-SKU'))throw new Error('Private account cart leaked to guest');
      await login(emailB);navigate('/wishlist');await wait(()=>document.body.textContent.includes('No favourites saved yet'));navigate('/cart');await wait(()=>document.body.textContent.includes('Your cart is empty'));
      if(document.body.textContent.includes('BROWSER-SKU'))throw new Error('Account A cart leaked to B');
      await logout();await login(emailA);navigate('/cart');await wait(()=>document.body.textContent.includes('BROWSER-SKU'));
      return true;
    })()`});
    assert.equal(accounts.result?.exceptionDetails,undefined,JSON.stringify(accounts.result?.exceptionDetails));
    assert.equal(accounts.result.result.value,true,'Actual UI login/logout must isolate accounts and merge guest cart');
    const checkout=await command('Runtime.evaluate',{awaitPromise:true,returnByValue:true,expression:`(async()=>{
      const {navigate}=await import('/src/services/router.js');const pause=ms=>new Promise(r=>setTimeout(r,ms));
      const wait=async fn=>{for(let i=0;i<150;i++){if(fn())return;await pause(100);}throw new Error('Checkout UI failed: '+document.body.textContent.slice(-1500));};
      navigate('/checkout');await wait(()=>document.querySelector('select[aria-label="Delivery method"]')?.options.length>1);
      const fill=async(label,value)=>{const input=document.querySelector('input[aria-label="'+label+'"]');if(!input)throw new Error('Missing input '+label);Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,value);input.dispatchEvent(new Event('input',{bubbles:true}));await pause(30);};
      await fill('Contact name','Checkout UI');await fill('Contact email','checkout-ui@example.com');await fill('Contact phone','9999911111');
      await fill('Shipping Full name','Checkout UI');await fill('Shipping Phone','9999911111');await fill('Shipping Address line 1','10 Test Lane');await fill('Shipping City','New Delhi');await fill('Shipping State','Delhi');await fill('Shipping PIN code','110001');
      document.querySelector('form').requestSubmit();document.querySelector('form').requestSubmit();
      await wait(()=>document.querySelector('section[aria-label="Final checkout review"]'));
      if(!document.body.textContent.includes('Total: INR 744.34'))throw new Error('Server quote total mismatch');
      [...document.querySelectorAll('button')].find(b=>b.textContent==='Validate final review').click();await wait(()=>document.body.textContent.includes('Quote validated. No order has been placed.'));
      [...document.querySelectorAll('button')].find(b=>b.textContent==='Save as new').click();await wait(()=>document.querySelector('select[aria-label="Saved shipping address"]')?.options.length===2);
      const select=document.querySelector('select[aria-label="Saved shipping address"]');select.value=select.options[1].value;select.dispatchEvent(new Event('change',{bubbles:true}));await pause(100);
      await fill('Shipping Address line 1','11 Updated Lane');[...document.querySelectorAll('button')].find(b=>b.textContent==='Update selected').click();await wait(()=>document.querySelector('select[aria-label="Saved shipping address"]').textContent.includes('11 Updated Lane'));
      await fill('Shipping PIN code','999999');document.querySelector('form').requestSubmit();await wait(()=>document.body.textContent.includes('Delivery is not available for this PIN code'));
      if(document.querySelector('input[aria-label="Shipping Address line 1"]').value!=='11 Updated Lane')throw new Error('Checkout input lost after failure');
      await fill('Shipping PIN code','110001');document.querySelector('form').requestSubmit();await wait(()=>document.querySelector('section[aria-label="Final checkout review"]'));
      return true;
    })()`});
    assert.equal(checkout.result?.exceptionDetails,undefined,JSON.stringify(checkout.result?.exceptionDetails));assert.equal(checkout.result.result.value,true);
    for (const width of [390, 768, 1440]) {
      await command('Emulation.setDeviceMetricsOverride', {width, height:900, deviceScaleFactor:1, mobile:width===390});
      await new Promise(resolve => setTimeout(resolve, 150));
      const layout = await command('Runtime.evaluate', {returnByValue:true, expression:`({
        width: document.documentElement.clientWidth,
        documentWidth: document.documentElement.scrollWidth,
        checkout: !!document.querySelector('section[aria-label="Final checkout review"]'),
        overflow: [...document.querySelectorAll('#root *')].filter(e=>e.getBoundingClientRect().right>document.documentElement.clientWidth+2).slice(0,5).map(e=>[e.tagName,e.className,e.getBoundingClientRect().right])
      })`});
      const value = layout.result.result.value;
      assert.ok(value.checkout, 'Checkout review rendered at ' + width);
      assert.ok(value.documentWidth <= value.width + 1, 'Checkout fits viewport at ' + width + ' ' + JSON.stringify(value));
    }
    const {default:CheckoutQuote}=await import('../src/models/CheckoutQuote.js');const {default:Order}=await import('../src/models/Order.js');
    assert.equal(await CheckoutQuote.countDocuments({'input.contact.email':'checkout-ui@example.com'}),2,'Repeated submit must not create duplicate quotes');
    const placed=await command('Runtime.evaluate',{awaitPromise:true,returnByValue:true,expression:`(async()=>{
      const pause=ms=>new Promise(r=>setTimeout(r,ms));
      const wait=async fn=>{for(let i=0;i<150;i++){if(fn())return;await pause(100);}throw new Error('COD placement UI failed: '+location.pathname+' '+document.body.textContent.slice(-1600));};
      const button=[...document.querySelectorAll('button')].find(b=>b.textContent==='Place COD order');
      button.click();button.click();
      await wait(()=>location.pathname.startsWith('/orders/')&&document.body.textContent.includes('Your order is confirmed.'));
      if(!document.body.textContent.includes('Amount due on delivery'))throw new Error('COD amount due absent');
      return location.pathname;
    })()`});
    assert.equal(placed.result?.exceptionDetails,undefined,JSON.stringify(placed.result?.exceptionDetails));
    const orderPath=placed.result.result.value;
    const persisted=await Order.findOne({orderNumber:orderPath.slice(8)});
    assert.equal(await Order.countDocuments({}),1);
    assert.equal(persisted.paymentStatus,'pending');
    assert.equal(persisted.snapshot.totals.totalPaise,74434);
    assert.equal(persisted.cartCleared,true);
    assert.equal((await Variant.findOne({variantId:'browser-variant'})).onHand,4);
    await command('Page.reload',{});
    const confirmed=await command('Runtime.evaluate',{awaitPromise:true,returnByValue:true,expression:`(async()=>{
      for(let i=0;i<100;i++){if(document.body.textContent.includes('Your order is confirmed.'))return true;await new Promise(r=>setTimeout(r,100));}return false;
    })()`});
    assert.equal(confirmed.result.result.value,true,'Confirmation persists across refresh');
    const guestOrder=await command('Runtime.evaluate',{awaitPromise:true,returnByValue:true,expression:`(async()=>{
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
      const fill=async(label,value)=>{const input=document.querySelector('input[aria-label="'+label+'"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,value);input.dispatchEvent(new Event('input',{bubbles:true}));await pause(30);};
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
    })()`});
    assert.equal(guestOrder.result?.exceptionDetails,undefined,JSON.stringify(guestOrder.result?.exceptionDetails));
    const guestPath=guestOrder.result.result.value;
    assert.ok(guestPath.startsWith('/orders/'));
    assert.equal(await Order.countDocuments({}),2);
    const guestRecord=await Order.findOne({orderNumber:guestPath.slice(8)}).select('+idempotencyKey');
    assert.equal(guestRecord.user,null);
    assert.notEqual(guestRecord.idempotencyKey,guestRecord.quoteId,'Guest placement is idempotent across quotes for the same cart version');
    assert.equal((await Variant.findOne({variantId:'browser-variant'})).onHand,3);
    await command('Page.reload',{});
    const guestReload=await command('Runtime.evaluate',{awaitPromise:true,returnByValue:true,expression:`(async()=>{
      for(let i=0;i<100;i++){if(document.body.textContent.includes('Your order is confirmed.'))return true;await new Promise(r=>setTimeout(r,100));}return false;
    })()`});
    assert.equal(guestReload.result.result.value,true,'Guest access cookie survives refresh');
    for (const width of [390,768,1440]) {
      await command('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:width===390});
      await new Promise(resolve=>setTimeout(resolve,150));
      const view=await command('Runtime.evaluate',{returnByValue:true,expression:`({
        viewport:document.documentElement.clientWidth,
        scrollWidth:document.documentElement.scrollWidth,
        confirmed:document.body.textContent.includes('Your order is confirmed.')
      })`});
      const size=view.result.result.value;
      assert.ok(size.confirmed&&size.scrollWidth<=size.viewport+1,'Order confirmation fits viewport '+width+' '+JSON.stringify(size));
    }




  } finally {
    socket?.close(); chrome?.kill(); vite.kill();
    await new Promise(resolve => api.close(resolve));
    await mongoose.connection.dropDatabase(); await mongoose.disconnect();
  }
});
