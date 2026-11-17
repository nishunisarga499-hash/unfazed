const mongoose = require('mongoose');

const timeRangeSchema = new mongoose.Schema(
  {
    start: {
      type: String, // "09:00" in 24h format
      required: true,
      match: [/^([01]\d|2[0-3]):([0-5]\d)$/, 'Time must be in HH:mm 24-hour format'],
    },
    end: {
      type: String, // "17:00" in 24h format
      required: true,
      match: [/^([01]\d|2[0-3]):([0-5]\d)$/, 'Time must be in HH:mm 24-hour format'],
    },
  },
  { _id: true }
);

const dayScheduleSchema = new mongoose.Schema(
  {
    dayOfWeek: {
      type: Number, // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
      required: true,
      min: 0,
      max: 6,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    timeRanges: {
      type: [timeRangeSchema],
      default: [{ start: '09:00', end: '17:00' }],
    },
  },
  { _id: false }
);

const blockedDateSchema = new mongoose.Schema(
  {
    startDate: {
      type: Date,
      required: true,
    },
    endDate: {
      type: Date,
      required: true,
    },
    reason: {
      type: String,
      trim: true,
      default: 'Unavailable',
    },
    isFullDay: {
      type: Boolean,
      default: true,
    },
  },
  { _id: true }
);

const defaultWeeklySchedule = [
  { dayOfWeek: 1, isActive: true, timeRanges: [{ start: '09:00', end: '17:00' }] }, // Mon
  { dayOfWeek: 2, isActive: true, timeRanges: [{ start: '09:00', end: '17:00' }] }, // Tue
  { dayOfWeek: 3, isActive: true, timeRanges: [{ start: '09:00', end: '17:00' }] }, // Wed
  { dayOfWeek: 4, isActive: true, timeRanges: [{ start: '09:00', end: '17:00' }] }, // Thu
  { dayOfWeek: 5, isActive: true, timeRanges: [{ start: '09:00', end: '17:00' }] }, // Fri
  { dayOfWeek: 6, isActive: false, timeRanges: [{ start: '10:00', end: '14:00' }] }, // Sat
  { dayOfWeek: 0, isActive: false, timeRanges: [] }, // Sun
];

const availabilitySchema = new mongoose.Schema(
  {
    therapist: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Therapist',
      required: true,
      unique: true,
      index: true,
    },
    timezone: {
      type: String,
      default: 'Asia/Kolkata',
      required: true,
    },
    weeklySchedule: {
      type: [dayScheduleSchema],
      default: defaultWeeklySchedule,
    },
    blockedDates: {
      type: [blockedDateSchema],
      default: [],
    },
    bufferTimeMinutes: {
      type: Number,
      default: 10,
      min: 0,
      max: 60,
    },
    cancellationWindowHours: {
      type: Number,
      default: 24,
      min: 0,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Availability', availabilitySchema);
