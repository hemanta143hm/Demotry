/**
 * Konark Institute of Science and Technology (KIST)
 * Assignment Validator - Phase 12
 */

const path = require('path');
const { ASSIGNMENT_TYPES, ASSIGNMENT_STATUSES } = require('../models/Assignment');

const validateAssignmentInput = (data = {}) => {
  const errors = [];

  // Title
  if (!data.title || typeof data.title !== 'string' || !data.title.trim()) {
    errors.push('Assignment title is required.');
  } else if (data.title.trim().length > 200) {
    errors.push('Assignment title cannot exceed 200 characters.');
  }

  // Assignment Type
  if (data.assignmentType && !ASSIGNMENT_TYPES.includes(data.assignmentType)) {
    errors.push(`Invalid assignment type. Must be one of: ${ASSIGNMENT_TYPES.join(', ')}`);
  }

  // Status
  if (data.status && !ASSIGNMENT_STATUSES.includes(data.status)) {
    errors.push(`Invalid status. Must be one of: ${ASSIGNMENT_STATUSES.join(', ')}`);
  }

  // Start Date and Due Date
  if (!data.startDate) {
    errors.push('Start date is required.');
  }
  if (!data.dueDate) {
    errors.push('Due date is required.');
  }

  if (data.startDate && data.dueDate) {
    const start = new Date(data.startDate);
    const due = new Date(data.dueDate);

    if (isNaN(start.getTime())) {
      errors.push('Start date is not a valid date.');
    }
    if (isNaN(due.getTime())) {
      errors.push('Due date is not a valid date.');
    }

    if (!isNaN(start.getTime()) && !isNaN(due.getTime()) && start >= due) {
      errors.push('Start date must be strictly before due date.');
    }
  }

  // Maximum Marks
  if (data.maximumMarks !== undefined && data.maximumMarks !== null) {
    const marks = Number(data.maximumMarks);
    if (isNaN(marks) || marks < 0) {
      errors.push('Maximum marks must be a non-negative number (>= 0).');
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
};

/**
 * Validates assignment submission data from student.
 */
const validateSubmissionInput = (data = {}) => {
  const errors = [];

  if (!data.assignmentId) {
    errors.push('Assignment ID is required.');
  }

  // Must have at least one of fileName (file upload), textResponse, or externalLink
  const hasFile = !!(data.fileName && data.fileName.trim());
  const hasText = !!(data.textResponse && data.textResponse.trim());
  const hasLink = !!(data.externalLink && data.externalLink.trim());

  if (!hasFile && !hasText && !hasLink) {
    errors.push('At least one of attached file, text response, or external link is required.');
  }

  // File validation if provided
  if (hasFile) {
    const ext = path.extname(data.fileName.trim()).toLowerCase();
    const disallowed = ['.exe', '.bat', '.cmd', '.sh', '.bash', '.js', '.vbs', '.msi', '.php', '.py'];
    if (disallowed.includes(ext)) {
      errors.push(`File extension ${ext} is not allowed.`);
    }

    if (data.fileSize !== undefined && data.fileSize !== null) {
      const sizeNum = Number(data.fileSize);
      const maxLimit = 25 * 1024 * 1024;
      if (sizeNum > maxLimit) {
        errors.push('File size exceeds maximum permitted limit of 25MB.');
      }
    }
  }

  // External link format check
  if (hasLink) {
    const link = data.externalLink.trim();
    if (!/^https?:\/\/.+/i.test(link)) {
      errors.push('External link must be a valid URL starting with http:// or https://');
    }
  }

  // Text response length check
  if (hasText && data.textResponse.trim().length > 10000) {
    errors.push('Text response cannot exceed 10,000 characters.');
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
};

/**
 * Validates faculty evaluation input.
 */
const validateEvaluationInput = (data = {}, maximumMarks = 100) => {
  const errors = [];

  if (data.marks === undefined || data.marks === null || data.marks === '') {
    errors.push('Marks are required for evaluation.');
  } else {
    const marks = Number(data.marks);
    if (isNaN(marks)) {
      errors.push('Marks must be a valid number.');
    } else if (marks < 0) {
      errors.push('Marks cannot be negative.');
    } else if (marks > maximumMarks) {
      errors.push(`Marks (${marks}) cannot exceed maximum marks allowed (${maximumMarks}).`);
    }
  }

  if (data.feedback && typeof data.feedback === 'string' && data.feedback.trim().length > 2000) {
    errors.push('Feedback cannot exceed 2,000 characters.');
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
};

module.exports = {
  validateAssignmentInput,
  validateSubmissionInput,
  validateEvaluationInput,
};
