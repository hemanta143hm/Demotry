/**
 * Konark Institute of Science and Technology (KIST)
 * Project Input & Review Validator - Phase 12 Step 3
 */

const { PROJECT_TYPES, PROJECT_STATUSES, REVIEW_STATUSES } = require('../models/Project');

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
  // Check for dangerous keywords or schemes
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
 * Validates project creation or update data
 */
function validateProjectInput(data = {}, isUpdate = false) {
  const errors = [];

  // Title
  if (!isUpdate || data.title !== undefined) {
    if (!data.title || typeof data.title !== 'string' || !data.title.trim()) {
      errors.push('Project title is required.');
    } else if (data.title.trim().length > 200) {
      errors.push('Project title cannot exceed 200 characters.');
    }
  }

  // Description
  if (!isUpdate || data.description !== undefined) {
    if (!data.description || typeof data.description !== 'string' || !data.description.trim()) {
      errors.push('Project description is required.');
    } else if (data.description.trim().length > 5000) {
      errors.push('Project description cannot exceed 5,000 characters.');
    }
  }

  // Project Type
  if (!isUpdate || data.projectType !== undefined) {
    if (!data.projectType) {
      errors.push('Project type is required.');
    } else if (!PROJECT_TYPES.includes(data.projectType)) {
      errors.push(`Invalid project type. Allowed types: ${PROJECT_TYPES.join(', ')}`);
    }
  }

  // Semester check if supplied
  if (!isUpdate && !data.semesterId) {
    errors.push('Semester is required.');
  }

  // GitHub URL format
  if (data.githubUrl && data.githubUrl.trim()) {
    if (!isValidHttpUrl(data.githubUrl.trim())) {
      errors.push('GitHub URL must be a valid web URL starting with http:// or https://');
    }
  }

  // Live Demo URL format
  if (data.liveUrl && data.liveUrl.trim()) {
    if (!isValidHttpUrl(data.liveUrl.trim())) {
      errors.push('Live Demo URL must be a valid web URL starting with http:// or https://');
    }
  }

  // Dates validation
  if (data.startDate && data.endDate) {
    const start = new Date(data.startDate);
    const end = new Date(data.endDate);
    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      errors.push('Start date and end date must be valid dates.');
    } else if (start > end) {
      errors.push('Start date must be before or equal to end date.');
    }
  } else if (data.startDate) {
    if (isNaN(new Date(data.startDate).getTime())) {
      errors.push('Start date is invalid.');
    }
  } else if (data.endDate) {
    if (isNaN(new Date(data.endDate).getTime())) {
      errors.push('End date is invalid.');
    }
  }

  // Status check if provided
  if (data.status !== undefined) {
    if (!PROJECT_STATUSES.includes(data.status)) {
      errors.push(`Invalid status. Allowed statuses: ${PROJECT_STATUSES.join(', ')}`);
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validates faculty mentor review input
 */
function validateProjectReviewInput(data = {}) {
  const errors = [];

  if (!data.reviewStatus) {
    errors.push('Review status is required.');
  } else if (!REVIEW_STATUSES.includes(data.reviewStatus)) {
    errors.push(`Invalid review status. Allowed: ${REVIEW_STATUSES.join(', ')}`);
  }

  if (data.mentorFeedback !== undefined && typeof data.mentorFeedback === 'string') {
    if (data.mentorFeedback.trim().length > 3000) {
      errors.push('Mentor feedback cannot exceed 3,000 characters.');
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

module.exports = {
  validateProjectInput,
  validateProjectReviewInput,
  isValidHttpUrl,
};
