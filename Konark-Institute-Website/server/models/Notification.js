const mongoose = require('mongoose');

/**
 * Konark Institute of Science and Technology (KIST)
 * Notification Model - Phase 13 Step 3 Push Notifications + Notification Center
 */

const NOTIFICATION_TYPES = [
  'NOTICE',
  'ASSIGNMENT',
  'RESULT',
  'EXAMINATION',
  'ATTENDANCE',
  'PROJECT',
  'INTERNSHIP',
  'LIBRARY',
  'PLACEMENT',
  'SCHOLARSHIP',
  'EVENT',
  'SYSTEM',
  'OTHER',
];

const NOTIFICATION_PRIORITIES = ['LOW', 'NORMAL', 'HIGH', 'URGENT'];

const notificationSchema = new mongoose.Schema(
  {
    notificationId: {
      type: String,
      required: [true, 'Notification ID is required'],
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
    },
    userId: {
      type: String,
      required: [true, 'Recipient User ID is required'],
      trim: true,
      index: true,
    },
    noticeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Notice',
      default: null,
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
    },
    notificationType: {
      type: String,
      enum: {
        values: NOTIFICATION_TYPES,
        message: '{VALUE} is not a valid notification type',
      },
      default: 'NOTICE',
      index: true,
    },
    priority: {
      type: String,
      enum: {
        values: NOTIFICATION_PRIORITIES,
        message: '{VALUE} is not a valid notification priority',
      },
      default: 'NORMAL',
      index: true,
    },
    actionUrl: {
      type: String,
      trim: true,
      default: '',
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
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate notifications for the same user and notice
notificationSchema.index(
  { userId: 1, noticeId: 1 },
  {
    unique: true,
    partialFilterExpression: { noticeId: { $type: 'objectId' } },
  }
);

// Performance queries
notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ createdAt: -1 });

// Helper to generate unique sequential notification ID
notificationSchema.statics.generateNotificationId = async function () {
  const NotificationModel = mongoose.models.Notification || this;
  if (mongoose.connection.readyState !== 1) {
    const rand = Math.floor(100000 + Math.random() * 900000);
    return `KISTNTF${rand}`;
  }
  let unique = false;
  let attempts = 0;
  while (!unique && attempts < 15) {
    attempts++;
    let count = 0;
    try {
      count = await NotificationModel.countDocuments();
    } catch (_) {
      count = 0;
    }
    const num = count + attempts;
    const candidateId = `KISTNTF${String(num).padStart(8, '0')}`;
    try {
      const existing = await NotificationModel.findOne({ notificationId: candidateId });
      if (!existing) {
        return candidateId;
      }
    } catch (_) {
      return `KISTNTF${Date.now()}`;
    }
  }
  return `KISTNTF${Date.now()}`;
};

// Pre-validate hook to generate notificationId if missing
notificationSchema.pre('validate', async function (next) {
  if (!this.notificationId) {
    this.notificationId = await this.constructor.generateNotificationId();
  }
  next();
});

const Notification = mongoose.models.Notification || mongoose.model('Notification', notificationSchema);

module.exports = Notification;
