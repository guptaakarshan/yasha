import {spawnSync} from 'node:child_process';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import {connectDB} from '../src/config/db.js';
import app from '../src/app.js';
import Product from '../src/models/Product.js';
import Variant from '../src/models/Variant.js';
import User from '../src/models/User.js';
import StoreSettings from '../src/models/StoreSettings.js';
import CheckoutQuote from '../src/models/CheckoutQuote.js';
import AddressBook from '../src/models/AddressBook.js';
import Order from '../src/models/Order.js';
import {signAccessToken} from '../src/utils/tokenUtils.js';
import {developmentCheckoutRules} from '../src/seeds/checkoutDevelopmentRules.js';
import {getCheckoutSettings,calculateQuote} from '../src/services/checkoutPricing.js';
const address={fullName:'Checkout QA',phone:'9999911111',addressLine1:'1 Test Road',addressLine2:'',city:'New Delhi',state:'Delhi',pinCode:'110001',country:'IN'};
const payload={contact:{name:'Checkout QA',email:'checkout@example.com',phone:'9999911111'},shippingAddress:address,billingSame:true,deliveryMethod:'standard',paymentMethod:'cod',items:[{variantId:'checkout-v1',qty:1}]};
test('checkout quote and address lifecycle enforce ownership, pricing, stock, expiry and policy isolation',async()=>{
 await connectDB();try{
 await Promise.all([StoreSettings.init(),CheckoutQuote.init(),AddressBook.init()]);
 const a=await User.create({name:'Checkout A',email:'checkout-a@example.com',isActive:true});const b=await User.create({name:'Checkout B',email:'checkout-b@example.com',isActive:true});const admin=await User.create({name:'Checkout Admin',email:'checkout-admin@example.com',role:'admin',isActive:true});
 const call=(u,method,path,body)=>request(app)[method](path).set('Authorization',`Bearer ${signAccessToken(u)}`).send(body);
 assert.equal((await request(app).get('/api/checkout/options')).status,503);
 await StoreSettings.create({environment:'development',source:'development-example',approvedForProduction:false,rules:developmentCheckoutRules,revision:0});
 const p=await Product.create({id:'checkout-food',slug:'checkout-food',name:'Food',category:'Spices',desc:'Fixture',size:'100g',image:'/test.jpg',price:204,status:'published',catalogVersion:2});
 await Variant.create({product:p._id,variantId:'checkout-v1',sku:'CHECKOUT-SKU',name:'100g',packageSize:100,unit:'g',weightGrams:100,sellingPricePaise:20400,mrpPaise:24000,available:true,onHand:20});
 const guest=request.agent(app);const quoted=await guest.post('/api/checkout/quotes').send(payload);assert.equal(quoted.status,201,JSON.stringify(quoted.body));
 assert.equal(quoted.body.data.totals.subtotalPaise,20400);assert.equal(quoted.body.data.totals.shippingPaise,4900);assert.equal(quoted.body.data.totals.totalPaise,25300);assert.equal(quoted.body.data.totals.additionalTaxPaise,0);assert.equal(quoted.body.data.totals.productTaxPaise,null);
 assert.equal(quoted.body.data.guestHash,undefined);assert.match(quoted.headers['set-cookie'][0],/HttpOnly/);
 assert.equal(quoted.headers['cache-control'],'no-store');
 const id=quoted.body.data.quoteId;
 const modeBeforeLookup=process.env.NODE_ENV;
 process.env.NODE_ENV='production';
 try{assert.equal((await guest.get(`/api/checkout/quotes/${id}`)).status,404);}
 finally{process.env.NODE_ENV=modeBeforeLookup;}
 assert.equal((await guest.post(`/api/checkout/quotes/${id}/validate`)).status,200);
 assert.equal((await request(app).get(`/api/checkout/quotes/${id}`)).status,404);
 assert.equal((await call(a,'get',`/api/checkout/quotes/${id}`)).status,404);
 const tampered=await guest.post('/api/checkout/quotes').send({...payload,items:[{variantId:'checkout-v1',qty:1,price:1}]});assert.equal(tampered.status,400);
 assert.equal((await guest.post('/api/checkout/quotes').send({...payload,items:[{variantId:'checkout-v1',qty:21}]})).status,409);
 assert.equal((await guest.post('/api/checkout/quotes').send({...payload,shippingAddress:{...address,pinCode:'000000'}})).status,400);
 assert.equal((await guest.post('/api/checkout/quotes').send({...payload,shippingAddress:{...address,pinCode:'999999'}})).status,422);
 assert.equal((await guest.post('/api/checkout/quotes').send({...payload,items:[{variantId:'missing',qty:1}]})).status,409);
 assert.equal((await guest.post('/api/checkout/quotes').send({...payload,billingSame:false})).status,400);
 const separateBilling=await guest.post('/api/checkout/quotes').send({...payload,billingSame:false,billingAddress:{...address,addressLine1:'Billing Road'}});assert.equal(separateBilling.status,201);assert.equal(separateBilling.body.data.billingAddress.addressLine1,'Billing Road');
 await Variant.updateOne({variantId:'checkout-v1'},{$set:{sellingPricePaise:49900,mrpPaise:60000}});const atThreshold=await guest.post('/api/checkout/quotes').send(payload);assert.equal(atThreshold.body.data.totals.shippingPaise,0);
 await Variant.updateOne({variantId:'checkout-v1'},{$set:{sellingPricePaise:49899}});const belowThreshold=await guest.post('/api/checkout/quotes').send(payload);assert.equal(belowThreshold.body.data.totals.shippingPaise,4900);
 await Variant.updateOne({variantId:'checkout-v1'},{$set:{sellingPricePaise:20400,mrpPaise:24000}});
 const free=await guest.post('/api/checkout/quotes').send({...payload,items:[{variantId:'checkout-v1',qty:3}]});assert.equal(free.body.data.totals.shippingPaise,0);assert.equal(free.body.data.totals.totalPaise,61200);
 await Variant.updateOne({variantId:'checkout-v1'},{$set:{sellingPricePaise:20500}});assert.equal((await guest.post(`/api/checkout/quotes/${id}/validate`)).body.error,'QuoteChanged');
 const fresh=await guest.post('/api/checkout/quotes').send(payload);const freshId=fresh.body.data.quoteId;
 await CheckoutQuote.updateOne({quoteId:freshId},{$set:{expiresAt:new Date(Date.now()-1000)}});assert.ok([410,404].includes((await guest.post(`/api/checkout/quotes/${freshId}/validate`)).status),'Expired or TTL-deleted quote must not validate');
 const owned=await call(a,'post','/api/checkout/quotes',payload);assert.equal(owned.status,201);assert.equal((await call(b,'get',`/api/checkout/quotes/${owned.body.data.quoteId}`)).status,404);
 assert.equal((await request(app).post('/api/checkout/quotes').set('Authorization','Bearer invalid').send(payload)).status,401);
 const invalidAddress=await call(a,'post','/api/addresses',{...address,pinCode:'000000'});assert.equal(invalidAddress.status,400);assert.ok(invalidAddress.body.messages.some(message=>message.includes('pinCode')));
 const created=await call(a,'post','/api/addresses',{...address,isDefault:true});assert.equal(created.status,201);assert.equal(created.headers['cache-control'],'no-store');const addressId=created.body.data.defaultShippingId;
 assert.equal((await call(b,'put',`/api/addresses/${addressId}`,address)).status,404);assert.equal((await call(b,'delete',`/api/addresses/${addressId}`)).status,404);
 assert.equal((await call(a,'put',`/api/addresses/${addressId}`,{...address,city:'Edited City'})).body.data.addresses[0].city,'Edited City');
 const second=await call(a,'post','/api/addresses',{...address,addressLine1:'2 Test Road'});const secondId=second.body.data.addresses[1]._id;
 assert.equal((await call(a,'patch',`/api/addresses/${secondId}/default`)).body.data.defaultShippingId,secondId);
 assert.equal((await call(a,'delete',`/api/addresses/${secondId}`)).body.data.defaultShippingId,addressId);
 const lastDeleted=await call(a,'delete',`/api/addresses/${addressId}`);assert.equal(lastDeleted.body.data.addresses.length,0);assert.equal(lastDeleted.body.data.defaultShippingId,null);
 assert.equal((await request(app).get('/api/addresses')).status,401);
 assert.equal((await call(a,'put','/api/store-settings',{revision:0,rules:developmentCheckoutRules})).status,403);
 const updated=await call(admin,'put','/api/store-settings',{revision:0,rules:{...developmentCheckoutRules,methods:[{...developmentCheckoutRules.methods[0],shippingPaise:5000}]}});assert.equal(updated.status,200);assert.equal((await call(admin,'put','/api/store-settings',{revision:0,rules:developmentCheckoutRules})).status,409);
 assert.equal((await call(a,'post',`/api/checkout/quotes/${owned.body.data.quoteId}/validate`)).body.error,'QuoteChanged');
 await StoreSettings.updateOne({environment:'development'},{$set:{'rules.tax':{mode:'exclusive',rateBps:1000,shippingRateBps:1000},'rules.discountBps':500}});
 const taxed=await calculateQuote(payload);assert.equal(taxed.result.totals.discountPaise,1025);assert.equal(taxed.result.totals.additionalTaxPaise,2448);assert.equal(taxed.result.totals.totalPaise,26923);
 await StoreSettings.updateOne({environment:'development'},{$set:{'rules.tax':{mode:'inclusive',rateBps:1000,shippingRateBps:1000}}});const inclusive=await calculateQuote(payload);assert.equal(inclusive.result.totals.additionalTaxPaise,0);assert.equal(inclusive.result.totals.totalPaise,24475);
 assert.equal((await Variant.findOne({variantId:'checkout-v1'})).onHand,20);
 assert.equal((await request(app).post('/api/orders').send({items:[{price:1,qty:1}]})).status,401);assert.equal(await Order.countDocuments({}),0);
 await StoreSettings.create({environment:'production',source:'development-example',approvedForProduction:true,rules:developmentCheckoutRules});
 const mode=process.env.NODE_ENV;process.env.NODE_ENV='production';try{await assert.rejects(getCheckoutSettings(),/not approved/);}finally{process.env.NODE_ENV=mode;}
 }finally{await mongoose.connection.dropDatabase();await mongoose.disconnect();}
});

test('checkout settings seed refuses production and unconfirmed targets',()=>{
 for(const env of [{NODE_ENV:'production'},{NODE_ENV:'development',MONGODB_DB_NAME:'yasha_development',SEED_DEVELOPMENT_DB:'not-confirmed'}]){
  const result=spawnSync(process.execPath,['scripts/seedCheckoutSettings.js'],{env:{...process.env,...env},encoding:'utf8',timeout:10000});assert.equal(result.status,1);assert.match(result.stderr,/settings seed failed/);
 }
});

