import mongoose from 'mongoose';
const schema = new mongoose.Schema({
 user: {type:mongoose.Schema.Types.ObjectId,ref:'User',required:true,unique:true},
 items: [{_id:false,productId:{type:String,required:true},variantId:{type:String,required:true},qty:{type:Number,required:true,min:1,max:10000,validate:Number.isSafeInteger},lastKnownPricePaise:{type:Number,min:1,validate:Number.isSafeInteger}}],
 revision: {type:Number,default:0},
 merges: {type:[String],default:[]},
},{timestamps:true});
export default mongoose.model('Cart',schema);
