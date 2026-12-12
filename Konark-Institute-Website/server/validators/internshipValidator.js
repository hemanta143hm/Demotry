/**
 * Konark Institute of Science and Technology (KIST)
 * Internship Input & Verification Validator - Phase 12 Step 4
 */

const { INTERNSHIP_TYPES, INTERNSHIP_STATUSES, VERIFICATION_STATUSES } = require('../models/Internship');

/**
 * Validates URLs ensuring safe scheme (http:// or https://)
 * Strictly disallows javascript:, data:, file:, etc.
 */
function isValidHttpUrl(string) {
  if (!string || typeof string !== 'string') return false;
  const trimmed = string.trim();
  if (!/^https?:\/\/.+/i.test(trimmed)) {
    return false;
  }
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('data:') || lower.startsWith('file:') || lower.startsWith('vbscript:')) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch (err) {
    return false;
  }
}

/**
 * Validates internship creation and update inputs
 */
function validateInternshipInput(data = {}, isUpdate = false) {
  const errors = [];

  // Company Name
  if (!isUpdate || data.companyName !== undefined) {
    if (!data.companyName || typeof data.companyName !== 'string' || !data.companyName.trim()) {
      errors.push('Company name is required.');
    } else if (data.companyName.trim().length > 200) {
      errors.push('Company name cannot exceed 200 characters.');
    }
  }

  // Role
  if (!isUpdate || data.role !== undefined) {
    if (!data.role || typeof data.role !== 'string' || !data.role.trim()) {
      errors.push('Role is required.');
    } else if (data.role.trim().length > 150) {
      errors.push('Role cannot exceed 150 characters.');
    }
  }

  // Domain
  if (!isUpdate || data.domain !== undefined) {
    if (!data.domain || typeof data.domain !== 'string' || !data.domain.trim()) {
      errors.push('Domain is required.');
    } else if (data.domain.trim().length > 150) {
      errors.push('Domain cannot exceed 150 characters.');
    }
  }

  // Internship Type
  if (!isUpdate || data.internshipType !== undefined) {
    if (!data.internshipType) {
      errors.push('Internship type is required.');
    } else if (!INTERNSHIP_TYPES.includes(data.internshipType)) {
      errors.push(`Invalid internship type. Allowed types: ${INTERNSHIP_TYPES.join(', ')}`);
    }
  }

  // Semester requirement
  if (!isUpdate && !data.semesterId) {
    errors.push('Semester is required.');
  }

  // Company Website URL security
  if (data.companyWebsite && data.companyWebsite.trim()) {
    if (!isValidHttpUrl(data.companyWebsite.trim())) {
      errors.push('Company website must be a valid URL starting with http:// or https://');
    }
  }

  // Dates validation
  if (!isUpdate || (data.startDate !== undefined && data.endDate !== undefined)) {
    if (!data.startDate) {
      errors.push('Start date is required.');
    }
    if (!data.endDate) {
      errors.push('End date is required.');
    }
    if (data.startDate && data.endDate) {
      const start = new Date(data.startDate);
      const end = new Date(data.endDate);
      if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        errors.push('Start date and end date must be valid dates.');
      } else if (start > end) {
        errors.push('Start date must be before or equal to end date.');
      }
    }
  } else {
    if (data.startDate && isNaN(new Date(data.startDate).getTime())) {
      errors.push('Start date is invalid.');
    }
    if (data.endDate && isNaN(new Date(data.endDate).getTime())) {
      errors.push('End date is invalid.');
    }
  }

  // Status check
  if (data.status !== undefined) {
    if (!INTERNSHIP_STATUSES.includes(data.status)) {
      errors.push(`Invalid status. Allowed statuses: ${INTERNSHIP_STATUSES.join(', ')}`);
    }
  }

  // Description check
  if (data.description && typeof data.description === 'string' && data.description.length > 5000) {
    errors.push('Description cannot exceed 5000 characters.');
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validates Owner verification input
 */
function validateVerificationInput(data = {}) {
  const errors = [];

  if (!data.verificationStatus) {
    errors.push('Verification status is required.');
  } else if (!VERIFICATION_STATUSES.includes(data.verificationStatus)) {
    errors.push(`Invalid verification status. Allowed statuses: ${VERIFICATION_STATUSES.join(', ')}`);
  }

  if (data.verificationRemarks !== undefined && typeof data.verificationRemarks === 'string') {
    if (data.verificationRemarks.trim().length > 2000) {
      errors.push('Verification remarks cannot exceed 2000 characters.');
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

module.exports = {
  validateInternshipInput,
  validateVerificationInput,
  isValidHttpUrl,
};
