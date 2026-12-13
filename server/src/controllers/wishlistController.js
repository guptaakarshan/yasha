import { z } from 'zod';
import Wishlist from '../models/Wishlist.js';
import { validWishlist } from '../services/shopping.js';
const handle=fn=>async(req,res,next)=>{try{await fn(req,res);}catch(e){if(e.name==='ZodError'){e.status=400;e.message='Invalid wishlist input';}next(e);}};
async function ensure(filter){try{return await Wishlist.findOneAndUpdate(filter,{$setOnInsert:{productIds:[]}},{upsert:true,new:true});}catch(e){if(e.code===11000)return Wishlist.findOne(filter);throw e;}}
const owner=req=>({userIdentifier:req.user._id.toString()});
export const getWishlist=handle(async(req,res)=>{
 const list=await Wishlist.findOne(owner(req));const ids=await validWishlist(list?.productIds||[]);
 res.json({success:true,productIds:ids});
});
export const toggleWishlistItem=handle(async(req,res)=>{
 const {productId,action}=z.object({productId:z.string().min(1).max(200),action:z.enum(['add','remove']).optional()}).strict().parse(req.body);
 const ids=await validWishlist([productId]);
 // Removing an unavailable item is still allowed.
 const list=await ensure(owner(req));
 const exists=action ? action==='remove' : list.productIds.includes(productId);
 if(!exists&&!ids.length)return res.status(404).json({success:false,message:'Product no longer available'});
 const filter=exists?owner(req):{...owner(req),$or:[{productIds:productId},{$expr:{$lt:[{$size:'$productIds'},200]}}]};
 const updated=await Wishlist.findOneAndUpdate(filter,exists?{$pull:{productIds:productId}}:{$addToSet:{productIds:productId}},{new:true});
 if(!updated)return res.status(409).json({success:false,message:'Wishlist limit reached (200 products)'});
 res.json({success:true,productIds:await validWishlist(updated.productIds)});
});
export const syncWishlist=handle(async(req,res)=>{
 const body=z.object({productIds:z.array(z.string()).max(200),merge:z.boolean().optional()}).strict().parse(req.body);
 const ids=await validWishlist(body.productIds);
 await ensure(owner(req));
 const filter=body.merge?{...owner(req),$expr:{$lte:[{$size:{$setUnion:['$productIds',{$literal:ids}]}},200]}}:owner(req);
 const list=await Wishlist.findOneAndUpdate(filter,body.merge?{$addToSet:{productIds:{$each:ids}}}:{$set:{productIds:ids}},{new:true});
 if(!list)return res.status(409).json({success:false,message:'Wishlist limit reached (200 products)'});
 res.json({success:true,productIds:await validWishlist(list.productIds)});
});
