import { guest,compact,quantityItems,clearPurchasedGuestCart,guestShoppingKey,updateGuestSnapshot,withGuestShoppingLock } from '../services/shoppingState.js';
import { useCallback,useEffect,useLayoutEffect,useRef,useState } from 'react';
import { useAuth } from './AuthContext';
import { apiFetch,readJson } from '../services/client';
export function useShopping(){
 const {user,accessToken,isLoading}=useAuth();const owner=user?._id||user?.id||'guest';
 const [state,setState]=useState({owner:null,items:[],wishlist:[],revision:0,cartReady:false,wishlistReady:false});
 const [error,setError]=useState('');const [notice,setNotice]=useState('');const [loading,setLoading]=useState(true);const [retry,setRetry]=useState(0);
 const current=useRef(state);const identity=useRef(owner);
 const tokenRef=useRef(accessToken);
 const scope=useRef(new AbortController());
 const generation=useRef(0);
 useLayoutEffect(()=>{generation.current++;scope.current=new AbortController();return ()=>scope.current.abort();},[owner,retry]);
 useLayoutEffect(()=>{identity.current=owner;tokenRef.current=accessToken;},[owner,accessToken]);
 const queue=useRef(Promise.resolve());
 const request=useCallback(async(path,options={})=>readJson(await apiFetch(path,{...options,signal:scope.current.signal,headers:{'Content-Type':'application/json',...(tokenRef.current?{Authorization:`Bearer ${tokenRef.current}`}:{})}})),[]);
 const apply=useCallback((next)=>{current.current=next;setState(next);},[]);
 useEffect(()=>{
  if(isLoading)return;
  try{localStorage.removeItem('yasha_cart');localStorage.removeItem('yasha_wishlist');}catch{/* Ignore inaccessible legacy storage. */}
  const epoch=generation.current;
  const valid=()=>alive&&identity.current===owner&&generation.current===epoch;
  let alive=true;setLoading(true);setError('');setNotice('');
  apply({owner:null,items:[],wishlist:[],revision:0,cartReady:false,wishlistReady:false});
  queue.current=Promise.resolve();

  async function initialize(){
   const saved=guest();
   const signedIn=owner!=='guest';
   const items=compact(saved.items);
   const cartRequest=request(signedIn?'/api/cart/merge':'/api/cart/validate',{
    method:'POST',body:JSON.stringify(signedIn?{items,mergeId:saved.mergeId}:{items}),
   });
   const wishlistRequest=request(signedIn?`/api/wishlist/${owner}`:'/api/wishlist/validate',{
    method:signedIn?'PUT':'POST',body:JSON.stringify(signedIn?{productIds:saved.wishlist,merge:true}:{productIds:saved.wishlist}),
   });
   const [cartResult,favoritesResult]=await Promise.allSettled([cartRequest,wishlistRequest]);
   if(!valid())return;

   const issues=[];
   let cartReady=cartResult.status==='fulfilled';
   let wishlistReady=favoritesResult.status==='fulfilled';
   const data=cartReady?cartResult.value.data:{items:[],revision:0,notices:[]};
   const wishlist=wishlistReady?favoritesResult.value.productIds:[];
   if(cartReady){
    if(!updateGuestSnapshot(saved,{items:signedIn?[]:data.items})){
     issues.push('Guest cart changed in another tab. Reload shopping to review it.');
     cartReady=signedIn;
    }
    if(saved.items.some(old=>old&&data.items.some(item=>item.variantId===old.variantId&&old.sellingPricePaise!=null&&item.sellingPricePaise!==old.sellingPricePaise))){
     data.notices.push({message:'Prices have changed since your last visit'});
    }
   }else issues.push('Cart: '+cartResult.reason.message);
   if(wishlistReady){
    if(!updateGuestSnapshot(saved,{wishlist:signedIn?[]:wishlist})){
     issues.push('Guest favourites changed in another tab. Reload shopping to review them.');
     wishlistReady=signedIn;
    }
   }else issues.push('Favourites: '+favoritesResult.reason.message);
   const local=guest();
   apply({owner,...data,items:cartReady?data.items:[],wishlist:wishlistReady?wishlist:[],
    cartReady,wishlistReady,guestCartVersion:local.cartVersion,guestWishlist:local.wishlist});
   setError(issues.join(' '));
   setNotice(cartReady?data.notices.map(n=>n.message).join('. '):'');
  }

  const signal=scope.current.signal;
  withGuestShoppingLock(()=>valid()?initialize():undefined,signal)
   .catch(e=>{if(valid()&&e.name!=='AbortError')setError(e.message);})
   .finally(()=>{if(valid())setLoading(false);});
  return()=>{alive=false;};
 },[owner,isLoading,request,retry,apply]);
 useEffect(()=>{
  if(owner!=='guest'||isLoading)return;
  const refresh=event=>{
   if(event.key!==guestShoppingKey&&event.key!==null)return;
   const saved=guest();
   const loaded=current.current;
   if(loaded.owner==='guest'&&(loaded.guestCartVersion!==saved.cartVersion||
      JSON.stringify(loaded.guestWishlist)!==JSON.stringify(saved.wishlist)))setRetry(n=>n+1);
  };
  window.addEventListener('storage',refresh);
  return()=>window.removeEventListener('storage',refresh);
 },[owner,isLoading]);

 const transact=useCallback((kind,fn)=>{
  const expected=owner;const epoch=generation.current;
  const signal=scope.current.signal;
  const valid=()=>identity.current===expected&&generation.current===epoch;
  async function run(){
   if(!valid())return;
   if(current.current.owner!==expected||!current.current[kind+'Ready'])throw new Error('Reload shopping before making changes.');
   setLoading(true);setError('');
   const previous=current.current;
   const saved=expected==='guest'?guest():null;
   if(saved&&(previous.guestCartVersion!==saved.cartVersion||JSON.stringify(previous.guestWishlist)!==JSON.stringify(saved.wishlist))){
    throw new Error('Shopping changed in another tab. Reload shopping and retry.');
   }
   const next=await fn(previous);
   if(!valid())return;
   if(saved){
    const patch=kind==='cart'?{items:next.items}:{wishlist:next.wishlist};
    if(!updateGuestSnapshot(saved,patch))throw new Error('Shopping changed in another tab. Reload shopping and retry.');
    const latest=guest();
    next.guestCartVersion=latest.cartVersion;
    next.guestWishlist=latest.wishlist;
   }
   apply(next);
   if(next.message)setNotice(next.message);
   return next;
  }
  queue.current=queue.current.catch(()=>{}).then(()=>expected==='guest'?withGuestShoppingLock(run,signal):run())
   .catch(e=>{if(valid()&&e.name!=='AbortError')setError(e.message);})
   .finally(()=>{if(valid())setLoading(false);});
  return queue.current;
 },[owner,apply]);
 const saveCart=useCallback(async(previous,items)=>{
  const data=(await request(owner==='guest'?'/api/cart/validate':'/api/cart',{method:owner==='guest'?'POST':'PUT',body:JSON.stringify(owner==='guest'?{items}:{items,revision:previous.revision})})).data;
  const priceChanged=data.items.some(item=>previous.items.some(old=>old.variantId===item.variantId&&old.sellingPricePaise!==item.sellingPricePaise));
  const message=[priceChanged?'Prices updated to current catalog prices':'',...data.notices.map(n=>n.message)].filter(Boolean).join('. ')||'Cart updated';
  return {...previous,...data,message};
 },[owner,request]);
 const add=async product=>{
  let requestedQuantity;
  const result=await transact('cart', async previous=>{
  if(!product.variantId && product.variants?.length!==1)throw new Error('Choose a package on the product page before adding it.');
  const variantId=product.variantId||product.variants?.[0]?.variantId;const productId=product.productId||product.id;
  if(!variantId)throw new Error('Select an available variant');
  const items=compact(previous.items);const match=items.find(i=>i.productId===productId&&i.variantId===variantId);
  if(match)match.qty+=product.qty||1;else items.push({productId,variantId,qty:product.qty||1});
  requestedQuantity=items.find(line=>line.productId===productId&&line.variantId===variantId);
  return saveCart(previous,items);
  });
  return Boolean(result?.items.some(line=>line.productId===requestedQuantity.productId&&
   line.variantId===requestedQuantity.variantId&&line.qty>=requestedQuantity.qty));
 };
 const quantity=(id,delta)=>transact('cart',previous=>saveCart(previous,quantityItems(previous.items,id,delta)));
 const clear=()=>transact('cart',previous=>saveCart(previous,[]));
 const remove=id=>transact('cart',previous=>saveCart(previous,compact(previous.items.filter(i=>i.id!==id))));
 const revalidate=()=>transact('cart',previous=>saveCart(previous,compact(previous.items)));
 const toggle=id=>transact('wishlist',async previous=>{
  const ids=previous.wishlist.includes(id)?previous.wishlist.filter(i=>i!==id):[...previous.wishlist,id];
  const wishlist=owner==='guest'?ids:(await request(`/api/wishlist/${owner}/toggle`,{method:'POST',body:JSON.stringify({productId:id,action:previous.wishlist.includes(id)?'remove':'add'})})).productIds;
  return {...previous,wishlist,message:'Wishlist updated'};
 });
 const completeOrder=(order, guestCartVersion)=>{
  if(owner==='guest')clearPurchasedGuestCart(order.snapshot.items,guestCartVersion);
  setRetry(n=>n+1);
 };
 const visible=state.owner===owner?state:{items:[],wishlist:[],revision:0,cartReady:false,wishlistReady:false};
 return {cart:visible.items.map(i=>({...i,price:i.sellingPricePaise/100})),wishlist:visible.wishlist,cartReady:visible.cartReady,wishlistReady:visible.wishlistReady,revision:visible.revision,completeOrder,loading,error,notice,add,quantity,clear,remove,toggle,revalidate,retry:()=>setRetry(n=>n+1)};
}
