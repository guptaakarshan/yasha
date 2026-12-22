import mongoose from 'mongoose';
const integer = (min = 0) => ({ type: Number, min, validate: Number.isSafeInteger });
const variantSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
  variantId: { type: String, required: true, unique: true },
  sku: { type: String, required: true, unique: true, uppercase: true, trim: true },
  name: { type: String, required: true },
  packageSize: { type: Number, required: true, min: 0.001 },
  unit: { type: String, enum: ['g', 'kg', 'ml', 'l', 'piece'], required: true },
  sellingPricePaise: { ...integer(1), required: true },
  mrpPaise: { ...integer(1), required: true },
  currency: { type: String, enum: ['INR'], default: 'INR' },
  weightGrams: { type: Number, required: true, min: 0.001 },
  sourceInStock: Boolean,
  sourceBackorder: Boolean,
  available: { type: Boolean, default: false },
  archived: { type: Boolean, default: false },
  images: [{ src: String, alt: String }],
  onHand: { ...integer(), default: 0 },
  reserved: { ...integer(), default: 0 },
  lowStockThreshold: { ...integer(), default: 5 },
  batches: [{ lot: String, manufacturedAt: Date, expiresAt: Date }],
  adjustments: [{ delta: Number, reason: String, actor: mongoose.Schema.Types.ObjectId, at: Date, resultingOnHand: Number }],
}, { timestamps: true, optimisticConcurrency: true });
variantSchema.pre('validate', function () {
  if (this.mrpPaise < this.sellingPricePaise) this.invalidate('mrpPaise', 'MRP must cover selling price');
  if (this.reserved > this.onHand) this.invalidate('reserved', 'Reserved stock exceeds stock on hand');
});
variantSchema.index({ product: 1, archived: 1, available: 1 });
export default mongoose.model('Variant', variantSchema);
