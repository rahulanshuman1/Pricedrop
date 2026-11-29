import mongoose from 'mongoose';

const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    url: { type: String, required: true },
    platform: {
      type: String,
      required: true,
      enum: ['amazon', 'flipkart', 'bigbasket', 'zepto', 'blinkit', 'instamart', 'swiggy_food'],
    },
    title: { type: String, default: '' },
    image: { type: String, default: '' },
    currentPrice: { type: Number, default: null },
    mrp: { type: Number, default: null },
    inStock: { type: Boolean, default: true },
    targetPrice: { type: Number, default: null },
    checkIntervalMin: { type: Number, default: 60, min: 15, max: 1440 },
    nextCheckAt: { type: Date, default: () => new Date() },
    lastCheckedAt: { type: Date, default: null },
    lastError: { type: String, default: null },
    failCount: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
    history: {
      type: [{ _id: false, price: Number, at: Date }],
      default: [],
    },
  },
  { timestamps: true }
);

schema.index({ user: 1, url: 1 }, { unique: true });
schema.index({ active: 1, nextCheckAt: 1 });

export const Product = mongoose.model('Product', schema);
