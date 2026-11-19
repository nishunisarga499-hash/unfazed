const mongoose = require('mongoose');

const packagePurchaseSchema = new mongoose.Schema(
  {
    therapist: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Therapist',
      required: true,
      index: true,
    },
    client: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Client',
      required: true,
      index: true,
    },
    package: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Package',
      required: true,
    },
    payment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Payment',
      default: null,
    },
    packageName: {
      type: String,
      required: true,
    },
    totalSessions: {
      type: Number,
      required: true,
      min: 1,
    },
    remainingSessions: {
      type: Number,
      required: true,
      min: 0,
    },
    pricePaid: {
      type: Number,
      required: true,
      min: 0,
    },
    purchasedAt: {
      type: Date,
      default: Date.now,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['active', 'exhausted', 'expired'],
      default: 'active',
      index: true,
    },
    redemptions: [
      {
        session: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Session',
        },
        redeemedAt: {
          type: Date,
          default: Date.now,
        },
        sessionDate: Date,
        serviceName: String,
      },
    ],
  },
  { timestamps: true }
);

// Helper method: checks if package purchase is valid for redemption
packagePurchaseSchema.methods.canRedeem = function () {
  if (this.status !== 'active') return false;
  if (this.remainingSessions <= 0) return false;
  if (new Date() > new Date(this.expiresAt)) return false;
  return true;
};

module.exports = mongoose.model('PackagePurchase', packagePurchaseSchema);
