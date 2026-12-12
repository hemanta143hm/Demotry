const mongoose = require('mongoose');

/**
 * Konark Institute of Science and Technology (KIST)
 * Audit Log Model — Phase 16 Owner Full Control Center & System Oversight
 */

const AUDIT_MODULES = [
  'AUTH',
  'STUDENTS',
  'FACULTY',
  'ACADEMIC',
  'ATTENDANCE',
  'EXAMINATIONS',
  'RESULTS',
  'ASSIGNMENTS',
  'PROJECTS',
  'INTERNSHIPS',
  'NOTICES',
  'NOTIFICATIONS',
  'DISCUSSIONS',
  'MESSAGES',
  'LIBRARY',
  'PLACEMENTS',
  'SCHOLARSHIPS',
  'EVENTS',
  'USERS',
  'SETTINGS',
  'EXPORT',
  'SYSTEM',
  'SECURITY',
];

const AUDIT_ACTIONS = [
  'LOGIN',
  'LOGOUT',
  'CREATE',
  'UPDATE',
  'DELETE',
  'STATUS_CHANGE',
  'PASSWORD_RESET',
  'ARCHIVE',
  'RESTORE',
  'ISSUE',
  'RETURN',
  'RENEW',
  'APPLY',
  'APPROVE',
  'REJECT',
  'REGISTER',
  'CANCEL',
  'EXPORT',
  'CONFIG_CHANGE',
  'SECURITY_ALERT',
  'OTHER',
];

const auditLogSchema = new mongoose.Schema(
  {
    logId: {
      type: String,
      required: [true, 'Log ID is required'],
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
    },
    actorUserId: {
      type: String,
      required: [true, 'Actor User ID is required'],
      trim: true,
      index: true,
    },
    actorRole: {
      type: String,
      trim: true,
      default: 'OWNER',
      index: true,
    },
    actorName: {
      type: String,
      trim: true,
      default: 'System',
    },
    action: {
      type: String,
      required: [true, 'Action is required'],
      trim: true,
      uppercase: true,
      index: true,
    },
    module: {
      type: String,
      required: [true, 'Module is required'],
      trim: true,
      uppercase: true,
      index: true,
    },
    entityType: {
      type: String,
      trim: true,
      default: '',
    },
    entityId: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },
    description: {
      type: String,
      required: [true, 'Audit log description is required'],
      trim: true,
    },
    ipAddress: {
      type: String,
      trim: true,
      default: '',
    },
    userAgent: {
      type: String,
      trim: true,
      default: '',
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
  }
);

// Performance compound indexes
auditLogSchema.index({ actorUserId: 1, createdAt: -1 });
auditLogSchema.index({ module: 1, createdAt: -1 });
auditLogSchema.index({ action: 1, createdAt: -1 });
auditLogSchema.index({ createdAt: -1 });

// Helper to generate unique sequential audit log ID
auditLogSchema.statics.generateLogId = async function () {
  const AuditLogModel = mongoose.models.AuditLog || this;
  if (mongoose.connection.readyState !== 1) {
    const rand = Math.floor(10000000 + Math.random() * 90000000);
    return `KISTLOG${rand}`;
  }
  let unique = false;
  let attempts = 0;
  while (!unique && attempts < 15) {
    attempts++;
    let count = 0;
    try {
      count = await AuditLogModel.countDocuments();
    } catch (_) {
      count = 0;
    }
    const num = count + attempts;
    const candidateId = `KISTLOG${String(num).padStart(8, '0')}`;
    try {
      const existing = await AuditLogModel.findOne({ logId: candidateId });
      if (!existing) {
        return candidateId;
      }
    } catch (_) {
      return `KISTLOG${Date.now()}`;
    }
  }
  return `KISTLOG${Date.now()}`;
};

const AuditLog = mongoose.model('AuditLog', auditLogSchema);

module.exports = AuditLog;
