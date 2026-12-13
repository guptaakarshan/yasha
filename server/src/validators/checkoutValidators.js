import {z} from 'zod';
const text=(max=200)=>z.string().trim().min(1).max(max);
const phone=z.string().trim().regex(/^\+?[1-9]\d{9,14}$/,'Use 10-15 digits, optionally prefixed with +');
export const addressSchema=z.object({fullName:text(100),phone,addressLine1:text(),addressLine2:z.string().trim().max(200).default(''),city:text(100),state:text(100),pinCode:z.string().regex(/^[1-9]\d{5}$/,'Enter a six-digit Indian PIN'),country:z.literal('IN')}).strict();
export const addressInput=addressSchema.extend({isDefault:z.boolean().optional()});
export const quoteInput=z.object({
 contact:z.object({name:text(100),email:z.string().trim().toLowerCase().email().max(254),phone}).strict(),
 shippingAddress:addressSchema,billingSame:z.boolean(),billingAddress:addressSchema.optional(),
 deliveryMethod:text(50),paymentMethod:z.enum(['cod','upi','card']),
 items:z.array(z.object({variantId:text(),qty:z.number().int().min(1).max(10000)}).strict()).min(1).max(100),
}).strict().superRefine((body,ctx)=>{if(!body.billingSame&&!body.billingAddress)ctx.addIssue({code:'custom',path:['billingAddress'],message:'Billing address required'});});
export const settingsSchema=z.object({
 currency:z.literal('INR'),country:z.literal('IN'),
 serviceablePins:z.array(z.string().regex(/^[1-9]\d{5}$/)).max(10000),
 serviceablePinPrefixes:z.array(z.string().regex(/^[1-9]\d{0,4}$/)).max(100).default([]),
 minimumOrderPaise:z.number().int().min(0).max(100000000),
 methods:z.array(z.object({id:z.string().regex(/^[a-z0-9-]{1,50}$/),label:text(100),shippingPaise:z.number().int().min(0).max(10000000),freeShippingAbovePaise:z.number().int().nonnegative().max(100000000).nullable(),minBusinessDays:z.number().int().min(0).max(90),maxBusinessDays:z.number().int().min(0).max(90),enabled:z.boolean()}).strict().refine(m=>m.maxBusinessDays>=m.minBusinessDays,'Invalid delivery range')).min(1).max(10),
 cod:z.object({enabled:z.boolean(),minTotalPaise:z.number().int().nonnegative(),maxTotalPaise:z.number().int().positive().nullable()}).strict().refine(c=>c.maxTotalPaise===null||c.maxTotalPaise>=c.minTotalPaise,'COD maximum must cover minimum').optional(),
 paymentMethods:z.array(z.enum(['cod','upi','card'])).max(3),
 tax:z.object({mode:z.enum(['inclusive','exclusive','none']),rateBps:z.number().int().min(0).max(10000).nullable(),shippingRateBps:z.number().int().min(0).max(10000).nullable()}).strict(),
 discountBps:z.number().int().min(0).max(10000),quoteTtlSeconds:z.number().int().min(60).max(3600),
}).strict().refine(s=>new Set(s.methods.map(m=>m.id)).size===s.methods.length,'Delivery IDs must be unique').refine(s=>new Set(s.paymentMethods).size===s.paymentMethods.length,'Payment methods must be unique').refine(s=>s.tax.mode!=='exclusive'||(s.tax.rateBps!==null&&s.tax.shippingRateBps!==null),'Exclusive tax requires explicit product and shipping rates');
