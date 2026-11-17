const mongoose = require('mongoose');

const waitlistSchema = new mongoose.Schema(
  {
    therapist: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Therapist',
      required: true,
      index: true,
    },
    slotStart: {
      type: Date,
      required: true,
      index: true,
    },
    slotEnd: {
      type: Date,
      required: true,
    },
    clientDetails: {
      name: {
        type: String,
        required: true,
        trim: true,
      },
      email: {
        type: String,
        required: true,
        lowercase: true,
        trim: true,
      },
      phone: {
        type: String,
        required: true,
        trim: true,
      },
    },
    service: {
      name: { type: String, default: 'Individual Consultation' },
      duration: { type: Number, default: 50 },
      price: { type: Number, default: 1500 },
    },
    status: {
      type: String,
      enum: ['waiting', 'offered', 'booked', 'expired', 'cancelled'],
      default: 'waiting',
      index: true,
    },
    offeredAt: {
      type: Date,
      default: null,
    },
    offerExpiresAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Waitlist', waitlistSchema);
