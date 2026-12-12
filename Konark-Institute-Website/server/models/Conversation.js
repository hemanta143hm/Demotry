const mongoose = require('mongoose');

/**
 * Konark Institute of Science and Technology (KIST)
 * Conversation Model - Phase 14 Step 2
 * Secure Student ↔ Faculty Private Academic Messaging
 */

const CONVERSATION_STATUSES = ['ACTIVE', 'ARCHIVED', 'BLOCKED'];

const conversationSchema = new mongoose.Schema(
  {
    conversationId: {
      type: String,
      required: [true, 'Conversation ID is required'],
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
    },
    participantIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: [true, 'Student ID reference is required'],
      index: true,
    },
    facultyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Faculty',
      required: [true, 'Faculty ID reference is required'],
      index: true,
    },
    subjectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subject',
      required: [true, 'Subject ID reference is required'],
      index: true,
    },
    programId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Program',
      default: null,
      index: true,
    },
    branchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Branch',
      default: null,
      index: true,
    },
    semesterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Semester',
      default: null,
      index: true,
    },
    lastMessageId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Message',
      default: null,
    },
    lastMessageAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    status: {
      type: String,
      enum: {
        values: CONVERSATION_STATUSES,
        message: '{VALUE} is not a valid conversation status',
      },
      default: 'ACTIVE',
      index: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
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

// Compound and secondary indexes
conversationSchema.index({ studentId: 1, facultyId: 1, subjectId: 1, status: 1 });
conversationSchema.index({ participantIds: 1 });
conversationSchema.index({ lastMessageAt: -1 });

// Static generator for institutional Conversation ID (e.g. KISTCONV00001)
conversationSchema.statics.generateConversationId = async function () {
  const ConversationModel = mongoose.models.Conversation || this;
  if (mongoose.connection.readyState !== 1) {
    return 'KISTCONV00001';
  }
  let attempts = 0;
  const maxAttempts = 10;
  while (attempts < maxAttempts) {
    attempts++;
    const count = await ConversationModel.countDocuments();
    const nextSeq = count + attempts;
    const candidateId = `KISTCONV${String(nextSeq).padStart(5, '0')}`;
    const exists = await ConversationModel.findOne({ conversationId: candidateId });
    if (!exists) {
      return candidateId;
    }
  }
  return `KISTCONV${Date.now()}`;
};

const Conversation =
  mongoose.models.Conversation || mongoose.model('Conversation', conversationSchema);

module.exports = Conversation;
