const mongoose = require('mongoose');

/**
 * Konark Institute of Science and Technology (KIST)
 * Message Model - Phase 14 Step 2
 * Private Academic Message entity for 1-on-1 Student ↔ Faculty communication
 */

const messageSchema = new mongoose.Schema(
  {
    messageId: {
      type: String,
      required: [true, 'Message ID is required'],
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
    },
    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Conversation',
      required: [true, 'Conversation reference is required'],
      index: true,
    },
    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Sender ID is required'],
      index: true,
    },
    senderRole: {
      type: String,
      enum: ['STUDENT', 'TEACHER', 'FACULTY'],
      required: [true, 'Sender role is required'],
    },
    message: {
      type: String,
      required: [true, 'Message text is required'],
      trim: true,
      maxlength: [4000, 'Message cannot exceed 4000 characters'],
    },
    attachmentReference: {
      type: String,
      default: null,
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },
    readAt: {
      type: Date,
      default: null,
    },
    isEdited: {
      type: Boolean,
      default: false,
    },
    editedAt: {
      type: Date,
      default: null,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
messageSchema.index({ conversationId: 1, createdAt: 1 });
messageSchema.index({ conversationId: 1, isRead: 1 });

// Static generator for institutional Message ID (e.g. KISTMSG00001)
messageSchema.statics.generateMessageId = async function () {
  const MessageModel = mongoose.models.Message || this;
  if (mongoose.connection.readyState !== 1) {
    return 'KISTMSG00001';
  }
  let attempts = 0;
  const maxAttempts = 10;
  while (attempts < maxAttempts) {
    attempts++;
    const count = await MessageModel.countDocuments();
    const nextSeq = count + attempts;
    const candidateId = `KISTMSG${String(nextSeq).padStart(5, '0')}`;
    const exists = await MessageModel.findOne({ messageId: candidateId });
    if (!exists) {
      return candidateId;
    }
  }
  return `KISTMSG${Date.now()}`;
};

const Message = mongoose.models.Message || mongoose.model('Message', messageSchema);

module.exports = Message;
