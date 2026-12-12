const mongoose = require('mongoose');

/**
 * Konark Institute of Science and Technology (KIST)
 * NoticeRead Model - Phase 13 Step 2 Read / Unread Tracking System
 */
const noticeReadSchema = new mongoose.Schema(
  {
    noticeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Notice',
      required: [true, 'Notice reference is required'],
      index: true,
    },
    userId: {
      type: String,
      required: [true, 'User ID reference is required'],
      trim: true,
      index: true,
    },
    readAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Unique combination: noticeId + userId to prevent duplicate read records
noticeReadSchema.index({ noticeId: 1, userId: 1 }, { unique: true });

const NoticeRead = mongoose.models.NoticeRead || mongoose.model('NoticeRead', noticeReadSchema);

module.exports = NoticeRead;
