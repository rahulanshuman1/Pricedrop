import mongoose from 'mongoose';

const schema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, trim: true, default: '' },
    passwordHash: { type: String, required: true },
    prefs: {
      minDropPercent: { type: Number, default: 2, min: 0, max: 90 },
      notify: { type: Boolean, default: true },
    },
    location: {
      lat: Number,
      lng: Number,
      pincode: { type: String, default: '' },
      city: { type: String, default: '' },
      label: { type: String, default: '' },
      updatedAt: Date,
    },
    fcmTokens: { type: [String], default: [] },
    webPush: {
      type: [
        {
          _id: false,
          endpoint: { type: String, required: true },
          keys: { p256dh: String, auth: String },
        },
      ],
      default: [],
    },
  },
  { timestamps: true }
);

export const User = mongoose.model('User', schema);
