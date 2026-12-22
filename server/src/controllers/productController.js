import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import Product from '../models/Product.js';
import Variant from '../models/Variant.js';
import { productInput, variantInput, adjustmentInput } from '../validators/catalogValidators.js';
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
const handle = fn => async (req, res, next) => { try { await fn(req, res); } catch (error) { if (error.name === 'ZodError') { error.status = 400; error.message = 'Invalid catalog input'; } next(error); } };
const selector = id => ({ $or: [{ id }, { slug: id }, ...(mongoose.isValidObjectId(id) ? [{ _id: id }] : [])] });
async function find(id, publicOnly = false) {
 const product = await Product.findOne({ ...selector(id), ...(publicOnly ? { status: 'published', catalogVersion: 2 } : {}) });
 if (!product) fail(404, 'Product not found'); return product;
}
const sellable = { archived: false, available: true };
async function present(product, admin = false) {
 const data = product.toObject();
 const variants = await Variant.find({ product: product._id, ...(admin ? {} : { archived: false }) }).lean();
 data.variants = variants.map(v => {
  const availableStock = v.onHand - v.reserved;
  const output = { variantId: v.variantId, sku: v.sku, name: v.name, packageSize: v.packageSize, unit: v.unit, sellingPricePaise: v.sellingPricePaise, mrpPaise: v.mrpPaise, currency: 'INR', weightGrams: v.weightGrams, images: v.images, available: v.available && !v.archived, availableStock, inStock: v.available && !v.archived && availableStock > 0 };
  return admin ? { ...v, ...output, lowStock: availableStock <= v.lowStockThreshold } : output;
 });
 // Old rupee fields are explicitly labeled and are not authoritative prices.
 if (admin) data.legacyPriceRupees = data.price; delete data.price; delete data.originalPrice;
 delete data.stockQuantity; delete data.inStock;
 delete data.sellableVariants;
 data.minimumPricePaise = data.variants.filter(v => v.available).reduce((min,v) => min === null ? v.sellingPricePaise : Math.min(min,v.sellingPricePaise), null);
 if (!admin) { for (const field of ['rating','reviews','provenance','trustGuarantees','badge1','badge2']) delete data[field]; }
 return data;
}
export const getProducts = handle(async (req, res) => {
 const { page = '1', limit = '20', search = '', category, sort = 'newest', filter, availability } = req.query;
 if (typeof page !== 'string' || typeof limit !== 'string' || typeof sort !== 'string' || (filter !== undefined && typeof filter !== 'string') || !/^\d+$/.test(page) || !/^\d+$/.test(limit) || +page < 1 || +limit < 1 || +limit > 100 || +page > 100000 || typeof search !== 'string' || search.length > 200 || (category && typeof category !== 'string')) fail(400, 'Invalid catalog query');
 if (availability && !['in-stock','out-of-stock'].includes(availability)) fail(400, 'Invalid availability');
 const query = { status: 'published', catalogVersion: 2 };
 if (category && category !== 'All Products') query.category = category;
 if (search) query.$or = ['name','shortDescription','detailedDescription','category'].map(field => ({ [field]: { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } }));
 if (filter === 'bestseller') query.isFeatured = true;
 const prices = Object.assign(Object.create(null), { 'under-200': { $lt: 20000 }, '200-300': { $gte: 20000, $lte: 30000 }, 'above-300': { $gt: 30000 } });
 if (filter && !prices[filter] && filter !== 'bestseller') fail(400, 'Invalid filter');
 const sorts = { newest: { createdAt: -1, _id: 1 }, name: { name: 1, _id: 1 }, 'price-asc': { minimumPricePaise: 1, _id: 1 }, 'price-desc': { minimumPricePaise: -1, _id: 1 } };
 if (!Object.hasOwn(sorts, sort)) fail(400, 'Invalid sort');
 const pipeline = [{ $match: query }, { $lookup: { from: 'variants', let: { product: '$_id' }, pipeline: [{ $match: { $expr: { $eq: ['$product', '$$product'] }, ...sellable } }], as: 'sellableVariants' } }, ...(availability ? [{ $match: { $expr: { [availability === 'in-stock' ? '$gt' : '$eq']: [{ $size: { $filter: { input: '$sellableVariants', as: 'v', cond: { $gt: ['$$v.onHand','$$v.reserved'] } } } }, 0] } } }] : []), { $set: { minimumPricePaise: { $min: '$sellableVariants.sellingPricePaise' } } }, ...(prices[filter] ? [{ $match: { minimumPricePaise: prices[filter] } }] : [])];
 const [result] = await Product.aggregate([...pipeline, { $facet: { count: [{ $count: 'total' }], items: [{ $sort: sorts[sort] }, { $skip: (+page - 1) * +limit }, { $limit: +limit }] } }]);
 const total = result.count[0]?.total || 0;
 const products = await Promise.all(result.items.map(item => present(Product.hydrate(item))));
 res.json({ success: true, data: products, total, page: +page, pages: Math.ceil(total / +limit) });
});
export const getProductById = handle(async (req, res) => res.json({ success: true, data: await present(await find(req.params.id, true)) }));
export const getSimilarProducts = handle(async (req, res) => {
 const product = await find(req.params.id, true);
 const items = await Product.find({ status: 'published', catalogVersion: 2, category: product.category, _id: { $ne: product._id } }).limit(4);
 res.json({ success: true, data: await Promise.all(items.map(p => present(p))) });
});
export const getCategoryStats = handle(async (req, res) => {
 const rows = await Product.aggregate([{ $match: { status: 'published', catalogVersion: 2 } }, { $group: { _id: '$category', count: { $sum: 1 } } }]);
 res.json({ success: true, data: Object.fromEntries([['All Products', rows.reduce((n,r) => n+r.count,0)], ...rows.map(r => [r._id,r.count])]) });
});
async function publishCheck(product) {
 if (product.status === 'published' && ((!product.image && !product.sourceUrl) || product.image === '/favicon.svg')) fail(409, 'Publishing requires a real product image');
 if (product.status === 'published' && !await Variant.exists({ product: product._id, ...sellable })) fail(409, 'Publishing requires an active priced SKU');
}
export const createProduct = handle(async (req, res) => {
 const body = productInput.parse(req.body);
 if (body.status === 'published') fail(409, 'Create a draft and add verified SKUs before publishing');
 if (!body.name || !body.category || !(body.slug || body.id)) fail(400, 'Name, slug and category required');
 const product = await Product.create({ ...body, id: body.id || body.slug, slug: body.slug || body.id, desc: body.desc || body.shortDescription || body.name, size: body.size || 'See variants', price: body.price || 0, image: body.image || body.galleryImages?.[0]?.src || '', catalogVersion: 2 });
 res.status(201).json({ success: true, data: await present(product,true) });
});
export const updateProduct = handle(async (req, res) => {
 const body = productInput.parse(req.body); if (body.id) fail(400, 'Product ID is immutable');
 const product = await find(req.params.id); Object.assign(product,body); product.catalogVersion = 2;
 await publishCheck(product); await product.save(); res.json({ success: true, data: await present(product,true) });
});
export const deleteProduct = handle(async (req, res) => {
 const product = await find(req.params.id); product.status = 'archived'; await product.save(); res.json({ success: true, message: 'Product archived' });
});
export const adminProducts = handle(async (req,res) => {
 const items = await Product.find().sort({ _id: -1 }).limit(100);
 res.json({ success: true, data: await Promise.all(items.map(p => present(p,true))) });
});
export const adminProduct = handle(async (req,res) => res.json({ success: true, data: await present(await find(req.params.id),true) }));
export const createVariant = handle(async (req,res) => {
 const product = await find(req.params.id); const body = variantInput.parse(req.body);
 const variant = await Variant.create({ ...body, product: product._id, variantId: randomUUID() });
 res.status(201).json({ success: true, data: variant });
});
export const updateVariant = handle(async (req,res) => {
 const product = await find(req.params.id);
 const body = variantInput.partial().parse(req.body);
 const variant = await Variant.findOne({ product: product._id, variantId: req.params.variantId, archived: false });
 if (!variant) fail(404,'Variant not found'); Object.assign(variant,body); await variant.save(); res.json({ success: true, data: variant });
});
export const deleteVariant = handle(async (req,res) => {
 const product = await find(req.params.id);
 const variant = await Variant.findOneAndUpdate({ product: product._id, variantId: req.params.variantId, reserved: 0 }, { $set: { archived: true, available: false }, $inc: { __v: 1 } }, { new: true });
 if (!variant) fail(409,'Variant missing or stock is reserved'); res.json({ success: true, data: variant });
});
export const adjustInventory = handle(async (req,res) => {
 const body = adjustmentInput.parse(req.body); const product = await find(req.params.id);
 const variant = await Variant.findOneAndUpdate({ product: product._id, variantId: req.params.variantId, archived: false, $expr: { $and: [{ $gte: [{ $add: ['$onHand',body.delta] }, '$reserved'] }, { $lte: [{ $add: ['$onHand',body.delta] }, Number.MAX_SAFE_INTEGER] }] } }, [{ $set: { __v: { $add: [{ $ifNull: ['$__v', 0] }, 1] }, onHand: { $add: ['$onHand',body.delta] }, adjustments: { $concatArrays: [{ $ifNull: ['$adjustments',[]] }, [{ delta: body.delta, reason: { $literal: body.reason }, actor: req.user._id, at: new Date(), resultingOnHand: { $add: ['$onHand',body.delta] } }]] } } }], { new: true });
 if (!variant) fail(409,'Variant unavailable or adjustment would violate stock constraints');
 res.json({ success: true, data: variant });
});
