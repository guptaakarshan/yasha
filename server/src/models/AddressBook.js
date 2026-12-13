import mongoose from 'mongoose';
const requiredText=max=>({type:String,required:true,trim:true,minlength:1,maxlength:max});
const address=new mongoose.Schema({fullName:requiredText(100),phone:{...requiredText(16),match:/^\+?[1-9]\d{9,14}$/},addressLine1:requiredText(200),addressLine2:{type:String,trim:true,maxlength:200,default:''},city:requiredText(100),state:requiredText(100),pinCode:{...requiredText(6),match:/^[1-9]\d{5}$/},country:{type:String,required:true,enum:['IN']}});
const schema=new mongoose.Schema({user:{type:mongoose.Schema.Types.ObjectId,required:true,unique:true,ref:'User'},addresses:{type:[address],default:[],validate:v=>v.length<=20},defaultShippingId:{type:mongoose.Schema.Types.ObjectId,default:null}},{timestamps:true,optimisticConcurrency:true});
schema.pre('validate',function(){if(this.addresses.length&&!this.defaultShippingId)this.invalidate('defaultShippingId','A default shipping address is required');if(this.defaultShippingId&&!this.addresses.id(this.defaultShippingId))this.invalidate('defaultShippingId','Default address must belong to this address book');});
export default mongoose.model('AddressBook',schema);
