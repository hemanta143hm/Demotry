/**
 * Konark Institute of Science and Technology (KIST)
 * Message Validator - Phase 14 Step 2
 * Validation for Private Academic Messaging and Conversations
 */

const path = require('path');

// Forbidden executable and script extensions from Phase 8 security specification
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

const CONVERSATION_STATUSES = ['ACTIVE', 'ARCHIVED', 'BLOCKED'];

/**
 * Validate attachment file safety
 */
function validateAttachment(attachmentReference) {
  if (!attachmentReference || typeof attachmentReference !== 'string') {
    return { isValid: true };
  }

  const cleanRef = attachmentReference.trim();
  if (!cleanRef) {
    return { isValid: true };
  }

  // Extract extension from path or URL
  const ext = path.extname(cleanRef.split('?')[0]).toLowerCase();
  if (ext && FORBIDDEN_EXTENSIONS.has(ext)) {
    return {
      isValid: false,
      error: `Security violation: Files with extension '${ext}' are dangerous and strictly prohibited.`,
    };
  }

  return { isValid: true };
}

/**
 * Validate conversation creation payload
 */
function validateConversationInput(data) {
  const errors = [];

  if (!data || typeof data !== 'object') {
    return { isValid: false, errors: ['Request body must be a valid JSON object'] };
  }

  // subjectId is required
  if (!data.subjectId || typeof data.subjectId !== 'string' || !data.subjectId.trim()) {
    errors.push('Subject reference (subjectId) is required to establish academic context');
  }

  // Optional initial message validation
  if (data.message !== undefined && data.message !== null) {
    if (typeof data.message !== 'string' || !data.message.trim()) {
      errors.push('Initial message, if provided, cannot be empty or whitespace only');
    } else if (data.message.trim().length > 4000) {
      errors.push('Initial message cannot exceed 4000 characters');
    }
  }

  // Attachment validation if present
  if (data.attachmentReference) {
    const attachmentCheck = validateAttachment(data.attachmentReference);
    if (!attachmentCheck.isValid) {
      errors.push(attachmentCheck.error);
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validate single message creation payload
 */
function validateMessageInput(data) {
  const errors = [];

  if (!data || typeof data !== 'object') {
    return { isValid: false, errors: ['Request body must be a valid JSON object'] };
  }

  // Message content validation
  if (!data.message || typeof data.message !== 'string' || !data.message.trim()) {
    errors.push('Message text is required and cannot be empty');
  } else if (data.message.trim().length > 4000) {
    errors.push('Message text cannot exceed 4000 characters');
  }

  // Attachment validation if present
  if (data.attachmentReference) {
    const attachmentCheck = validateAttachment(data.attachmentReference);
    if (!attachmentCheck.isValid) {
      errors.push(attachmentCheck.error);
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validate conversation status update
 */
function validateConversationStatus(status) {
  if (!status || typeof status !== 'string') {
    return { isValid: false, error: 'Status is required' };
  }
  const upperStatus = status.trim().toUpperCase();
  if (!CONVERSATION_STATUSES.includes(upperStatus)) {
    return {
      isValid: false,
      error: `Invalid status. Allowed statuses: ${CONVERSATION_STATUSES.join(', ')}`,
    };
  }
  return { isValid: true, status: upperStatus };
}

module.exports = {
  FORBIDDEN_EXTENSIONS,
  CONVERSATION_STATUSES,
  validateAttachment,
  validateConversationInput,
  validateMessageInput,
  validateConversationStatus,
};
