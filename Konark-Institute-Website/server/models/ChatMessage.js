const mongoose = require('mongoose');

/**
 * Konark Institute of Science and Technology (KIST)
 * ChatMessage Model - Phase 20
 * Campus Live Chat entity for real-time room communication with moderation
 */

const chatMessageSchema = new mongoose.Schema(
  {
    messageId: {
      type: String,
      required: [true, 'Message ID is required'],
      unique: true,
      trim: true,
      index: true,
    },
    senderUserId: {
      type: String,
      required: [true, 'Sender User ID is required'],
      trim: true,
      index: true,
    },
    senderName: {
      type: String,
      required: [true, 'Sender Name is required'],
      trim: true,
    },
    senderRole: {
      type: String,
      enum: ['STUDENT', 'TEACHER', 'FACULTY', 'OWNER'],
      required: [true, 'Sender Role is required'],
      index: true,
    },
    senderDepartment: {
      type: String,
      default: '',
      trim: true,
    },
    senderAvatar: {
      type: String,
      default: '',
      trim: true,
    },
    roomId: {
      type: String,
      default: 'campus-general',
      trim: true,
      index: true,
    },
    message: {
      type: String,
      required: [true, 'Message text is required'],
      trim: true,
      maxlength: [2000, 'Message cannot exceed 2000 characters'],
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'DELETED_BY_USER', 'MODERATED_BY_OWNER'],
      default: 'ACTIVE',
      index: true,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
    deletedBy: {
      type: String,
      default: null,
    },
    deletedByRole: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Compound index for high-speed chronological pagination
chatMessageSchema.index({ roomId: 1, createdAt: -1 });

// Safe JSON serialization (never leaks sensitive internal fields)
chatMessageSchema.methods.toSafeObject = function () {
  return {
    id: this._id,
    messageId: this.messageId,
    senderUserId: this.senderUserId,
    senderName: this.senderName,
    senderRole: this.senderRole,
    senderDepartment: this.senderDepartment,
    senderAvatar: this.senderAvatar,
    roomId: this.roomId,
    message: this.status === 'ACTIVE' ? this.message : (this.status === 'MODERATED_BY_OWNER' ? '[Message removed by moderator]' : '[Message deleted]'),
    status: this.status,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

module.exports = mongoose.model('ChatMessage', chatMessageSchema);
