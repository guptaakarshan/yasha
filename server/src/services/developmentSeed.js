import mongoose from 'mongoose';
import {randomUUID} from 'node:crypto';
import {hostname} from 'node:os';
import {databaseConfig} from '../config/env.js';
import Product from '../models/Product.js';
import Variant from '../models/Variant.js';
import { SEED_PRODUCTS } from '../seeds/data.js';
export const sourceTag='repository-catalog-v1';
export function seedOptions(env=process.env){
 const stock=Number(env.SEED_STOCK_QUANTITY ?? 20);
 const liquidWeight=env.SEED_LIQUID_WEIGHT_GRAMS_PER_LITRE ? Number(env.SEED_LIQUID_WEIGHT_GRAMS_PER_LITRE) : null;
 if(!Number.isSafeInteger(stock)||stock<0||stock>100000)throw new Error('SEED_STOCK_QUANTITY must be an integer from 0 to 100000');
 if(liquidWeight!==null&&(!Number.isFinite(liquidWeight)||liquidWeight<=0))throw new Error('Invalid sample liquid weight');
 return {stock,liquidWeight};
}
export function sourceVariants(source,{stock,liquidWeight}){
 return (source.variants?.length?source.variants:[{id:'base',name:source.size,price:source.price,originalPrice:source.originalPrice}]).map(v=>{
  const size=v.name.match(/^(\d+(?:\.\d+)?)\s*(kg|g|ml|litres?|l)\b/i);
  if(!size)throw new Error(`Unrecognized package: ${source.id}`);
  const packageSize=Number(size[1]);const unit=/^litre/i.test(size[2])?'l':size[2].toLowerCase();
  const weightGrams=unit==='kg'?packageSize*1000:unit==='g'?packageSize:liquidWeight===null?null:packageSize*(unit==='ml'?liquidWeight/1000:liquidWeight);
  const sellingPricePaise=Math.round(v.price*100);const mrpPaise=Math.round((v.originalPrice??v.price)*100);
  if(!Number.isSafeInteger(sellingPricePaise)||sellingPricePaise<=0||!Number.isSafeInteger(mrpPaise)||mrpPaise<sellingPricePaise)throw new Error('Invalid original price');
  return {variantId:`seed-${source.id}-${v.id}`,sku:`YN-${source.id}-${v.id}`.toUpperCase(),name:v.name,packageSize,unit,weightGrams,sellingPricePaise,mrpPaise,currency:'INR',available:true,onHand:stock,reserved:0,lowStockThreshold:5,archived:false,images:[{src:source.image,alt:source.name}],adjustments:stock?[{delta:stock,reason:'Explicit development sample stock',at:new Date(),resultingOnHand:stock}]:[]};
 });
}
function verifyTarget(){
 const {dbName}=databaseConfig();
 if(process.env.NODE_ENV==='test'){
  if(mongoose.connection.name!==dbName)throw new Error('Test seed database mismatch');
 }else if(process.env.NODE_ENV!=='development'||/prod|live/i.test(dbName)||process.env.SEED_DEVELOPMENT_DB!==dbName||mongoose.connection.name!==dbName){
  throw new Error('Seed requires a connected, explicitly confirmed development database');
 }
}
export async function seedDevelopmentCatalog(options={}){
 verifyTarget();
 const {dryRun=false}=options;
 if(typeof dryRun!=='boolean')throw new Error('dryRun must be boolean');
 const {stock,liquidWeight}=seedOptions({SEED_STOCK_QUANTITY:options.stock??20,SEED_LIQUID_WEIGHT_GRAMS_PER_LITRE:options.liquidWeight??''});
 const report={sourceProducts:SEED_PRODUCTS.length,createdProducts:0,upgradedProducts:0,createdVariants:0,published:0,skipped:[],sampleStock:stock};
 // Validate every source before any write; no partial mutation for malformed input.
 const prepared=SEED_PRODUCTS.map(source=>({source,variants:sourceVariants(source,{stock,liquidWeight})}));
 const ids=new Set();const skus=new Set();
 for(const {source,variants} of prepared){
  const candidate=new Product({...source,slug:source.id,status:'draft',catalogVersion:2,variants:[],provenance:{},trustGuarantees:[],rating:0,reviews:0});
  await candidate.validate();
  for(const variant of variants){
   if(ids.has(variant.variantId)||skus.has(variant.sku))throw new Error('Duplicate seed identifier');
   ids.add(variant.variantId);skus.add(variant.sku);
   if(variant.weightGrams!==null)await new Variant({...variant,product:candidate._id}).validate();
  }
 }
 const locks=mongoose.connection.collection('development_seed_locks');const token=randomUUID();
 if(!dryRun){try{await locks.insertOne({_id:sourceTag,token,pid:process.pid,host:hostname(),startedAt:new Date()});}catch(error){if(error.code===11000)throw new Error('Seed already running or interrupted; inspect development_seed_locks before retrying');throw error;}}
 try{
 for(const {source,variants} of prepared){
  let product=await Product.findOne({id:source.id});
  const originalLegacy=product && !['archived','published'].includes(product.status) && !product.catalogVersion && ['name','category','size','price','desc','image'].every(k=>product[k]===source[k]);
  if(originalLegacy && await Variant.exists({product:product._id})){report.skipped.push({id:source.id,reason:'Existing managed SKU records preserved'});continue;}
  const pending=product?.seedSource===sourceTag&&!product.seedComplete&&product.status==='draft'&&['name','category','size','price','desc','image'].every(k=>product[k]===source[k]);
  if(product&&!originalLegacy&&!pending){report.skipped.push({id:source.id,reason:'Existing managed product preserved'});continue;}
  const ready=variants.every(v=>v.weightGrams!==null);
  if(pending&&!ready){report.skipped.push({id:source.id,reason:'Pending liquid weight; existing draft preserved'});continue;}
  if(dryRun){if(product)report.upgradedProducts++;else report.createdProducts++;report.createdVariants+=ready?variants.length:0;if(ready)report.published++;else report.skipped.push({id:source.id,reason:'Liquid weight needs explicit development configuration'});continue;}
  const {id,name,category,size,price,originalPrice,desc,image,isFeatured}=source;
  if(!product){product=await Product.create({id,slug:id,name,category,size,price,originalPrice,desc,shortDescription:desc,detailedDescription:desc,image,galleryImages:[{id:'overview',label:'Overview',src:image,alt:name}],isFeatured:!!isFeatured,status:'draft',catalogVersion:2,seedSource:sourceTag,seedComplete:false});
  report.createdProducts++;}else{
   // Only verified original legacy or this seed's unfinished records can be upgraded.
   product.slug ||= id; product.shortDescription ||= desc; product.detailedDescription ||= desc;
   product.catalogVersion=2;product.seedSource=sourceTag;product.status='draft';
   if(originalLegacy)product.isFeatured=!!isFeatured;
   if(!product.galleryImages?.length)product.galleryImages=[{id:'overview',label:'Overview',src:image,alt:name}];
   await product.save();report.upgradedProducts++;
  }
  if(!ready){report.skipped.push({id,reason:'Liquid weight needs explicit development configuration; kept draft'});continue;}
  for(const variant of variants){
   const existing=await Variant.findOne({variantId:variant.variantId});
   if(existing && String(existing.product)!==String(product._id))throw new Error('Seed variant belongs to another product');
   const inserted=await Variant.updateOne({variantId:variant.variantId},{$setOnInsert:{...variant,product:product._id}},{upsert:true,runValidators:true});report.createdVariants+=inserted.upsertedCount;
  }
  product.seedComplete=true;product.status='published';await product.save();report.published++;
 }
 report.databaseProducts=await Product.countDocuments({});report.databaseVariants=await Variant.countDocuments({});report.databasePublished=await Product.countDocuments({status:'published',catalogVersion:2});
 return report;
 }finally{if(!dryRun)await locks.deleteOne({_id:sourceTag,token});}
}
