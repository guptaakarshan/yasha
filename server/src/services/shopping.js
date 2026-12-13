import { z } from 'zod';
import Product from '../models/Product.js';
import Variant from '../models/Variant.js';
export const cartInput = z.array(z.object({productId:z.string().min(1).max(200),variantId:z.string().min(1).max(200),qty:z.number().int().min(1).max(10000)}).strict()).max(100);
export function mergeItems(...groups) {
 const map=new Map();
 for(const group of groups) for(const item of group) { const key=`${item.productId}:${item.variantId}`; map.set(key,{productId:item.productId,variantId:item.variantId,qty:Math.min(10000,(map.get(key)?.qty||0)+item.qty)}); }
 return [...map.values()];
}
export async function validateCart(items, session = null) {
 const requested=mergeItems(cartInput.parse(items)); const lines=[]; const notices=[];
 const variants=await Variant.find({variantId:{$in:requested.map(i=>i.variantId)},archived:false}).session(session).lean();
 const products=await Product.find({id:{$in:requested.map(i=>i.productId)},status:'published',catalogVersion:2}).session(session).lean();
 for(const item of requested) {
  const p=products.find(p=>p.id===item.productId); const v=variants.find(v=>v.variantId===item.variantId && String(v.product)===String(p?._id));
  if(!p||!v||!v.available||v.onHand<=v.reserved) {notices.push({variantId:item.variantId,message:'Unavailable item removed'});continue;}
  const availableStock=v.onHand-v.reserved; const qty=Math.min(item.qty,availableStock);
  if(qty!==item.qty) notices.push({variantId:item.variantId,message:'Quantity reduced to available stock'});
  lines.push({...item,qty,id:`${p.id}-${v.variantId}`,sku:v.sku,name:p.name,variantName:v.name,image:v.images?.[0]?.src||p.image,sellingPricePaise:v.sellingPricePaise,currency:'INR',availableStock,subtotalPaise:v.sellingPricePaise*qty});
 }
 const subtotalPaise=lines.reduce((n,i)=>n+i.subtotalPaise,0);
 if(!Number.isSafeInteger(subtotalPaise)) throw Object.assign(new Error('Cart total too large'),{status:400});
 return {items:lines,notices,subtotalPaise,itemCount:lines.reduce((n,i)=>n+i.qty,0),currency:'INR'};
}
export async function validWishlist(ids) {
 const parsed=z.array(z.string().min(1).max(200)).max(200).parse(ids);
 const products=await Product.find({id:{$in:[...new Set(parsed)]},status:'published',catalogVersion:2}).select('id').lean();
 return products.map(p=>p.id);
}
