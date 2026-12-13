import mongoose from 'mongoose';

export const placementIndexFilter = {
  placementScope: { $type: 'string' }, idempotencyKey: { $type: 'string' },
};

const orderItemSchema = new mongoose.Schema(
  {
    productId: { type: String, required: true },
    name: { type: String, required: true },
    variantName: { type: String, default: '' },
    price: { type: Number, required: true, min: 0 },
    qty: { type: Number, required: true, min: 1, default: 1 },
    image: { type: String },
    subtotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const customerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, required: true, trim: true },
    address: {
      street: { type: String, default: '' },
      city: { type: String, default: '' },
      state: { type: String, default: '' },
      pincode: { type: String, default: '' },
    },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    customer: {
      type: customerSchema,
      required: true,
    },
    items: {
      type: [orderItemSchema],
      validate: [(val) => val.length > 0, 'Order must contain at least one item'],
    },
    pricing: {
      subtotal: { type: Number, required: true, min: 0 },
      shippingFee: { type: Number, default: 0, min: 0 },
      discount: { type: Number, default: 0, min: 0 },
      total: { type: Number, required: true, min: 0 },
    },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'],
      default: 'confirmed',
      index: true,
    },
    paymentMethod: {
      type: String,
      enum: ['cod', 'upi', 'card', 'netbanking'],
      default: 'cod',
    },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'failed', 'cancelled'],
      default: 'pending',
    },
    // Legacy pricing remains in rupees for existing history consumers.
    snapshot: { type: mongoose.Schema.Types.Mixed, immutable: true },
    quoteId: { type: String, immutable: true },
    placementScope: { type: String, immutable: true, select: false },
    idempotencyKey: { type: String, immutable: true, select: false },
    guestAccessHash: { type: String, immutable: true, select: false },
    guestAccessExpiresAt: { type: Date, immutable: true, select: false },
    orderStatus: { type: String, enum: ['confirmed', 'completed', 'cancelled'] },
    fulfillmentStatus: { type: String, enum: ['unfulfilled', 'processing', 'shipped', 'delivered', 'cancelled'] },
    statusHistory: [{
      _id: false, at: Date, actor: mongoose.Schema.Types.ObjectId,
      orderStatus: String, fulfillmentStatus: String, paymentStatus: String, event: String,
    }],
    inventoryRestoredAt: Date,
    collectionVerification: { reference: String, verifiedAt: Date, verifiedBy: mongoose.Schema.Types.ObjectId },
    confirmationEmailStatus: { type: String, enum: ['pending', 'sent', 'failed', 'unconfigured'] },
    confirmationEmailLeaseUntil: { type: Date, select: false },
    cartCleared: Boolean,
    notes: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

orderSchema.index({ quoteId: 1 }, { unique: true, sparse: true });
orderSchema.index({ placementScope: 1, idempotencyKey: 1 }, {
  unique: true, partialFilterExpression: placementIndexFilter,
});

function isSnapshotPath(path) {
  return path === 'snapshot' || path.startsWith('snapshot.');
}
orderSchema.pre('save', function () {
  if (!this.isNew && this.isModified('snapshot')) throw new Error('Order snapshot is immutable');
});
orderSchema.pre(['updateOne', 'updateMany', 'findOneAndUpdate', 'replaceOne', 'findOneAndReplace'], function () {
  const update = this.getUpdate() || {};
  if (Array.isArray(update) || /replace/i.test(this.op) || Object.entries(update).some(([key, value]) =>
    isSnapshotPath(key) || (key.startsWith('$') && Object.entries(value || {}).some(([path, target]) =>
      isSnapshotPath(path) || (key === '$rename' && typeof target === 'string' && isSnapshotPath(target)))))) {
    throw new Error('Order snapshot is immutable');
  }
});

const Order = mongoose.model('Order', orderSchema);
export default Order;
