const mongoose = require('mongoose');

const packageSchema = new mongoose.Schema(
  {
    therapist: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Therapist',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Package name is required'],
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    sessionCount: {
      type: Number,
      enum: [3, 6, 12],
      required: [true, 'Session count must be 3, 6, or 12'],
    },
    price: {
      type: Number, // Total package price in INR
      required: [true, 'Package price is required'],
      min: 0,
    },
    pricePerSession: {
      type: Number,
      min: 0,
    },
    discountPercentage: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    validityDays: {
      type: Number, // e.g. 90 days for 3 sessions, 180 for 6 sessions, 365 for 12 sessions
      required: true,
      default: 90,
      min: 1,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  { timestamps: true }
);

// Auto-compute pricePerSession before saving
packageSchema.pre('save', function (next) {
  if (this.sessionCount && this.price) {
    this.pricePerSession = Math.round(this.price / this.sessionCount);
  }
  next();
});

module.exports = mongoose.model('Package', packageSchema);
