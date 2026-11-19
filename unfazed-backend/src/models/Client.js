const mongoose = require('mongoose');

const clientSchema = new mongoose.Schema(
  {
    therapist: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Therapist',
      required: [true, 'Therapist reference is required'],
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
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
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address'],
    },
    phone: {
      type: String,
      required: [true, 'Client phone number is required'],
      trim: true,
    },
    status: {
      type: String,
      enum: ['active', 'inactive', 'archived'],
      default: 'active',
      index: true,
    },
    intakeStatus: {
      type: String,
      enum: ['pending', 'completed'],
      default: 'pending',
      index: true,
    },
    intakeToken: {
      type: String,
      default: null,
      index: true,
      sparse: true,
    },
    intakeTokenExpiresAt: {
      type: Date,
      default: null,
    },
    // Detailed Clinical Intake Data
    intakeForm: {
      personal: {
        dob: { type: Date, default: null },
        gender: { type: String, default: '' },
        pronouns: { type: String, default: '' },
        occupation: { type: String, default: '' },
        city: { type: String, default: '' },
        state: { type: String, default: '' },
        address: { type: String, default: '' },
        relationshipStatus: { type: String, default: '' },
      },
      emergencyContact: {
        name: { type: String, default: '' },
        relation: { type: String, default: '' },
        phone: { type: String, default: '' },
        email: { type: String, default: '' },
      },
      presentingConcerns: {
        primaryReasons: { type: [String], default: [] },
        description: { type: String, default: '' },
        goals: { type: String, default: '' },
        severity: {
          type: String,
          enum: ['mild', 'moderate', 'severe', 'crisis', ''],
          default: '',
        },
      },
      medicalHistory: {
        currentMedications: { type: String, default: '' },
        medicalConditions: { type: String, default: '' },
        psychiatricHistory: { type: String, default: '' },
        previousTherapy: { type: Boolean, default: false },
        previousTherapyDetails: { type: String, default: '' },
      },
      preferences: {
        preferredLanguage: { type: String, default: 'English' },
        preferredFormat: {
          type: String,
          enum: ['video', 'audio', 'in-person', 'any', ''],
          default: 'video',
        },
        additionalNotes: { type: String, default: '' },
      },
      completedAt: { type: Date, default: null },
    },
    // Digital Informed Consent Audit Trail
    consent: {
      accepted: {
        type: Boolean,
        default: false,
      },
      acceptedAt: {
        type: Date,
        default: null,
      },
      consentVersion: {
        type: String,
        default: 'v1.0',
      },
      ipAddress: {
        type: String,
        default: '',
      },
      userAgent: {
        type: String,
        default: '',
      },
      consentText: {
        type: String,
        default: '',
      },
    },
    notes: {
      type: String,
      default: '',
      maxlength: [5000, 'Notes cannot exceed 5000 characters'],
    },
    totalSessions: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastSessionDate: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Compound Unique Index: A therapist can only have one client record per unique email address
clientSchema.index({ therapist: 1, email: 1 }, { unique: true });

// Text Index for Fast Search by Name, Email, and Phone
clientSchema.index({ name: 'text', email: 'text', phone: 'text' });

module.exports = mongoose.model('Client', clientSchema);
