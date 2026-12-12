const mongoose = require('mongoose');

const VALID_EXAM_TYPES = [
  'MID_SEMESTER',
  'INTERNAL',
  'PRACTICAL',
  'SEMESTER_END',
  'BACKLOG',
  'SPECIAL',
  'OTHER',
];

const VALID_STATUSES = ['DRAFT', 'PUBLISHED', 'ONGOING', 'COMPLETED', 'CANCELLED'];

/**
 * Validates examination creation payload
 */
const validateCreateExamination = (data) => {
  const errors = [];

  if (!data.name || typeof data.name !== 'string' || data.name.trim().length === 0) {
    errors.push('Examination name is required');
  } else if (data.name.trim().length > 150) {
    errors.push('Examination name cannot exceed 150 characters');
  }

  if (!data.examType || !VALID_EXAM_TYPES.includes(data.examType)) {
    errors.push(`Invalid exam type. Must be one of: ${VALID_EXAM_TYPES.join(', ')}`);
  }

  if (!data.programId || !mongoose.Types.ObjectId.isValid(data.programId)) {
    errors.push('Valid Program ID is required');
  }

  if (!data.branchId || !mongoose.Types.ObjectId.isValid(data.branchId)) {
    errors.push('Valid Branch ID is required');
  }

  if (!data.academicYearId || !mongoose.Types.ObjectId.isValid(data.academicYearId)) {
    errors.push('Valid Academic Year ID is required');
  }

  if (!data.semesterId || !mongoose.Types.ObjectId.isValid(data.semesterId)) {
    errors.push('Valid Semester ID is required');
  }

  if (!data.startDate) {
    errors.push('Start date is required');
  }

  if (!data.endDate) {
    errors.push('End date is required');
  }

  if (data.startDate && data.endDate) {
    const start = new Date(data.startDate);
    const end = new Date(data.endDate);

    if (isNaN(start.getTime())) {
      errors.push('Invalid start date format');
    }
    if (isNaN(end.getTime())) {
      errors.push('Invalid end date format');
    }

    if (!isNaN(start.getTime()) && !isNaN(end.getTime())) {
      if (start > end) {
        errors.push('Start date must not be after end date');
      }
    }
  }

  if (data.status && !VALID_STATUSES.includes(data.status)) {
    errors.push(`Invalid status. Must be one of: ${VALID_STATUSES.join(', ')}`);
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
};

/**
 * Validates examination status transitions
 */
const validateStatusTransition = (currentStatus, newStatus) => {
  if (!VALID_STATUSES.includes(newStatus)) {
    return {
      isValid: false,
      message: `Invalid target status. Must be one of: ${VALID_STATUSES.join(', ')}`,
    };
  }

  if (currentStatus === newStatus) {
    return { isValid: true };
  }

  const allowedTransitions = {
    DRAFT: ['PUBLISHED', 'CANCELLED'],
    PUBLISHED: ['ONGOING', 'COMPLETED', 'CANCELLED', 'DRAFT'],
    ONGOING: ['COMPLETED', 'CANCELLED'],
    CANCELLED: ['DRAFT'],
    COMPLETED: [],
  };

  const allowed = allowedTransitions[currentStatus] || [];
  if (!allowed.includes(newStatus)) {
    return {
      isValid: false,
      message: `Cannot transition examination status from ${currentStatus} to ${newStatus}`,
    };
  }

  return { isValid: true };
};

module.exports = {
  VALID_EXAM_TYPES,
  VALID_STATUSES,
  validateCreateExamination,
  validateStatusTransition,
};
