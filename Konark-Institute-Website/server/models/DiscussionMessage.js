const mongoose = require('mongoose');

/**
 * Konark Institute of Science and Technology (KIST)
 * Discussion Message Model - Phase 14 Step 1
 * Academic Student ↔ Faculty Discussion Messages
 */

const SENDER_ROLES = ['STUDENT', 'TEACHER', 'FACULTY', 'OWNER', 'ADMIN'];

const discussionMessageSchema = new mongoose.Schema(
  {
    messageId: {
      type: String,
      unique: true,
      index: true,
      uppercase: true,
      trim: true,
    },

    discussionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Discussion',
      required: [true, 'Discussion reference is required'],
      index: true,
    },

    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Sender User reference is required'],
      index: true,
    },

    senderRole: {
      type: String,
      enum: SENDER_ROLES,
      required: [true, 'Sender role is required'],
      index: true,
    },

    message: {
      type: String,
      required: [true, 'Message content is required'],
      trim: true,
      minlength: [1, 'Message cannot be empty'],
      maxlength: [4000, 'Message cannot exceed 4000 characters'],
    },

    attachmentReference: {
      type: String,
      default: null,
      trim: true,
    },

    isEdited: {
      type: Boolean,
      default: false,
    },

    editedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Static generator for institutional unique Message ID (e.g. KISTMSG00001)
discussionMessageSchema.statics.generateMessageId = async function () {
  const MessageModel = mongoose.models.DiscussionMessage || this;
  if (mongoose.connection.readyState !== 1) {
    return 'KISTMSG00001';
  }
  let attempts = 0;
  const maxAttempts = 10;

  while (attempts < maxAttempts) {
    attempts++;
    let count = 0;
    try {
      count = await MessageModel.countDocuments();
    } catch (_) {
      count = 0;
    }

    const num = count + attempts;
    const candidateId = `KISTMSG${String(num).padStart(5, '0')}`;
    try {
      const existing = await MessageModel.findOne({ messageId: candidateId });
      if (!existing) {
        return candidateId;
      }
    } catch (_) {
      return candidateId;
    }

    const rand = Math.floor(10000 + Math.random() * 90000);
    const fallbackId = `KISTMSG${rand}`;
    try {
      const existingFallback = await MessageModel.findOne({ messageId: fallbackId });
      if (!existingFallback) {
        return fallbackId;
      }
    } catch (_) {
      return fallbackId;
    }
  }

  return `KISTMSG${Date.now().toString().slice(-5)}`;
};

// Pre-save hook: Automatically generate unique sequential KISTMSG ID
discussionMessageSchema.pre('save', async function (next) {
  if (!this.messageId) {
    this.messageId = await mongoose.model('DiscussionMessage').generateMessageId();
  }
  next();
});

// Composite indexes for fast sequential message rendering
discussionMessageSchema.index({ discussionId: 1, createdAt: 1 });

module.exports = mongoose.model('DiscussionMessage', discussionMessageSchema);
module.exports.SENDER_ROLES = SENDER_ROLES;
