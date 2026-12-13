import mongoose from 'mongoose';
const schema=new mongoose.Schema({quoteId:{type:String,required:true,unique:true},user:{type:mongoose.Schema.Types.ObjectId,ref:'User',default:null,index:true},guestHash:{type:String,select:false},input:{type:mongoose.Schema.Types.Mixed,required:true},result:{type:mongoose.Schema.Types.Mixed,required:true},fingerprint:{type:String,required:true},expiresAt:{type:Date,required:true}},{timestamps:true});
schema.index({expiresAt:1},{expireAfterSeconds:0});
export default mongoose.model('CheckoutQuote',schema);
