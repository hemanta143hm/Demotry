/**
 * Konark Institute of Science and Technology (KIST)
 * Security & Input Validation Helpers - Phase 17
 */

const mongoose = require('mongoose');

/**
 * Validates whether an input is a valid Mongoose/MongoDB ObjectId
 */
function isValidObjectId(id) {
  if (!id) return false;
  if (typeof id !== 'string' && !(id instanceof mongoose.Types.ObjectId)) {
    return false;
  }
  const strId = id.toString();
  return mongoose.Types.ObjectId.isValid(strId) && new mongoose.Types.ObjectId(strId).toString() === strId;
}

/**
 * Validates standard institutional and user email format
 */
function isValidEmail(email) {
  if (!email || typeof email !== 'string') return false;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email.trim()) && email.length <= 150;
}

/**
 * Validates phone numbers (10 to 15 digits, optional + prefix)
 */
function isValidPhone(phone) {
  if (!phone || typeof phone !== 'string') return false;
  const phoneRegex = /^\+?[0-9]{10,15}$/;
  return phoneRegex.test(phone.replace(/[\s-]/g, ''));
}

/**
 * Basic HTML escaping to prevent stored and reflected XSS
 */
function sanitizeHtml(str) {
  if (typeof str !== 'string') return str;
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Validates and bounds pagination parameters to prevent Denial of Service via huge limits
 */
function validatePagination(query = {}) {
  let page = parseInt(query.page, 10);
  let limit = parseInt(query.limit, 10);

  if (isNaN(page) || page < 1) page = 1;
  if (isNaN(limit) || limit < 1) limit = 20;
  if (limit > 100) limit = 100; // Hard ceiling to prevent resource exhaustion

  return { page, limit, skip: (page - 1) * limit };
}

/**
 * Validates strong password policies
 */
function validatePasswordStrength(password) {
  if (!password || typeof password !== 'string') {
    return { isValid: false, message: 'Password is required.' };
  }
  if (password.length < 6) {
    return { isValid: false, message: 'Password must be at least 6 characters long.' };
  }
  return { isValid: true, message: 'Password meets security requirements.' };
}

/**
 * Validates numeric ranges (e.g. CGPA 0-10, percentage 0-100)
 */
function validateNumericRange(val, min, max) {
  const num = Number(val);
  if (isNaN(num)) return false;
  return num >= min && num <= max;
}

module.exports = {
  isValidObjectId,
  isValidEmail,
  isValidPhone,
  sanitizeHtml,
  validatePagination,
  validatePasswordStrength,
  validateNumericRange,
};
