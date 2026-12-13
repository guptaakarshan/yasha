import Product from '../models/Product.js';
import Variant from '../models/Variant.js';
export async function migrateCatalog({ apply = false } = {}) {
 const report = [];
 // Read raw records: old schema defaults must not invent stock or provenance.
 for await (const legacy of Product.collection.find({ catalogVersion: { $ne: 2 } })) {
  const size = String(legacy.size || '').match(/^(\d+(?:\.\d+)?)\s*(kg|g|ml|l)\b/i);
  const price = Math.round(Number(legacy.price) * 100);
  const mrp = Math.round(Number(legacy.originalPrice ?? legacy.price) * 100);
  const usable = size && Number.isSafeInteger(price) && price > 0 && Number.isSafeInteger(mrp) && mrp >= price;
  report.push({ id: legacy.id, convertible: !!usable, action: 'draft; stock requires physical verification' });
  if (!apply) continue;
  if (usable) {
   const unit = size[2].toLowerCase();
   // A stable technical SKU, not a claim of an existing manufacturer barcode.
   // Liquid shipping weight cannot safely be inferred from volume.
   if (['g','kg'].includes(unit)) await Variant.updateOne({ variantId: `legacy-${legacy._id}` }, { $setOnInsert: { product: legacy._id, variantId: `legacy-${legacy._id}`, sku: `YN-${legacy._id}`.toUpperCase(), name: legacy.size, packageSize: Number(size[1]), unit, weightGrams: Number(size[1]) * (unit === 'kg' ? 1000 : 1), sellingPricePaise: price, mrpPaise: mrp, currency: 'INR', available: false, archived: false, onHand: 0, reserved: 0, lowStockThreshold: 5, adjustments: [] } }, { upsert: true, runValidators: true });
  }
  // Never replace source claims/reviews/variants or overwrite a concurrent management edit.
  await Product.collection.updateOne({ _id: legacy._id, catalogVersion: { $ne: 2 } }, { $set: { slug: legacy.slug || legacy.id, status: 'draft', shortDescription: legacy.desc || '', detailedDescription: legacy.desc || '', catalogVersion: 2 } });
 }
 return report;
}
