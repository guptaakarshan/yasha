import mongoose from 'mongoose';

const galleryImageSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    label: { type: String, required: true }, // e.g. OVERVIEW, RAW HARVEST, STONE CRUSH, CULINARY USE
    src: { type: String, required: true },
  },
  { _id: false }
);

const variantSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true }, // e.g. '100g Glass Jar', '200g Eco Tin', '500g Refill'
    price: { type: Number, required: true, min: 0 },
    originalPrice: { type: Number, min: 0 },
    tag: { type: String, default: '' }, // e.g. 'Most Popular', 'Best Value'
    inStock: { type: Boolean, default: true },
  },
  { _id: false }
);

const provenanceSchema = new mongoose.Schema(
  {
    origin: { type: String, default: 'Jaintia Hills, Meghalaya' },
    purity: { type: String, default: 'Zero Lead Chromate' },
    heirloom: { type: String, default: 'Non-Irradiated Rhizome' },
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
    },
    category: {
      type: String,
      required: [true, 'Product category is required'],
      enum: ['Spices', 'Millets', 'Flours', 'Roasted Namkeen'],
      index: true,
    },
    displayCategory: {
      type: String,
      trim: true,
    },
    size: {
      type: String,
      required: true,
      trim: true,
    },
    price: {
      type: Number,
      required: [true, 'Product price is required'],
      min: [0, 'Price must be positive'],
    },
    originalPrice: {
      type: Number,
      min: 0,
    },
    rating: {
      type: Number,
      default: 5.0,
      min: 0,
      max: 5,
    },
    reviews: {
      type: Number,
      default: 0,
      min: 0,
    },
    badge1: {
      type: String,
      default: null,
      trim: true,
    },
    badge2: {
      type: String,
      default: null,
      trim: true,
    },
    badge1Theme: {
      type: String,
      enum: ['yellow', 'green', 'peach', 'cream'],
      default: 'cream',
    },
    desc: {
      type: String,
      required: [true, 'Product description is required'],
      trim: true,
    },
    image: {
      type: String,
      required: [true, 'Primary product image is required'],
      trim: true,
    },
    galleryImages: [galleryImageSchema],
    provenance: {
      type: provenanceSchema,
      default: () => ({}),
    },
    variants: [variantSchema],
    trustGuarantees: {
      type: [String],
      default: [
        '100% Unadulterated',
        'Zero Artificial Dyes & Fillers',
        'Ground at Ambient Room Temp',
        'Compostable Inner Sealed Liner',
      ],
    },
    inStock: {
      type: Boolean,
      default: true,
      index: true,
    },
    stockQuantity: {
      type: Number,
      default: 100,
      min: 0,
    },
    isFeatured: {
      type: Boolean,
      default: false,
      index: true,
    },
    tags: [
      {
        type: String,
        trim: true,
      },
    ],
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Virtual for discount percentage
productSchema.virtual('discountPercent').get(function () {
  if (this.originalPrice && this.originalPrice > this.price) {
    return Math.round(((this.originalPrice - this.price) / this.originalPrice) * 100);
  }
  return 0;
});

// Compound text index for search (name, category, desc, tags)
productSchema.index({
  name: 'text',
  desc: 'text',
  category: 'text',
  tags: 'text',
});

const Product = mongoose.model('Product', productSchema);
export default Product;
