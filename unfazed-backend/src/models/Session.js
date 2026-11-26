const mongoose = require('mongoose');

const sessionSchema = new mongoose.Schema(
  {
    therapist: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Therapist',
      required: true,
      index: true,
    },
    client: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    clientRecord: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Client',
      default: null,
      index: true,
    },
    intakeCompleted: {
      type: Boolean,
      default: false,
    },
    isGated: {
      type: Boolean,
      default: true,
    },
    clientDetails: {
      name: {
        type: String,
        required: [true, 'Client name is required'],
        trim: true,
      },
      email: {
        type: String,
        required: [true, 'Client email is required'],
        lowercase: true,
        trim: true,
        match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid client email'],
      },
      phone: {
        type: String,
        required: [true, 'Client phone number is required'],
        trim: true,
      },
      notes: {
        type: String,
        default: '',
        maxlength: [1000, 'Notes cannot exceed 1000 characters'],
      },
    },
    service: {
      name: {
        type: String,
        required: true,
        default: 'Individual Consultation',
      },
      duration: {
        type: Number, // in minutes
        required: true,
        min: [5, 'Duration must be at least 5 minutes'],
        default: 50,
      },
      price: {
        type: Number, // in INR
        required: true,
        min: 0,
        default: 1500,
      },
    },
    slotStart: {
      type: Date,
      required: [true, 'Slot start time is required'],
      index: true,
    },
    slotEnd: {
      type: Date,
      required: [true, 'Slot end time is required'],
    },
    timezone: {
      type: String,
      default: 'Asia/Kolkata',
    },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'completed', 'cancelled', 'no-show'],
      default: 'confirmed',
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'refunded'],
      default: 'pending',
    },
    cancelledBy: {
      type: String,
      enum: ['therapist', 'client', null],
      default: null,
    },
    cancellationReason: {
      type: String,
      default: '',
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
    rescheduledFrom: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Session',
      default: null,
    },
    meetingLink: {
      type: String,
      default: '',
    },
    reminderSent: {
      type: Boolean,
      default: false,
      index: true,
    },
    reminderSentAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// ── Compound Unique Index: Prevent Double-Booking ──────────────────────────
// Ensures no two active (non-cancelled) sessions can have the exact same start time for a therapist.
sessionSchema.index(
  { therapist: 1, slotStart: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $ne: 'cancelled' } },
  }
);

module.exports = mongoose.model('Session', sessionSchema);
