export const guestShoppingKey='yasha_guest_shopping_v1';
export const empty=()=>({items:[],wishlist:[],mergeId:crypto.randomUUID(),cartVersion:crypto.randomUUID()});
let memoryGuest;
export function guest(){
 try {
  const saved=JSON.parse(localStorage.getItem(guestShoppingKey));
  if(saved&&Array.isArray(saved.items)&&Array.isArray(saved.wishlist))memoryGuest={...saved,mergeId:typeof saved.mergeId==='string'&&/^[a-f0-9-]{36}$/i.test(saved.mergeId)?saved.mergeId:crypto.randomUUID(),cartVersion:saved.cartVersion||memoryGuest?.cartVersion||crypto.randomUUID(),wishlist:saved.wishlist.filter(i=>typeof i==='string').slice(0,200)};
 }catch{/* Fall back to this tab's guest state when storage is denied. */}
 return memoryGuest ||= empty();
}
export function write(value){
 const previous=guest();
 const sameCart=JSON.stringify(compact(previous.items))===JSON.stringify(compact(value.items));
 memoryGuest={...value,mergeId:sameCart?previous.mergeId:crypto.randomUUID(),
  cartVersion:sameCart?previous.cartVersion:crypto.randomUUID()};
 try{localStorage.setItem(guestShoppingKey,JSON.stringify(memoryGuest));}catch{/* In-memory shopping remains usable. */}
}
export async function withGuestShoppingLock(work, signal){
 const locks=globalThis.navigator?.locks;
 return locks?locks.request(guestShoppingKey,{signal},work):work();
}
export function updateGuestSnapshot(expected, patch){
 const latest=guest();
 if(('items' in patch&&latest.cartVersion!==expected.cartVersion)||
    ('wishlist' in patch&&JSON.stringify(latest.wishlist)!==JSON.stringify(expected.wishlist)))return false;
 write({...latest,...patch});
 return true;
}
export function clearPurchasedGuestCart(purchased, cartVersion){
 const saved=guest();
 if(!cartVersion||saved.cartVersion!==cartVersion)return false;
 const items=compact(saved.items);
 if(items.length!==purchased.length||!purchased.every(item=>items.some(line=>
   line.productId===item.productId&&line.variantId===item.variantId&&line.qty===item.qty)))return false;
 write({...saved,items:[]});
 return true;
}
export const compact=items=>items.filter(i=>i&&typeof i.productId==='string'&&typeof i.variantId==='string'&&Number.isInteger(i.qty)&&i.qty>0&&i.qty<=10000).slice(0,100).map(({productId,variantId,qty})=>({productId,variantId,qty}));

export function quantityItems(items,id,delta){
 const item=items.find(i=>i.id===id);
 if(!item)throw new Error('Cart item no longer exists');
 if(!Number.isInteger(delta)||item.qty+delta>Math.min(item.availableStock,10000))throw new Error('Requested quantity exceeds available stock');
 return items.map(i=>i.id===id?{...i,qty:i.qty+delta}:i).filter(i=>i.qty>0).map(({productId,variantId,qty})=>({productId,variantId,qty}));
}
