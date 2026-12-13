import express from 'express';
import {randomBytes,randomUUID,timingSafeEqual} from 'node:crypto';
import rateLimit from 'express-rate-limit';
import {z} from 'zod';
import CheckoutQuote from '../models/CheckoutQuote.js';
import StoreSettings from '../models/StoreSettings.js';
import {authenticateUser,authorizeRoles} from '../middleware/authMiddleware.js';
import {calculateQuote,getCheckoutSettings,serviceable,checkoutEnvironment,digest,fail} from '../services/checkoutPricing.js';
import {createOrder} from '../controllers/orderController.js';
import {settingsSchema} from '../validators/checkoutValidators.js';
export const settingsRouter=express.Router();
const handle=fn=>async(req,res,next)=>{try{await fn(req,res);}catch(e){if(e.name==='ZodError')return res.status(400).json({success:false,error:'ValidationError',message:'Please check checkout fields',messages:e.issues.map(i=>`${i.path.join('.')}: ${i.message}`)});if(e.checkoutCode)return res.status(e.status).json({success:false,error:e.checkoutCode,message:e.message});next(e);}};
const noStore=(req,res,next)=>{res.set('Cache-Control','no-store');next();};
settingsRouter.use(noStore,authenticateUser,authorizeRoles('admin'));
settingsRouter.get('/',handle(async(req,res)=>res.json({success:true,data:await StoreSettings.findOne({environment:checkoutEnvironment()}).lean()})));
settingsRouter.put('/',handle(async(req,res)=>{const {revision,rules}=z.object({revision:z.number().int().nonnegative(),rules:settingsSchema}).strict().parse(req.body);const saved=await StoreSettings.findOneAndUpdate({environment:checkoutEnvironment(),revision},{$set:{rules,approvedForProduction:false,source:'administrator'},$inc:{revision:1}},{new:true});if(!saved)fail(409,'Settings changed or have not been initialized');res.json({success:true,data:saved});}));
const router=express.Router();
router.use(noStore);
router.use(rateLimit({windowMs:60000,limit:60,standardHeaders:true,legacyHeaders:false,skip:()=>process.env.NODE_ENV==='test',message:{success:false,error:'TooManyRequests',message:'Too many checkout requests. Please wait a minute.'}}));
// A supplied but invalid bearer token must not silently become guest checkout.
router.use((req,res,next)=>req.headers.authorization?authenticateUser(req,res,next):next());
const cookieName='yasha_checkout_guest';
function guest(req,res,create=false){
 let token=req.cookies[cookieName];
 if(!/^[a-f0-9]{64}$/.test(token||'')){if(!create)return null;token=randomBytes(32).toString('hex');}
 if(create)res.cookie(cookieName,token,{httpOnly:true,secure:process.env.NODE_ENV==='production'||process.env.COOKIE_SECURE==='true',sameSite:process.env.COOKIE_SAME_SITE||'lax',path:'/api/checkout',maxAge:3600000});
 return digest(token);
}
const publicQuote=quote=>({quoteId:quote.quoteId,...quote.result,expiresAt:quote.expiresAt,status:'quoted'});
async function owned(req,res){const id=z.string().uuid().parse(req.params.id);const quote=await CheckoutQuote.findOne({quoteId:id}).select('+guestHash');if(!quote||quote.result.environment!==checkoutEnvironment())fail(404,'Quote not found');if(quote.user){if(!req.user||String(quote.user)!==String(req.user._id))fail(404,'Quote not found');}else{if(req.user)fail(404,'Quote not found');const hash=guest(req,res);if(!hash||!quote.guestHash||!timingSafeEqual(Buffer.from(hash),Buffer.from(quote.guestHash)))fail(404,'Quote not found');}if(quote.expiresAt<=new Date())fail(410,'Quote expired. Generate a new quote.','QuoteExpired');return quote;}
router.get('/options',handle(async(req,res)=>{const settings=await getCheckoutSettings();const rules=settings.rules;res.json({success:true,data:{environment:settings.environment,currency:rules.currency,country:rules.country,methods:rules.methods.filter(m=>m.enabled),paymentMethods:settings.paymentMethods,quoteTtlSeconds:rules.quoteTtlSeconds}});}));
router.post('/serviceability',handle(async(req,res)=>{const body=z.object({pinCode:z.string().regex(/^[1-9]\d{5}$/),country:z.literal('IN')}).strict().parse(req.body);const settings=await getCheckoutSettings();res.json({success:true,data:{serviceable:serviceable(body.pinCode,settings.rules),methods:serviceable(body.pinCode,settings.rules)?settings.rules.methods.filter(m=>m.enabled):[],environment:settings.environment}});}));
router.post('/quotes',handle(async(req,res)=>{const calculation=await calculateQuote(req.body);const quote=await CheckoutQuote.create({quoteId:randomUUID(),user:req.user?._id||null,guestHash:req.user?undefined:guest(req,res,true),input:calculation.input,result:calculation.result,fingerprint:calculation.fingerprint,expiresAt:new Date(Date.now()+calculation.ttl*1000)});res.status(201).json({success:true,data:publicQuote(quote)});}));
router.post('/orders', createOrder);
router.get('/quotes/:id',handle(async(req,res)=>res.json({success:true,data:publicQuote(await owned(req,res))})));
router.post('/quotes/:id/validate',handle(async(req,res)=>{const quote=await owned(req,res);const current=await calculateQuote(quote.input);if(quote.expiresAt<=new Date())fail(410,'Quote expired. Generate a new quote.','QuoteExpired');if(current.fingerprint!==quote.fingerprint)fail(409,'Prices or store rules changed. Generate a new quote and review the total.','QuoteChanged');res.json({success:true,data:{...publicQuote(quote),validatedAt:new Date(),message:'Quote validated. No order has been placed.'}});}));
export default router;
