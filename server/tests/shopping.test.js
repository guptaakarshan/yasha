import {test} from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import {randomUUID} from 'node:crypto';
import app from '../src/app.js';
import {connectDB} from '../src/config/db.js';
import Product from '../src/models/Product.js';
import Variant from '../src/models/Variant.js';
import Cart from '../src/models/Cart.js';
import User from '../src/models/User.js';
import {signAccessToken} from '../src/utils/tokenUtils.js';
import {mergeItems} from '../src/services/shopping.js';
test('merge preserves distinct variant identity',()=>{
 assert.deepEqual(mergeItems([{productId:'p',variantId:'a',qty:2}],[{productId:'p',variantId:'a',qty:3},{productId:'p',variantId:'b',qty:1}]),[{productId:'p',variantId:'a',qty:5},{productId:'p',variantId:'b',qty:1}]);
});
test('shopping persistence, stock validation, retry-safe merge and account isolation',async()=>{
 await connectDB();
 try{
 await Cart.init();
 const p=await Product.create({id:'shopping-flour',slug:'shopping-flour',name:'Flour',category:'Flours',status:'published',catalogVersion:2,desc:'Fixture',size:'100g',price:10,image:'/test.jpg'});
 await Variant.create({product:p._id,variantId:'shopping-small',sku:'SHOP-SMALL',name:'100g',packageSize:100,unit:'g',sellingPricePaise:1000,mrpPaise:1200,weightGrams:100,onHand:5,available:true});
 const a=await User.create({name:'Customer A',email:'shopping-a@example.com',isActive:true});const b=await User.create({name:'Customer B',email:'shopping-b@example.com',isActive:true});
 const call=(user,method,path,body)=>request(app)[method](path).set('Authorization',`Bearer ${signAccessToken(user)}`).send(body);
 const item={productId:p.id,variantId:'shopping-small',qty:8};
 const validated=await request(app).post('/api/cart/validate').send({items:[item]});assert.equal(validated.body.data.items[0].qty,5);assert.equal(validated.body.data.subtotalPaise,5000);
 assert.equal((await request(app).post('/api/cart/validate').send({items:[{...item,qty:-1}]})).status,400);
 const mergeId=randomUUID();const merged=await call(a,'post','/api/cart/merge',{items:[{...item,qty:2}],mergeId});assert.equal(merged.status,200);
 const replay=await call(a,'post','/api/cart/merge',{items:[{...item,qty:2}],mergeId});assert.equal(replay.body.data.itemCount,2);
 const privateCart=await call(b,'get','/api/cart');assert.equal(privateCart.body.data.itemCount,0);assert.equal(privateCart.headers['cache-control'],'no-store');
 const rejected=await call(a,'put','/api/cart',{items:[{...item,qty:0}],revision:replay.body.data.revision});assert.equal(rejected.status,400);
 assert.equal((await call(a,'get','/api/cart')).body.data.itemCount,2);
 const revision=replay.body.data.revision;
 const updated=await call(a,'put','/api/cart',{items:[{...item,qty:3}],revision});assert.equal(updated.body.data.itemCount,3);
 assert.equal((await call(a,'put','/api/cart',{items:[],revision})).status,409);
 assert.equal((await request(app).get('/api/cart')).status,401);
 const bCart=await call(b,'get','/api/cart');
 const cleared=await call(b,'put','/api/cart',{items:[],revision:bCart.body.data.revision});assert.equal(cleared.status,200);assert.equal((await call(b,'get','/api/cart')).body.data.itemCount,0);
 const bMerge=randomUUID();const concurrent=await Promise.all([call(b,'post','/api/cart/merge',{items:[{...item,qty:1}],mergeId:bMerge}),call(b,'post','/api/cart/merge',{items:[{...item,qty:1}],mergeId:bMerge})]);assert.ok(concurrent.every(r=>r.status===200));assert.equal((await call(b,'get','/api/cart')).body.data.itemCount,1);

 const wishlist=await call(a,'put',`/api/wishlist/${a._id}`,{productIds:[p.id,p.id],merge:true});assert.deepEqual(wishlist.body.productIds,[p.id]);assert.equal(wishlist.headers['cache-control'],'no-store');
 const removed=await call(a,'post',`/api/wishlist/${a._id}/toggle`,{productId:p.id,action:'remove'});assert.deepEqual(removed.body.productIds,[]);
 const restored=await call(a,'post',`/api/wishlist/${a._id}/toggle`,{productId:p.id,action:'add'});assert.deepEqual(restored.body.productIds,[p.id]);
 assert.equal((await call(b,'get',`/api/wishlist/${a._id}`)).status,403);
 await Variant.updateOne({variantId:item.variantId},{$set:{sellingPricePaise:1100}});
 const priceCheck=await call(a,'get','/api/cart'); assert.equal(priceCheck.body.data.items[0].sellingPricePaise,1100);assert.ok(priceCheck.body.data.notices.some(n=>n.message.includes('Price changed')));
 await Product.updateOne({_id:p._id},{$set:{status:'archived'}});
 assert.equal((await call(a,'get','/api/cart')).body.data.itemCount,0);
 assert.deepEqual((await call(a,'get',`/api/wishlist/${a._id}`)).body.productIds,[]);
 }finally{await mongoose.connection.dropDatabase();await mongoose.disconnect();}
});
