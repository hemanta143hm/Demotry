const mongoose = require('mongoose');

/**
 * KIST Institutional Brand Setting Model
 * Permanent server-side persistence for logo and campus background.
 * Survives server restarts and Render container restarts.
 */
const BrandSettingSchema = new mongoose.Schema(
  {
    settingKey: {
      type: String,
      default: 'kist_branding',
      unique: true,
      index: true,
    },
    logo: {
      filename: { type: String, default: 'kist-logo.png' },
      mime: { type: String, default: 'image/png' },
      sizeBytes: { type: Number, default: 0 },
      base64: { type: String, default: '' },
      storageProvider: { type: String, enum: ['firebase', 'local', 'mongodb', 'LOCAL_TERMUX_STORAGE', 'REMOTE_TERMUX_STORAGE', 'termux'], default: 'REMOTE_TERMUX_STORAGE' },
      storagePath: { type: String, default: '' },
      storageUrl: { type: String, default: '' },
      dimensions: {
        width: { type: Number, default: 0 },
        height: { type: Number, default: 0 },
      },
      updatedAt: { type: Date, default: Date.now },
      version: { type: Number, default: 1 },
    },
    campus: {
      filename: { type: String, default: 'kist-campus.jpg' },
      mime: { type: String, default: 'image/jpeg' },
      sizeBytes: { type: Number, default: 0 },
      base64: { type: String, default: '' },
      storageProvider: { type: String, enum: ['firebase', 'local', 'mongodb', 'LOCAL_TERMUX_STORAGE', 'REMOTE_TERMUX_STORAGE', 'termux'], default: 'REMOTE_TERMUX_STORAGE' },
      storagePath: { type: String, default: '' },
      storageUrl: { type: String, default: '' },
      dimensions: {
        width: { type: Number, default: 0 },
        height: { type: Number, default: 0 },
      },
      updatedAt: { type: Date, default: Date.now },
      version: { type: Number, default: 1 },
    },
    version: {
      type: Number,
      default: 1,
    },
    updatedBy: {
      type: String,
      default: 'SYSTEM_DEFAULT',
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.models.BrandSetting || mongoose.model('BrandSetting', BrandSettingSchema);
