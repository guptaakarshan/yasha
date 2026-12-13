import {randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app.js';
import {connectDB} from '../src/config/db.js';
import Product from '../src/models/Product.js';
import Variant from '../src/models/Variant.js';
import {SEED_PRODUCTS} from '../src/seeds/data.js';
import {seedDevelopmentCatalog,seedOptions,sourceVariants,sourceTag} from '../src/services/developmentSeed.js';
test('seed options and source conversion preserve original packages and paise',()=>{
 assert.throws(()=>seedOptions({SEED_STOCK_QUANTITY:'-1'}));
 const variants=sourceVariants(SEED_PRODUCTS[0],{stock:7,liquidWeight:null});
 assert.equal(variants[0].sellingPricePaise,SEED_PRODUCTS[0].variants[0].price*100);assert.equal(variants[0].onHand,7);
});
test('seed populates real APIs, upgrades original legacy records, preserves managed data and is idempotent',async()=>{
 await connectDB();try{
 await Product.init();await Variant.init();
 const {id,name,category,size,price,originalPrice,desc,image}=SEED_PRODUCTS[0];
 await Product.collection.insertOne({id,name,category,size,price,originalPrice,desc,image});
 const empty=await request(app).get('/api/products');assert.equal(empty.body.total,0);
 const preview=await seedDevelopmentCatalog({stock:7,dryRun:true});assert.equal(await Product.countDocuments({}),1);assert.equal(await Variant.countDocuments({}),0);
 await assert.rejects(seedDevelopmentCatalog({stock:-1}));
 const locks=mongoose.connection.collection('development_seed_locks');await locks.insertOne({_id:sourceTag,token:'test-held-lock'});
 await assert.rejects(seedDevelopmentCatalog({stock:7}),/already running/);assert.equal(await Variant.countDocuments({}),0);
 await locks.deleteOne({_id:sourceTag,token:'test-held-lock'});
 const seeded=await seedDevelopmentCatalog({stock:7});assert.equal(seeded.databaseProducts,24);assert.equal(seeded.databasePublished,23);assert.equal(seeded.upgradedProducts,1);
 const count=await Variant.countDocuments({});assert.ok(count>24);
 const first=await Variant.findOne({variantId:'seed-garam-masala-v1'});assert.equal(first.onHand,7);assert.equal(first.sellingPricePaise,20400);
 await Variant.updateOne({_id:first._id},{$set:{onHand:3}});
 const repeat=await seedDevelopmentCatalog({stock:99});assert.equal(repeat.createdVariants,0);assert.equal(await Variant.countDocuments({}),count);assert.equal((await Variant.findById(first._id)).onHand,3);
 await Product.updateOne({_id:first.product},{$set:{status:'archived',seedComplete:false}});
 const archivedRetry=await seedDevelopmentCatalog({stock:7});assert.equal((await Product.findById(first.product)).status,'archived');
 await Product.updateOne({_id:first.product},{$set:{status:'published',seedComplete:true}});
 const listing=await request(app).get('/api/products?limit=12');assert.equal(listing.body.total,23);assert.equal(listing.body.data.length,12);
 const categoryResult=await request(app).get('/api/products?category=Flours&availability=in-stock&sort=price-asc');assert.ok(categoryResult.body.total>0);
 const details=await request(app).get('/api/products/garam-masala');assert.equal(details.body.data.variants.length,3);assert.equal(details.body.data.name,name);
 const cart=await request(app).post('/api/cart/validate').send({items:[{productId:id,variantId:first.variantId,qty:8},{productId:id,variantId:'seed-garam-masala-v2',qty:2}]});assert.equal(cart.body.data.items.length,2);assert.equal(cart.body.data.items[0].qty,3);
 assert.equal((await request(app).get('/api/products/mustard-oil')).status,404);
 const invalid=await request(app).post('/api/cart/validate').send({items:[{productId:id,variantId:'invalid-variant',qty:1}]});assert.equal(invalid.body.data.items.length,0);assert.ok(invalid.body.data.notices.length);
 await Variant.updateOne({_id:first._id},{$set:{onHand:0}});const out=await request(app).post('/api/cart/validate').send({items:[{productId:id,variantId:first.variantId,qty:1}]});assert.equal(out.body.data.items.length,0);
 await Product.deleteOne({_id:first.product});const gone=await request(app).get('/api/products/garam-masala');assert.equal(gone.status,404);
 }finally{await mongoose.connection.dropDatabase();await mongoose.disconnect();}
});

test('seed CLI refuses production and unconfirmed development before connecting',()=>{
 for(const env of [{NODE_ENV:'production'},{NODE_ENV:'development',MONGODB_DB_NAME:'yasha_development',SEED_DEVELOPMENT_DB:'wrong'}]){
  const result=spawnSync(process.execPath,['src/seeds/seedProducts.js'],{env:{...process.env,...env},encoding:'utf8'});
  assert.equal(result.status,1);assert.match(result.stderr,/Seed requires explicit|verified development/);
 }
});

test('dry-run CLI leaves a fresh development namespace without collections',async()=>{
 await connectDB();try{
  const name='yasha_preview_'+randomUUID().replaceAll('-','');
  const result=spawnSync(process.execPath,['src/seeds/seedProducts.js','--dry-run'],{env:{...process.env,NODE_ENV:'development',MONGODB_URI:process.env.TEST_MONGODB_URI,MONGODB_DB_NAME:name,SEED_DEVELOPMENT_DB:name},encoding:'utf8',timeout:20000});
  assert.equal(result.status,0,result.stderr);assert.equal(JSON.parse(result.stdout).dryRun,true);
  assert.deepEqual(await mongoose.connection.useDb(name).db.listCollections().toArray(),[]);
 }finally{await mongoose.disconnect();}
});
