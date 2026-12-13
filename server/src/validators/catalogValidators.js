import { z } from 'zod';
const text = z.string().trim().min(1).max(200);
const image = z.object({ src: z.string().max(2000).refine(value => /^(https?:\/\/|\/(?!\/))/.test(value)), alt: z.string().max(300), id: text.optional(), label: text.optional() }).strict();
export const productInput = z.object({
 id: text.regex(/^[a-z0-9-]+$/).optional(), slug: text.regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(), name: text.optional(),
 category: z.enum(['Spices', 'Millets', 'Flours', 'Roasted Namkeen']).optional(),
 shortDescription: z.string().max(1000).optional(), detailedDescription: z.string().max(20000).optional(),
 desc: z.string().max(20000).optional(), size: text.optional(), image: z.string().max(2000).refine(value => /^(https?:\/\/|\/(?!\/))/.test(value)).optional(),
 galleryImages: z.array(image).max(30).optional(), status: z.enum(['draft', 'published', 'archived']).optional(),
 isFeatured: z.boolean().optional(), seoTitle: z.string().max(200).optional(), seoDescription: z.string().max(500).optional(),
 ingredients: z.array(text).max(100).optional(), allergens: z.array(text).max(100).optional(),
 nutrition: z.object({ basis: text, entries: z.array(z.object({ name: text, amount: z.number().finite().nonnegative(), unit: text }).strict()).max(100) }).strict().nullable().optional(),
 shelfLifeDays: z.number().int().nonnegative().optional(), storageInstructions: z.string().max(2000).optional(), manufacturer: z.string().max(1000).optional(), verifiedInformation: z.array(text).max(100).optional(),
 // Legacy major-unit fields remain accepted for old draft-management callers only.
 price: z.number().finite().nonnegative().optional(), originalPrice: z.number().finite().nonnegative().optional(),
}).strict();
const money = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);
export const variantInput = z.object({
 sku: text.regex(/^[A-Za-z0-9_-]+$/), name: text, packageSize: z.number().positive(), unit: z.enum(['g','kg','ml','l','piece']),
 sellingPricePaise: money, mrpPaise: money, weightGrams: z.number().positive(), available: z.boolean().optional(),
 lowStockThreshold: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).optional(), images: z.array(image).max(10).optional(),
 batches: z.array(z.object({ lot: text, manufacturedAt: z.iso.datetime().optional(), expiresAt: z.iso.datetime() }).strict().refine(b => !b.manufacturedAt || b.manufacturedAt < b.expiresAt, 'Expiry must follow manufacture')).max(100).optional(),
}).strict();
export const adjustmentInput = z.object({ delta: z.number().int().min(-1000000).max(1000000).refine(n => n !== 0), reason: z.string().trim().min(3).max(500) }).strict();
