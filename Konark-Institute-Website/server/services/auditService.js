const AuditLog = require('../models/AuditLog');

/**
 * Konark Institute of Science and Technology (KIST)
 * Audit Service — Phase 16
 * Secure institutional activity tracking and sanitization
 */

// Keys to recursively redact from audit log metadata
const SENSITIVE_KEYS = new Set([
  'password',
  'passwordhash',
  'password_hash',
  'token',
  'accesstoken',
  'refreshtoken',
  'secret',
  'jwt_secret',
  'authorization',
  'cookie',
]);

/**
 * Deep sanitization to ensure no sensitive credentials leak into logs
 */
function sanitizeMetadata(obj, depth = 0) {
  if (!obj || typeof obj !== 'object' || depth > 4) {
    return obj;
  }
  if (Array.isArray(obj)) {
    return obj.map((item) => sanitizeMetadata(item, depth + 1));
  }
  const sanitized = {};
  for (const [key, val] of Object.entries(obj)) {
    if (SENSITIVE_KEYS.has(key.toLowerCase())) {
      sanitized[key] = '[REDACTED]';
    } else if (val && typeof val === 'object') {
      sanitized[key] = sanitizeMetadata(val, depth + 1);
    } else {
      sanitized[key] = val;
    }
  }
  return sanitized;
}

/**
 * Record an audit log entry safely
 */
async function logAction({
  actorUserId = 'SYSTEM',
  actorRole = 'SYSTEM',
  actorName = 'System',
  action = 'OTHER',
  module = 'SYSTEM',
  entityType = '',
  entityId = '',
  description = '',
  ipAddress = '',
  userAgent = '',
  metadata = {},
  req = null,
}) {
  try {
    if (req) {
      if (!actorUserId && req.user) actorUserId = req.user.userId || req.user.id;
      if (!actorRole && req.user) actorRole = req.user.role;
      if (!actorName && req.user) actorName = req.user.name || req.user.userId;
      if (!ipAddress) ipAddress = req.ip || req.headers?.['x-forwarded-for'] || req.socket?.remoteAddress || '';
      if (!userAgent) userAgent = req.headers?.['user-agent'] || '';
    }

    const logId = await AuditLog.generateLogId();
    const cleanMetadata = sanitizeMetadata(metadata || {});

    const logEntry = new AuditLog({
      logId,
      actorUserId: actorUserId || 'SYSTEM',
      actorRole: actorRole || 'SYSTEM',
      actorName: actorName || 'System',
      action: (action || 'OTHER').toUpperCase(),
      module: (module || 'SYSTEM').toUpperCase(),
      entityType: entityType || '',
      entityId: entityId ? String(entityId) : '',
      description: description || `${action} action in ${module}`,
      ipAddress: ipAddress || '',
      userAgent: userAgent || '',
      metadata: cleanMetadata,
    });

    if (require('mongoose').connection.readyState === 1) {
      await logEntry.save();
    }
    return logEntry;
  } catch (err) {
    // Non-blocking: Audit failure should never crash core business operations
    console.error('[AuditService Warning] Failed to persist audit log:', err.message);
    return null;
  }
}

module.exports = {
  logAction,
  sanitizeMetadata,
};
