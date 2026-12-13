import express from 'express';
import { z } from 'zod';
import Cart from '../models/Cart.js';
import { authenticateUser } from '../middleware/authMiddleware.js';
import { cartInput,mergeItems,validateCart } from '../services/shopping.js';
const router=express.Router();
const snapshot = items=>items.map(({productId,variantId,qty,sellingPricePaise})=>({productId,variantId,qty,lastKnownPricePaise:sellingPricePaise}));
function priceNotices(data,previous){for(const item of data.items){if(previous.some(old=>old.variantId===item.variantId && old.lastKnownPricePaise!=null && old.lastKnownPricePaise!==item.sellingPricePaise))data.notices.push({variantId:item.variantId,message:'Price changed; review your updated total'});}return data;}
const handle=fn=>async(req,res,next)=>{try{await fn(req,res);}catch(e){if(e.name==='ZodError'){e.status=400;e.message='Invalid cart input';}next(e);}};
router.post('/validate',handle(async(req,res)=>res.json({success:true,data:await validateCart(cartInput.parse(req.body.items))})));
router.use((_req,res,next)=>{res.set('Cache-Control','no-store');next();},authenticateUser);
async function get(user) { try { return await Cart.findOneAndUpdate({user},{$setOnInsert:{items:[],revision:0,merges:[]}},{upsert:true,new:true}); } catch(e) { if(e.code===11000)return Cart.findOne({user});throw e;} }
router.get('/',handle(async(req,res)=>{const cart=await get(req.user._id);res.json({success:true,data:{...priceNotices(await validateCart(cart.items.map(i=>({productId:i.productId,variantId:i.variantId,qty:i.qty}))),cart.items),revision:cart.revision}});}));
router.put('/',handle(async(req,res)=>{
 const body=z.object({items:cartInput,revision:z.number().int().nonnegative()}).strict().parse(req.body);
 const validated=await validateCart(body.items);
 await get(req.user._id);
 const saved=await Cart.findOneAndUpdate({user:req.user._id,revision:body.revision},{$set:{items:snapshot(validated.items)},$inc:{revision:1}},{new:true});
 if(!saved)return res.status(409).json({success:false,message:'Cart changed on another device. Reload and retry.'});
 res.json({success:true,data:{...validated,revision:saved.revision}});
}));
router.post('/merge',handle(async(req,res)=>{
 const body=z.object({items:cartInput,mergeId:z.string().uuid()}).strict().parse(req.body);
 if(!body.items.length){const cart=await get(req.user._id);const items=cart.items.map(({productId,variantId,qty})=>({productId,variantId,qty}));return res.json({success:true,data:{...priceNotices(await validateCart(items),cart.items),revision:cart.revision}});}
 for(let attempt=0;attempt<5;attempt++){
  const cart=await get(req.user._id); const original=cart.items.map(({productId,variantId,qty})=>({productId,variantId,qty}));
  if(cart.merges.includes(body.mergeId))return res.json({success:true,data:{...priceNotices(await validateCart(original),cart.items),revision:cart.revision}});
  const revalidated=await validateCart(original);
  const merged=mergeItems(revalidated.items.map(({productId,variantId,qty})=>({productId,variantId,qty})),body.items);
  if(merged.length>100)return res.status(409).json({success:false,message:'Cart limit is 100 variants. Sign out to reduce the guest cart, then retry login.'});
  const validated=priceNotices(await validateCart(merged),cart.items);
  validated.notices.unshift(...revalidated.notices);
  const saved=await Cart.findOneAndUpdate({user:req.user._id,revision:cart.revision},{$set:{items:snapshot(validated.items)},$inc:{revision:1},$addToSet:{merges:body.mergeId}},{new:true});
  if(saved)return res.json({success:true,data:{...validated,revision:saved.revision}});
 }
 res.status(409).json({success:false,message:'Cart is busy. Please retry.'});
}));
export default router;
