import {test} from 'node:test';
import assert from 'node:assert/strict';
import {empty,guest,write,compact,quantityItems,clearPurchasedGuestCart,updateGuestSnapshot} from '../src/services/shoppingState.js';
test('stock overflow is rejected without dropping the line; zero removes it',()=>{
 const lines=[{id:'line',productId:'p',variantId:'v',qty:2,availableStock:2}];
 assert.throws(()=>quantityItems(lines,'line',1),/exceeds/);assert.equal(lines[0].qty,2);
 assert.deepEqual(quantityItems(lines,'line',-1),[{productId:'p',variantId:'v',qty:1}]);assert.deepEqual(quantityItems(lines,'line',-2),[]);
 assert.throws(()=>quantityItems(lines,'missing',1),/no longer exists/);
});
test('denied storage retains in-memory guest state for login merging',()=>{
 const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem(){throw new Error('Denied');},setItem(){throw new Error('Denied');}}});
 try {const state={...empty(),items:[{productId:'p',variantId:'v',qty:1}],wishlist:['p']};write(state);assert.deepEqual(guest().items,state.items);assert.deepEqual(guest().wishlist,['p']);write(empty());assert.deepEqual(guest().items,[]);}finally{if(old)Object.defineProperty(globalThis,'localStorage',old);else delete globalThis.localStorage;}
});
test('corrupt guest lines cannot submit invalid quantities or arbitrary fields',()=>{
 assert.deepEqual(compact([null,{productId:'p',variantId:'v',qty:-1},{productId:'p',variantId:'v',qty:1,price:1}]),[{productId:'p',variantId:'v',qty:1}]);
});

test('guest order retries cannot clear a later cart that has the same items',()=>{
 const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 let saved=null;
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem(){return saved;},setItem(_key,value){saved=value;}}});
 try {
  const items=[{productId:'p',variantId:'v',qty:1}];
  write({...empty(),items});
  const orderedVersion=guest().cartVersion;
  write({...guest(),wishlist:['p']});
  assert.equal(guest().cartVersion,orderedVersion);
  write({...guest(),items:[]});
  write({...guest(),items});
  assert.equal(clearPurchasedGuestCart(items,orderedVersion),false);
  assert.deepEqual(guest().items,items);
  assert.equal(clearPurchasedGuestCart(items,guest().cartVersion),true);
  assert.deepEqual(guest().items,[]);
  assert.deepEqual(guest().wishlist,['p']);
 }finally{if(old)Object.defineProperty(globalThis,'localStorage',old);else delete globalThis.localStorage;}
});

test('slow guest validation cannot restore stale cart lines or discard newer favourites',()=>{
 const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 let saved=null;
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem(){return saved;},setItem(_key,value){saved=value;}}});
 try {
  const previousLine={productId:'old',variantId:'old-variant',qty:1};
  const newLine={productId:'new',variantId:'new-variant',qty:2};
  write({...empty(),items:[previousLine],wishlist:['old']});
  const pending=guest();
  write({...pending,items:[newLine],wishlist:['new']});
  assert.notEqual(guest().mergeId,pending.mergeId);
  assert.equal(updateGuestSnapshot(pending,{items:[previousLine]}),false);
  assert.equal(updateGuestSnapshot(pending,{wishlist:['old']}),false);
  assert.deepEqual(guest().items,[newLine]);
  assert.deepEqual(guest().wishlist,['new']);
  const fresh=guest();
  assert.equal(updateGuestSnapshot(fresh,{items:[]}),true);
  assert.deepEqual(guest().wishlist,['new']);
 }finally{if(old)Object.defineProperty(globalThis,'localStorage',old);else delete globalThis.localStorage;}
});
