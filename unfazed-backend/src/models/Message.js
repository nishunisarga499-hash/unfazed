const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema(
  {
    conversation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Conversation',
      required: [true, 'Conversation reference is required'],
      index: true,
    },
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      required: [true, 'Sender ID is required'],
      refPath: 'senderModel',
      index: true,
    },
    senderModel: {
      type: String,
      required: true,
      enum: ['Therapist', 'User'],
    },
    senderRole: {
      type: String,
      required: true,
      enum: ['therapist', 'client'],
    },
    content: {
      type: String,
      required: [true, 'Message content cannot be empty'],
      trim: true,
      maxlength: [5000, 'Message cannot exceed 5000 characters'],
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
    attachments: [
      {
        url: { type: String, required: true },
        filename: { type: String, default: '' },
        fileType: { type: String, default: '' },
        fileSize: { type: Number, default: 0 },
      },
    ],
  },
  {
    timestamps: true,
  }
);

// Compound index for fast chronological conversation querying
messageSchema.index({ conversation: 1, createdAt: 1 });
messageSchema.index({ conversation: 1, read: 1 });

module.exports = mongoose.model('Message', messageSchema);
