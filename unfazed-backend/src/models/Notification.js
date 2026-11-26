const mongoose = require('mongoose');

const channelLogSchema = new mongoose.Schema(
  {
    channel: {
      type: String,
      enum: ['in-app', 'email', 'whatsapp-stub'],
      required: true,
    },
    status: {
      type: String,
      enum: ['delivered', 'queued', 'failed', 'sent'],
      default: 'sent',
    },
    sentAt: {
      type: Date,
      default: Date.now,
    },
    error: {
      type: String,
      default: null,
    },
  },
  { _id: false }
);

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      required: [true, 'Recipient ID is required'],
      refPath: 'recipientModel',
      index: true,
    },
    recipientModel: {
      type: String,
      required: true,
      enum: ['Therapist', 'User'],
      default: 'User',
    },
    recipientRole: {
      type: String,
      enum: ['therapist', 'client'],
      required: true,
    },
    type: {
      type: String,
      enum: [
        'booking_confirmed',
        'booking_cancelled',
        'reminder_24h',
        'session_completed',
        'new_message',
        'intake_completed',
        'system',
      ],
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Notification title is required'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },
    message: {
      type: String,
      required: [true, 'Notification message is required'],
      trim: true,
      maxlength: [2000, 'Message cannot exceed 2000 characters'],
    },
    data: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    read: {
      type: Boolean,
      default: false,
      index: true,
    },
    readAt: {
      type: Date,
      default: null,
    },
    channels: {
      type: [channelLogSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

notificationSchema.index({ recipient: 1, read: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
