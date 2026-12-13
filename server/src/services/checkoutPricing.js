import {createHash} from 'node:crypto';
import StoreSettings from '../models/StoreSettings.js';
import Variant from '../models/Variant.js';
import Product from '../models/Product.js';
import {validateCart} from './shopping.js';
import {quoteInput,settingsSchema} from '../validators/checkoutValidators.js';
export const checkoutEnvironment=()=>process.env.NODE_ENV==='production'?'production':'development';
export const digest=value=>createHash('sha256').update(typeof value==='string'?value:JSON.stringify(value)).digest('hex');
export const fail=(status,message,code='CheckoutError')=>{throw Object.assign(new Error(message),{status,checkoutCode:code});};
export async function getCheckoutSettings(session = null){
 const settings=await StoreSettings.findOne({environment:checkoutEnvironment()}).session(session).lean();
 if(!settings)fail(503,'Checkout rules have not been configured','CheckoutUnconfigured');
 const parsed=settingsSchema.safeParse(settings.rules);
 if(!parsed.success)fail(503,'Checkout rules need administrator review','CheckoutUnconfigured');
 if(checkoutEnvironment()==='production'&&(!settings.approvedForProduction||settings.source==='development-example'||(parsed.data.tax.mode!=='none'&&parsed.data.tax.rateBps===null)))fail(503,'Production checkout settings are not approved','CheckoutUnconfigured');
 if(!parsed.data.methods.some(m=>m.enabled)||!parsed.data.paymentMethods.length)fail(503,'Checkout is temporarily disabled by store settings','CheckoutUnavailable');
 const cod=parsed.data.cod ?? {enabled:settings.environment==='development',minTotalPaise:0,maxTotalPaise:null};
 const paymentMethods=parsed.data.paymentMethods.filter(method=>method==='cod'&&cod.enabled);
 if(!paymentMethods.length)fail(503,'Cash on Delivery is temporarily unavailable','CheckoutUnavailable');
 return {...settings,rules:parsed.data,cod,paymentMethods};
}
export function serviceable(pin,rules){return rules.serviceablePins.includes(pin)||rules.serviceablePinPrefixes.some(prefix=>pin.startsWith(prefix));}
const safe=n=>{if(!Number.isSafeInteger(n)||n<0)fail(400,'Checkout amount exceeds supported limits');return n;};
const rounded=(value,numerator,denominator)=>safe(Number((BigInt(value)*BigInt(numerator)+BigInt(Math.floor(denominator/2)))/BigInt(denominator)));
export async function calculateQuote(raw, session = null){
 const input=quoteInput.parse(raw);const quantities=new Map();for(const item of input.items){const qty=(quantities.get(item.variantId)||0)+item.qty;if(qty>10000)fail(400,'Combined variant quantity exceeds the limit');quantities.set(item.variantId,qty);}const settings=await getCheckoutSettings(session);const rules=settings.rules;
 if(!serviceable(input.shippingAddress.pinCode,rules))fail(422,'Delivery is not available for this PIN code','UnserviceableAddress');
 const delivery=rules.methods.find(m=>m.id===input.deliveryMethod&&m.enabled);if(!delivery)fail(422,'Select an available delivery method');
 if(!settings.paymentMethods.includes(input.paymentMethod))fail(422,'Selected payment method is unavailable');
 const variants=await Variant.find({variantId:{$in:input.items.map(i=>i.variantId)}}).session(session).lean();
 const products=await Product.find({_id:{$in:variants.map(v=>v.product)},status:'published',catalogVersion:2}).select('id').session(session).lean();
 const lines=input.items.map(item=>{const v=variants.find(v=>v.variantId===item.variantId);const p=products.find(p=>String(p._id)===String(v?.product));if(!v||!p)fail(409,'A selected variant is no longer available','InventoryChanged');return {...item,productId:p.id};});
 const validated=await validateCart(lines, session);
 if(validated.notices.length||!validated.items.length)fail(409,'Cart availability or quantities changed. Review your cart.','InventoryChanged');
 const subtotalPaise=safe(validated.subtotalPaise);
 if(subtotalPaise<rules.minimumOrderPaise)fail(422,'Cart is below the configured minimum order value');
 const variantById=new Map(variants.map(variant=>[variant.variantId,variant]));
 const items=validated.items.map(item=>{const {packageSize,unit,weightGrams,mrpPaise}=variantById.get(item.variantId);const discountPaise=rounded(item.subtotalPaise,rules.discountBps,10000);const net=item.subtotalPaise-discountPaise;let taxPaise=null;
  if(rules.tax.mode==='none')taxPaise=0;
  else if(rules.tax.rateBps!==null)taxPaise=rules.tax.mode==='inclusive'?rounded(net,rules.tax.rateBps,10000+rules.tax.rateBps):rounded(net,rules.tax.rateBps,10000);
  return {...item,packageSize,unit,weightGrams,mrpPaise,discountPaise,taxPaise};
 });
 const discountPaise=safe(items.reduce((n,i)=>n+i.discountPaise,0));
 const shippingPaise=delivery.freeShippingAbovePaise!==null&&subtotalPaise-discountPaise>=delivery.freeShippingAbovePaise?0:delivery.shippingPaise;
 const productTaxPaise=items.some(i=>i.taxPaise===null)?null:safe(items.reduce((n,i)=>n+i.taxPaise,0));
 const shippingTaxPaise=rules.tax.mode==='none'?0:rules.tax.shippingRateBps===null?null:rules.tax.mode==='inclusive'?rounded(shippingPaise,rules.tax.shippingRateBps,10000+rules.tax.shippingRateBps):rounded(shippingPaise,rules.tax.shippingRateBps,10000);
 if(rules.tax.mode==='exclusive'&&shippingTaxPaise===null)fail(503,'Shipping tax configuration is incomplete');
 const additionalTaxPaise=rules.tax.mode==='exclusive'?safe(productTaxPaise+shippingTaxPaise):0;
 const totals={subtotalPaise,discountPaise,shippingPaise,productTaxPaise,shippingTaxPaise,additionalTaxPaise,taxIncluded:rules.tax.mode==='inclusive',totalPaise:safe(subtotalPaise-discountPaise+shippingPaise+additionalTaxPaise)};
 if(totals.totalPaise<settings.cod.minTotalPaise||(settings.cod.maxTotalPaise!==null&&totals.totalPaise>settings.cod.maxTotalPaise))fail(422,'Cash on Delivery is unavailable for this total','CodUnavailable');
 const result={currency:'INR',environment:settings.environment,development:settings.environment==='development',items,totals,delivery:{id:delivery.id,label:delivery.label,minBusinessDays:delivery.minBusinessDays,maxBusinessDays:delivery.maxBusinessDays},paymentMethod:input.paymentMethod,contact:input.contact,shippingAddress:input.shippingAddress,billingAddress:input.billingSame?input.shippingAddress:input.billingAddress,taxMessage:rules.tax.mode==='inclusive'&&rules.tax.rateBps===null?'Tax included in selling prices; no tax-rate breakdown configured.':rules.tax.mode==='inclusive'?'Configured tax is included.':rules.tax.mode==='none'?'No tax configured.':'Configured tax added.'};
 // Do not invalidate a quote solely because spare stock changes while still covering requested quantities.
 const fingerprint=digest({settingsRevision:settings.revision,rules,totals,items:items.map(({productId,variantId,sku,name,variantName,packageSize,unit,qty,sellingPricePaise})=>({productId,variantId,sku,name,variantName,packageSize,unit,qty,sellingPricePaise}))});
 return {input,result,fingerprint,settings,ttl:rules.quoteTtlSeconds};
}
