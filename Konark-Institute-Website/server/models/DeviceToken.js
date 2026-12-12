const mongoose = require('mongoose');

/**
 * Konark Institute of Science and Technology (KIST)
 * DeviceToken Model - Phase 13 Step 3 Push Notifications
 */

const PLATFORMS = ['ANDROID', 'WEB', 'OTHER'];

const deviceTokenSchema = new mongoose.Schema(
  {
    userId: {
      type: String,
      required: [true, 'User ID is required'],
      trim: true,
      index: true,
    },
    token: {
      type: String,
      required: [true, 'Device push token is required'],
      trim: true,
    },
    platform: {
      type: String,
      enum: {
        values: PLATFORMS,
        message: '{VALUE} is not a valid platform',
      },
      default: 'ANDROID',
    },
    deviceName: {
      type: String,
      trim: true,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    lastSeenAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
deviceTokenSchema.index({ userId: 1, token: 1 }, { unique: true });
deviceTokenSchema.index({ userId: 1, isActive: 1 });

const DeviceToken = mongoose.models.DeviceToken || mongoose.model('DeviceToken', deviceTokenSchema);

module.exports = DeviceToken;
