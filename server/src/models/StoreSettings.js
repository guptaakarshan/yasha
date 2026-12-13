import {settingsSchema} from '../validators/checkoutValidators.js';
import mongoose from 'mongoose';
export default mongoose.model('StoreSettings',new mongoose.Schema({environment:{type:String,enum:['development','production'],required:true,unique:true},approvedForProduction:{type:Boolean,default:false},source:{type:String,required:true},rules:{type:mongoose.Schema.Types.Mixed,required:true,validate:value=>settingsSchema.safeParse(value).success},placementVersion:{type:Number,default:0},revision:{type:Number,min:0,validate:Number.isSafeInteger,default:0}},{timestamps:true}));
