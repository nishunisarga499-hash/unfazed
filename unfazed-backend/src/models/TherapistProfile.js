/**
 * TherapistProfile.js – Extended profile for therapist users.
 * Public-facing data served at /dr-:slug.
 * One-to-one with User (therapist role).
 */
const mongoose = require('mongoose');

const therapistProfileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    slug: {
      type: String,
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[a-z0-9-]{3,50}$/, 'Slug must be 3-50 lowercase alphanumeric chars or hyphens'],
    },
    // Professional
    bio: { type: String, maxlength: [1000, 'Bio cannot exceed 1000 characters'] },
    specialisations: [{ type: String, trim: true }],
    qualifications: [{ type: String, trim: true }],
    yearsOfExperience: { type: Number, min: 0, max: 60 },
    languages: [{ type: String, trim: true }],
    approachesUsed: [{ type: String, trim: true }], // e.g. CBT, DBT, ACT
    licenseNumber: { type: String, trim: true },

    // Pricing
    sessionFee: { type: Number, min: 0, default: 0 },         // in INR
    sessionDurationMins: { type: Number, default: 50 },

    // Availability (simple weekly template; detailed slots in Appointment module)
    timezone: { type: String, default: 'Asia/Kolkata' },

    // Public-facing metadata
    isAcceptingClients: { type: Boolean, default: true },
    profilePicture: { type: String, default: null },
    bannerImage: { type: String, default: null },
    websiteUrl: { type: String },
    socialLinks: {
      linkedin: { type: String },
      instagram: { type: String },
      twitter: { type: String },
    },

    // Location
    city: { type: String, trim: true },
    state: { type: String, trim: true },
    country: { type: String, default: 'India' },
    offersOnlineSession: { type: Boolean, default: true },
    offersInPersonSession: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Auto-generate slug from user name if not provided
therapistProfileSchema.pre('save', function (next) {
  if (!this.slug && this.isNew) {
    // Slug will be set by the controller using the user's name
  }
  next();
});

module.exports = mongoose.model('TherapistProfile', therapistProfileSchema);
