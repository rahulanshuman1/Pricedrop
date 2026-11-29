import mongoose from 'mongoose';

const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    platform: { type: String, required: true },
    title: String,
    image: String,
    url: { type: String, required: true },
    oldPrice: { type: Number, required: true },
    newPrice: { type: Number, required: true },
    mrp: { type: Number, default: null },
    percent: { type: Number, required: true },
    reason: { type: String, enum: ['drop', 'target'], default: 'drop' },
    seen: { type: Boolean, default: false },
  },
  { timestamps: true }
);

schema.index({ user: 1, platform: 1, createdAt: -1 });
schema.index({ user: 1, seen: 1 });

export const Drop = mongoose.model('Drop', schema);
