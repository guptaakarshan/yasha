import {useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {useAuth} from '../context/AuthContext';
import {guest} from '../services/shoppingState';
import {navigate} from '../services/router';
import {apiFetch,readJson} from '../services/client';
const emptyAddress=()=>({fullName:'',phone:'',addressLine1:'',addressLine2:'',city:'',state:'',pinCode:'',country:''});
const cleanAddress=address=>Object.fromEntries(Object.keys(emptyAddress()).map(key=>[key,address[key]||'']));
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const money=paise=>`INR ${(paise/100).toFixed(2)}`;
function AddressFields({value,onChange,prefix,country}){
 const labels={fullName:'Full name',phone:'Phone',addressLine1:'Address line 1',addressLine2:'Address line 2 (optional)',city:'City',state:'State',pinCode:'PIN code'};
 return <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">{Object.entries(labels).map(([name,label])=><label key={name} className="text-sm">{label}<input aria-label={`${prefix} ${label}`} required={name!=='addressLine2'} inputMode={name==='pinCode'?'numeric':name==='phone'?'tel':undefined} maxLength={name==='pinCode'?6:name==='phone'?16:['fullName','city','state'].includes(name)?100:200} pattern={name==='pinCode'?'[1-9][0-9]{5}':name==='phone'?'[+]?[1-9][0-9]{9,14}':undefined} value={value[name]} onChange={e=>onChange({...value,[name]:e.target.value})} className="block w-full border border-border-warm rounded-lg p-3 mt-1 bg-white"/></label>)}<label className="text-sm">Country<select aria-label={`${prefix} Country`} value={value.country} onChange={e=>onChange({...value,country:e.target.value})} className="block border rounded-lg p-3 mt-1"><option value={country||''}>{country?new Intl.DisplayNames(['en'],{type:'region'}).of(country):'Country unavailable'}</option></select></label></div>;
}
export default function CheckoutPage({shopping}){
 const {user,accessToken}=useAuth();
 const attemptKey='yasha_cod_attempt_'+(user?._id||user?.id||'guest');
 const [attempt,setAttempt]=useState(()=>{
  try{
   const saved=JSON.parse(sessionStorage.getItem(attemptKey));
   if(!uuid.test(saved?.quoteId||''))return null;
   if(user&&(!Number.isSafeInteger(saved.cartRevision)||saved.cartRevision<0))return null;
   return user?{quoteId:saved.quoteId,cartRevision:saved.cartRevision}:
    {quoteId:saved.quoteId,guestCartVersion:uuid.test(saved.guestCartVersion||'')?saved.guestCartVersion:undefined};
  }catch{return null;}
 });
 function keepAttempt(value){
  setAttempt(value);
  try{if(value)sessionStorage.setItem(attemptKey,JSON.stringify(value));else sessionStorage.removeItem(attemptKey);}catch{/* Storage is optional. */}
 }
 const [form,setForm]=useState(()=>({contact:{name:user?.name||'',email:user?.email||'',phone:''},shippingAddress:emptyAddress(),billingSame:true,billingAddress:emptyAddress(),deliveryMethod:'',paymentMethod:''}));
 const [options,setOptions]=useState(null);const [book,setBook]=useState({addresses:[],defaultShippingId:null});const [selected,setSelected]=useState('');const [asDefault,setAsDefault]=useState(false);
 const [loadError,setLoadError]=useState('');const [error,setError]=useState('');const [message,setMessage]=useState('');const [quote,setQuote]=useState(null);const [pending,setPending]=useState(false);const [clock,setClock]=useState(()=>Date.now());const [reload,setReload]=useState(0);const busy=useRef(false);const addressTouched=useRef(false);const scope=useRef(new AbortController());
 useLayoutEffect(()=>{scope.current=new AbortController();return()=>scope.current.abort();},[]);
 const request=useCallback(async(path,config={})=>readJson(await apiFetch(path,{...config,signal:config.signal||scope.current.signal,headers:{'Content-Type':'application/json',...config.headers,...(accessToken?{Authorization:`Bearer ${accessToken}`}:{})}})),[accessToken]);
 useEffect(()=>{const timer=setInterval(()=>setClock(Date.now()),1000);return()=>clearInterval(timer);},[]);
 useEffect(()=>{
  const controller=new AbortController();setLoadError('');
  async function load(){try{
   const result=await request('/api/checkout/options',{signal:controller.signal});if(controller.signal.aborted)return;setOptions(result.data);setForm(old=>({...old,deliveryMethod:result.data.methods.some(m=>m.id===old.deliveryMethod)?old.deliveryMethod:result.data.methods[0]?.id||'',paymentMethod:result.data.paymentMethods.includes(old.paymentMethod)?old.paymentMethod:result.data.paymentMethods[0]||'',shippingAddress:{...old.shippingAddress,country:old.shippingAddress.country||result.data.country},billingAddress:{...old.billingAddress,country:old.billingAddress.country||result.data.country}}));
   if(user){const addresses=await request('/api/addresses',{signal:controller.signal});if(controller.signal.aborted)return;setBook(addresses.data);const initial=addresses.data.addresses.find(a=>a._id===addresses.data.defaultShippingId);if(initial&&!addressTouched.current){setSelected(initial._id);setForm(old=>old.shippingAddress.addressLine1?old:{...old,shippingAddress:cleanAddress(initial)});}}
  }catch(e){if(e.name!=='AbortError')setLoadError(e.message);}}
  load();return()=>controller.abort();
 },[user,request,reload]);
 const cartKey=JSON.stringify([user?shopping.revision:null,...shopping.cart.map(i=>[i.variantId,i.qty,i.sellingPricePaise])]);
 const currentCartKey=useRef(cartKey);useLayoutEffect(()=>{currentCartKey.current=cartKey;},[cartKey]);
 useEffect(()=>{setQuote(null);},[cartKey]);
 const change=patch=>{if(patch.shippingAddress)addressTouched.current=true;setForm(old=>({...old,...patch}));setQuote(null);setMessage('');};
 async function action(work){if(busy.current)return;busy.current=true;setPending(true);setError('');setMessage('');try{await work();}catch(e){if(e.name!=='AbortError')setError(e.message+(e.messages?.length?`: ${e.messages.join('; ')}`:''));}finally{busy.current=false;setPending(false);}}
 const manage=(operation)=>action(async()=>{
  let result;
  if(operation==='delete')result=await request(`/api/addresses/${selected}`,{method:'DELETE'});
  else if(operation==='default')result=await request(`/api/addresses/${selected}/default`,{method:'PATCH'});
  else result=await request(operation==='update'?`/api/addresses/${selected}`:'/api/addresses',{method:operation==='update'?'PUT':'POST',body:JSON.stringify({...form.shippingAddress,isDefault:asDefault})});
  setBook(result.data);if(operation==='save')setSelected(result.data.addresses.at(-1)?._id||'');if(operation==='delete')setSelected('');setMessage('Address book updated');
 });
 const submit=e=>{e.preventDefault();action(async()=>{
  setQuote(null);const expectedCart=cartKey;
  const cartIdentity=user?{cartRevision:shopping.revision}:{guestCartVersion:guest().cartVersion};
  const payload={...form,items:shopping.cart.map(({variantId,qty})=>({variantId,qty}))};if(form.billingSame)delete payload.billingAddress;
  const result=await request('/api/checkout/quotes',{method:'POST',body:JSON.stringify(payload)});if(currentCartKey.current!==expectedCart)throw new Error('Your cart changed while pricing. Generate a new quote.');
  const changed=result.data.items.some(item=>shopping.cart.some(old=>old.variantId===item.variantId&&old.sellingPricePaise!==item.sellingPricePaise));
  setQuote({...result.data,...cartIdentity});setMessage(changed?'Catalog prices changed. Review the updated quote. No order has been placed.':'Quote ready for final review. No order has been placed.');
 });};
 const place=()=>action(async()=>{
  if(!attempt&&!quote)return;
  if(!attempt&&!user&&guest().cartVersion!==quote.guestCartVersion){
   setQuote(null);shopping.retry();
   throw new Error('Your cart changed. Review it before placing the order.');
  }
  const details=attempt||{quoteId:quote.quoteId,cartRevision:quote.cartRevision,guestCartVersion:quote.guestCartVersion};
  const {quoteId,cartRevision,guestCartVersion}=details;
  keepAttempt(details);
  try{
   const placed=await request('/api/checkout/orders',{method:'POST',headers:{'Idempotency-Key':guestCartVersion||quoteId},body:JSON.stringify({quoteId,cartRevision})});
   if(scope.current.signal.aborted)return;
   shopping.completeOrder(placed.data,guestCartVersion);
   keepAttempt(null);
   navigate('/orders/'+encodeURIComponent(placed.data.orderNumber));
  }catch(e){
   if(['QuoteChanged','QuoteExpired','InventoryChanged','CartChanged','IdempotencyConflict','QuoteAlreadyPlaced','CodUnavailable','CheckoutUnavailable','NotFound'].includes(e.error)
     ||e.status===404||e.status===400){keepAttempt(null);setQuote(null);}
   if(['CartChanged','InventoryChanged','IdempotencyConflict','QuoteAlreadyPlaced'].includes(e.error))shopping.retry();
   throw e;
  }
 });
 const expired=quote&&new Date(quote.expiresAt).getTime()<=clock;
 return <section className="max-w-6xl mx-auto px-6 py-10 break-words text-cocoa-ink"><h1 className="font-serif text-4xl mb-5">Checkout</h1>
 {options?.environment==='development'&&<p className="p-4 rounded-lg bg-butter-yellow/40 mb-4">Development checkout rules - sample delivery coverage. Use test contact and address details when placing a development order.</p>}
 {!options&&!loadError&&<p role="status">Loading checkout options...</p>}
 {loadError&&<p role="alert" className="p-4 border border-terracotta-accent rounded-lg mb-4">{loadError} <button type="button" className="underline" onClick={()=>setReload(n=>n+1)}>Retry loading checkout data</button></p>}
 {error&&<p role="alert" className="p-4 border border-terracotta-accent rounded-lg mb-4">{error}</p>}
 {message&&<p role="status" className="p-4 mb-4">{message}</p>}
 {!shopping.cartReady&&!shopping.loading&&<p>Your cart is unavailable. <button type="button" className="underline" onClick={shopping.retry}>Retry cart</button></p>}
 {shopping.cartReady&&!shopping.cart.length&&!shopping.loading&&<p>Your cart is empty. Add an available product before requesting a quote.</p>}
 {attempt&&<div className="border border-border-warm rounded-lg p-4 my-4"><p>A previous placement may have completed. Retry to check its result before requesting another quote.</p><button type="button" className="underline mt-2" disabled={pending} onClick={place}>{pending?'Checking order...':'Retry order placement'}</button></div>}
 <form onSubmit={submit} className="grid grid-cols-1 lg:grid-cols-3 gap-8"><fieldset disabled={pending||!!attempt} className="lg:col-span-2 space-y-7 min-w-0">
 <section className="border border-border-warm rounded-xl p-5 bg-white/60"><h2 className="font-serif text-2xl mb-4">Contact information</h2><div className="grid sm:grid-cols-2 gap-4">{['name','email','phone'].map(field=><label key={field} className="text-sm capitalize">{field}<input aria-label={`Contact ${field}`} required type={field==='email'?'email':'text'} pattern={field==='phone'?'[+]?[1-9][0-9]{9,14}':undefined} inputMode={field==='phone'?'tel':undefined} maxLength={field==='email'?254:field==='phone'?16:100} value={form.contact[field]} onChange={e=>change({contact:{...form.contact,[field]:e.target.value}})} className="block w-full min-w-0 max-w-full border rounded-lg p-3 mt-1"/></label>)}</div></section>
 <section className="border border-border-warm rounded-xl p-5 bg-white/60"><h2 className="font-serif text-2xl mb-4">Shipping address</h2>
 {user&&<div className="space-y-3 mb-5"><label>Saved address<select aria-label="Saved shipping address" className="block border rounded-lg p-3 w-full" value={selected} onChange={e=>{setSelected(e.target.value);const found=book.addresses.find(a=>a._id===e.target.value);change({shippingAddress:found?cleanAddress(found):{...emptyAddress(),country:options?.country||''}});}}><option value="">New address</option>{book.addresses.map(a=><option key={a._id} value={a._id}>{a.fullName}, {a.addressLine1}, {a.pinCode}{a._id===book.defaultShippingId?' (default)':''}</option>)}</select></label></div>}
 <AddressFields country={options?.country} prefix="Shipping" value={form.shippingAddress} onChange={value=>change({shippingAddress:value})}/>
 <button type="button" className="underline mt-4" onClick={()=>action(async()=>{const result=await request('/api/checkout/serviceability',{method:'POST',body:JSON.stringify({pinCode:form.shippingAddress.pinCode,country:form.shippingAddress.country})});setMessage(result.data.serviceable?'This PIN is serviceable. Generate a quote for shipping charges.':'This PIN is not serviceable.');})}>Check delivery coverage</button>
 {user&&<div className="flex flex-wrap gap-4 mt-5 text-sm"><label><input type="checkbox" checked={asDefault} onChange={e=>setAsDefault(e.target.checked)}/> Default shipping address</label><button type="button" onClick={()=>manage('save')}>Save as new</button><button type="button" disabled={!selected} onClick={()=>manage('update')}>Update selected</button><button type="button" disabled={!selected} onClick={()=>manage('default')}>Make default</button><button type="button" disabled={!selected} onClick={()=>manage('delete')}>Delete selected</button></div>}
 </section>
 <section className="border border-border-warm rounded-xl p-5"><label><input type="checkbox" checked={form.billingSame} onChange={e=>change({billingSame:e.target.checked})}/> Billing address is the same as shipping</label>{!form.billingSame&&<div className="mt-4"><AddressFields country={options?.country} prefix="Billing" value={form.billingAddress} onChange={value=>change({billingAddress:value})}/></div>}</section>
 <section className="grid sm:grid-cols-2 gap-5 min-w-0"><label>Delivery method<select aria-label="Delivery method" required value={form.deliveryMethod} onChange={e=>change({deliveryMethod:e.target.value})} className="block w-full min-w-0 max-w-full border rounded-lg p-3"><option value="">Choose delivery</option>{options?.methods.map(method=><option key={method.id} value={method.id}>{method.label} ({method.minBusinessDays}-{method.maxBusinessDays} business days)</option>)}</select></label><label>Payment method<select aria-label="Payment method" required value={form.paymentMethod} onChange={e=>change({paymentMethod:e.target.value})} className="block w-full min-w-0 max-w-full border rounded-lg p-3"><option value="">Choose method</option>{options?.paymentMethods.map(method=><option key={method} value={method}>{method==='cod'?'Cash on Delivery':method.toUpperCase()}</option>)}</select></label></section>
 <button disabled={pending||shopping.loading||!options||!shopping.cart.length} className="bg-terracotta-accent text-white px-6 py-3 rounded-lg" type="submit">{pending?'Checking...':quote?'Refresh quote':'Get validated quote'}</button>
 </fieldset><aside className="border border-border-warm rounded-xl p-5 self-start"><h2 className="font-serif text-2xl mb-4">Order summary</h2>{shopping.cart.map(item=><p className="mb-3" key={item.id}>{item.name} | {item.variantName} x {item.qty}<br/>{money(item.subtotalPaise)}</p>)}<p>Displayed cart subtotal: {money(shopping.cart.reduce((n,i)=>n+i.subtotalPaise,0))}</p><p className="text-sm mt-3">Shipping and any additional tax are determined by the server quote.</p></aside></form>
 {quote&&<section aria-label="Final checkout review" className="mt-8 border border-border-warm rounded-xl p-6 bg-white/60"><h2 className="font-serif text-2xl">Final review</h2><p>{quote.contact.name} | {quote.contact.email} | {quote.contact.phone}</p><p>Ship to: {Object.values(quote.shippingAddress).join(', ')}</p><p>Bill to: {Object.values(quote.billingAddress).join(', ')}</p><p>{quote.delivery.label}: {quote.delivery.minBusinessDays}-{quote.delivery.maxBusinessDays} business days. Method: {quote.paymentMethod.toUpperCase()}</p>{quote.items.map(i=><p key={i.variantId}>{i.name} | {i.variantName} | {i.sku} x {i.qty}: {money(i.subtotalPaise)}</p>)}<dl className="my-4 space-y-2"><div>Subtotal: {money(quote.totals.subtotalPaise)}</div><div>Discount: {money(quote.totals.discountPaise)}</div><div>Shipping: {money(quote.totals.shippingPaise)}</div><div>Additional tax: {money(quote.totals.additionalTaxPaise)}</div><div className="font-bold">Total: {money(quote.totals.totalPaise)}</div></dl><p>{quote.taxMessage}</p><p role="status">{expired?'Quote expired. Refresh it before continuing.':`Quote expires ${new Date(quote.expiresAt).toLocaleTimeString()}`}</p><button type="button" disabled={pending||expired||!!attempt} className="underline my-3" onClick={()=>action(async()=>{try{const result=await request(`/api/checkout/quotes/${quote.quoteId}/validate`,{method:'POST'});setMessage(result.data.message);}catch(e){setQuote(null);throw e;}})}>Validate final review</button><button type="button" disabled={pending||expired||!!attempt||shopping.loading} className="block bg-terracotta-accent text-white rounded-lg px-6 py-3 mt-3 disabled:opacity-50" onClick={place}>{pending?'Placing order...':'Place COD order'}</button></section>}
 </section>;
}
