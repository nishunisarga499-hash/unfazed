const mongoose = require('mongoose');

const conversationSchema = new mongoose.Schema(
  {
    therapist: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Therapist',
      required: [true, 'Therapist reference is required'],
      index: true,
    },
    client: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Client',
      required: [true, 'Client CRM reference is required'],
      index: true,
    },
    clientUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    lastMessage: {
      type: String,
      default: '',
      maxlength: 1000,
    },
    lastMessageAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    lastSender: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    lastSenderRole: {
      type: String,
      enum: ['therapist', 'client', null],
      default: null,
    },
    unreadCountTherapist: {
      type: Number,
      default: 0,
      min: 0,
    },
    unreadCountClient: {
      type: Number,
      default: 0,
      min: 0,
    },
    status: {
      type: String,
      enum: ['active', 'archived'],
      default: 'active',
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Compound Unique Index: One conversation per therapist-client pair
conversationSchema.index({ therapist: 1, client: 1 }, { unique: true });
conversationSchema.index({ therapist: 1, lastMessageAt: -1 });
conversationSchema.index({ clientUser: 1, lastMessageAt: -1 });

module.exports = mongoose.model('Conversation', conversationSchema);
