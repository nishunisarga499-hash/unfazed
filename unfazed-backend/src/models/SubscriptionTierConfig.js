const mongoose = require('mongoose');

const subscriptionTierConfigSchema = new mongoose.Schema(
  {
    tierId: {
      type: String,
      required: [true, 'Tier ID is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    name: {
      type: String,
      required: [true, 'Plan name is required'],
      trim: true,
    },
    tagline: {
      type: String,
      default: '',
    },
    priceMonthly: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    priceYearly: {
      type: Number,
      default: 0,
      min: 0,
    },
    currency: {
      type: String,
      default: 'INR',
    },
    activeClientLimit: {
      type: Number,
      required: true,
      default: 3, // e.g. 3 for Free, 25 for Pro, 999999 for Premium/Unlimited
    },
    allowedNoteTemplates: {
      type: [String],
      default: ['general'], // 'general', 'soap', 'dap'
    },
    analyticsAccessLevel: {
      type: String,
      enum: ['none', 'basic', 'advanced'],
      default: 'basic',
    },
    features: {
      exportNotes: { type: Boolean, default: false },
      customBranding: { type: Boolean, default: false },
      multiSessionPackages: { type: Boolean, default: false },
      prioritySupport: { type: Boolean, default: false },
    },
    bulletPoints: {
      type: [String],
      default: [],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    displayOrder: {
      type: Number,
      default: 1,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('SubscriptionTierConfig', subscriptionTierConfigSchema);
