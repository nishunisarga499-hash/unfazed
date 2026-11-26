const mongoose = require('mongoose');

const noteHistorySchema = new mongoose.Schema(
  {
    version: {
      type: Number,
      required: true,
    },
    content: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    htmlContent: {
      type: String,
      default: '',
    },
    editedAt: {
      type: Date,
      default: Date.now,
    },
    editedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Therapist',
    },
  },
  { _id: false }
);

const sessionNoteSchema = new mongoose.Schema(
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
      required: [true, 'Client reference is required'],
      index: true,
    },
    session: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Session',
      default: null,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Note title is required'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters'],
      default: 'Session Note',
    },
    visibility: {
      type: String,
      enum: {
        values: ['private', 'shared'],
        message: "Visibility must be either 'private' or 'shared'",
      },
      default: 'private',
      index: true,
    },
    templateType: {
      type: String,
      enum: {
        values: ['blank', 'soap', 'dap'],
        message: "Template type must be 'blank', 'soap', or 'dap'",
      },
      default: 'blank',
      index: true,
    },
    // TipTap document object (JSON representation)
    content: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({ type: 'doc', content: [] }),
    },
    // Rendered HTML for fast rendering and search
    htmlContent: {
      type: String,
      default: '',
    },
    summary: {
      type: String,
      default: '',
      maxlength: [1000, 'Summary cannot exceed 1000 characters'],
    },
    tags: {
      type: [String],
      default: [],
    },
    isLocked: {
      type: Boolean,
      default: false,
    },
    lockedAt: {
      type: Date,
      default: null,
    },
    version: {
      type: Number,
      default: 1,
    },
    history: {
      type: [noteHistorySchema],
      default: [],
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Virtual aliases for API compatibility
sessionNoteSchema.virtual('therapistId').get(function () {
  return this.therapist;
});

sessionNoteSchema.virtual('clientId').get(function () {
  return this.client;
});

sessionNoteSchema.virtual('sessionId').get(function () {
  return this.session;
});

// Compound indexes for optimal querying
sessionNoteSchema.index({ therapist: 1, client: 1, createdAt: -1 });
sessionNoteSchema.index({ client: 1, visibility: 1, createdAt: -1 });
sessionNoteSchema.index({ session: 1, visibility: 1 });
sessionNoteSchema.index({ title: 'text', summary: 'text', htmlContent: 'text' });

module.exports = mongoose.model('SessionNote', sessionNoteSchema);
