import express from 'express';
import mongoose from 'mongoose';
import AddressBook from '../models/AddressBook.js';
import {authenticateUser} from '../middleware/authMiddleware.js';
import {addressInput} from '../validators/checkoutValidators.js';
const router=express.Router();router.use((req,res,next)=>{res.set('Cache-Control','no-store');next();},authenticateUser);
const handle=fn=>async(req,res,next)=>{try{await fn(req,res);}catch(e){if(e.name==='ZodError')return res.status(400).json({success:false,error:'ValidationError',message:'Please check the address fields',messages:e.issues.map(i=>`${i.path.join('.')}: ${i.message}`)});next(e);}};
async function book(user){try{return await AddressBook.findOneAndUpdate({user},{$setOnInsert:{addresses:[],defaultShippingId:null}},{upsert:true,new:true});}catch(e){if(e.code===11000)return AddressBook.findOne({user});throw e;}}
const view=record=>({addresses:record.addresses,defaultShippingId:record.defaultShippingId});
function address(record,id){if(!mongoose.isValidObjectId(id))throw Object.assign(new Error('Address not found'),{status:404});const found=record.addresses.id(id);if(!found)throw Object.assign(new Error('Address not found'),{status:404});return found;}
router.get('/',handle(async(req,res)=>{const record=await AddressBook.findOne({user:req.user._id});res.json({success:true,data:record?view(record):{addresses:[],defaultShippingId:null}});}));
router.post('/',handle(async(req,res)=>{const {isDefault,...body}=addressInput.parse(req.body);const record=await book(req.user._id);if(record.addresses.length>=20)throw Object.assign(new Error('Address limit is 20'),{status:409});record.addresses.push(body);if(isDefault||!record.defaultShippingId)record.defaultShippingId=record.addresses.at(-1)._id;await record.save();res.status(201).json({success:true,data:view(record)});}));
router.put('/:id',handle(async(req,res)=>{const {isDefault,...body}=addressInput.parse(req.body);const record=await book(req.user._id);const found=address(record,req.params.id);Object.assign(found,body);if(isDefault)record.defaultShippingId=found._id;await record.save();res.json({success:true,data:view(record)});}));
router.patch('/:id/default',handle(async(req,res)=>{const record=await book(req.user._id);record.defaultShippingId=address(record,req.params.id)._id;await record.save();res.json({success:true,data:view(record)});}));
router.delete('/:id',handle(async(req,res)=>{const record=await book(req.user._id);const found=address(record,req.params.id);found.deleteOne();if(String(record.defaultShippingId)===req.params.id)record.defaultShippingId=record.addresses[0]?._id||null;await record.save();res.json({success:true,data:view(record)});}));
export default router;
