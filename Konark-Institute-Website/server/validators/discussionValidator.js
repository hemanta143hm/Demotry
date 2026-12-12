/**
 * Konark Institute of Science and Technology (KIST)
 * Discussion Validator - Phase 14 Step 1
 * Input sanitation and validation for discussions, messages, and statuses
 */

const { DISCUSSION_STATUSES, PRIORITIES } = require('../models/Discussion');
const path = require('path');

// Strictly forbidden executable / script file extensions from Phase 8 security standard
const FORBIDDEN_EXTENSIONS = new Set([
  '.exe',
  '.bat',
  '.cmd',
  '.sh',
  '.bash',
  '.js',
  '.mjs',
  '.cjs',
  '.vbs',
  '.msi',
  '.php',
  '.py',
  '.rb',
  '.pl',
  '.jar',
  '.apk',
  '.com',
  '.scr',
  '.pif',
  '.reg',
  '.bin',
  '.elf',
  '.dll',
  '.so',
  '.dylib',
  '.jsp',
  '.asp',
  '.aspx',
]);

const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB

/**
 * Validate Discussion Creation Payload
 */
function validateDiscussionInput(data) {
  const errors = [];

  if (!data || typeof data !== 'object') {
    return { isValid: false, errors: ['Request body must be a valid JSON object'] };
  }

  // Title validation
  if (!data.title || typeof data.title !== 'string' || !data.title.trim()) {
    errors.push('Discussion title is required and cannot be empty');
  } else if (data.title.trim().length > 200) {
    errors.push('Discussion title cannot exceed 200 characters');
  }

  // Subject reference validation
  if (!data.subjectId || typeof data.subjectId !== 'string' || !data.subjectId.trim()) {
    errors.push('Subject reference (subjectId) is required');
  }

  // Content validation
  if (!data.content || typeof data.content !== 'string' || !data.content.trim()) {
    errors.push('Discussion content is required and cannot be empty');
  } else if (data.content.trim().length > 5000) {
    errors.push('Discussion content cannot exceed 5000 characters');
  }

  // Priority validation (optional, defaults to NORMAL)
  if (data.priority && !PRIORITIES.includes(data.priority.toUpperCase())) {
    errors.push(`Priority must be one of: ${PRIORITIES.join(', ')}`);
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validate Message Input
 */
function validateMessageInput(data) {
  const errors = [];

  if (!data || typeof data !== 'object') {
    return { isValid: false, errors: ['Request body must be a valid JSON object'] };
  }

  if (!data.message || typeof data.message !== 'string' || !data.message.trim()) {
    errors.push('Message cannot be empty');
  } else if (data.message.trim().length > 4000) {
    errors.push('Message cannot exceed 4000 characters');
  }

  // Optional attachment reference checks
  if (data.attachmentReference) {
    const ext = path.extname(data.attachmentReference).toLowerCase();
    if (FORBIDDEN_EXTENSIONS.has(ext)) {
      errors.push(`Executable and script files (${ext}) are strictly forbidden`);
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validate Status Transitions
 */
function validateStatusTransition(currentStatus, nextStatus, userRole) {
  const normalizedRole = (userRole || '').toUpperCase();
  const normalizedNext = (nextStatus || '').toUpperCase();

  if (!DISCUSSION_STATUSES.includes(normalizedNext)) {
    return {
      isValid: false,
      message: `Invalid status '${nextStatus}'. Must be one of: ${DISCUSSION_STATUSES.join(', ')}`,
    };
  }

  // If already archived, only owner can modify or inspect
  if (currentStatus === 'ARCHIVED' && normalizedRole !== 'OWNER' && normalizedRole !== 'ADMIN') {
    return {
      isValid: false,
      message: 'Archived discussions are locked and cannot be modified by students or faculty.',
    };
  }

  // Only Owner / Admin can archive discussions
  if (normalizedNext === 'ARCHIVED') {
    if (normalizedRole !== 'OWNER' && normalizedRole !== 'ADMIN') {
      return {
        isValid: false,
        message: 'Only institutional Owner/Admin can archive discussions.',
      };
    }
    return { isValid: true };
  }

  // Student permissions: can mark CLOSED or re-open OPEN
  if (normalizedRole === 'STUDENT') {
    if (normalizedNext === 'ANSWERED') {
      return {
        isValid: false,
        message: 'Only faculty can mark discussions as ANSWERED.',
      };
    }
    if (normalizedNext === 'CLOSED' || normalizedNext === 'OPEN') {
      return { isValid: true };
    }
  }

  // Faculty permissions: can mark ANSWERED, CLOSED, or OPEN
  if (normalizedRole === 'TEACHER' || normalizedRole === 'FACULTY') {
    if (['ANSWERED', 'CLOSED', 'OPEN'].includes(normalizedNext)) {
      return { isValid: true };
    }
  }

  // Owner / Admin can perform any standard transition
  if (normalizedRole === 'OWNER' || normalizedRole === 'ADMIN') {
    return { isValid: true };
  }

  return {
    isValid: false,
    message: `Role ${normalizedRole} cannot transition discussion from ${currentStatus} to ${normalizedNext}.`,
  };
}

module.exports = {
  validateDiscussionInput,
  validateMessageInput,
  validateStatusTransition,
  FORBIDDEN_EXTENSIONS,
  MAX_FILE_SIZE_BYTES,
};
