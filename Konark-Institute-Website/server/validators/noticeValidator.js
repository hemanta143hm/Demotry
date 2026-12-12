const mongoose = require('mongoose');
const {
  NOTICE_TYPES,
  TARGET_TYPES,
  PRIORITIES,
  NOTICE_STATUSES,
} = require('../models/Notice');

/**
 * Validates notice creation and update inputs.
 */
function validateNoticeInput(data = {}, isUpdate = false) {
  const errors = [];

  // Title validation
  if (!isUpdate || data.title !== undefined) {
    if (!data.title || typeof data.title !== 'string' || !data.title.trim()) {
      errors.push('Notice title is required.');
    } else if (data.title.trim().length < 3) {
      errors.push('Notice title must be at least 3 characters.');
    } else if (data.title.trim().length > 200) {
      errors.push('Notice title cannot exceed 200 characters.');
    }
  }

  // Content validation
  if (!isUpdate || data.content !== undefined) {
    if (!data.content || typeof data.content !== 'string' || !data.content.trim()) {
      errors.push('Notice content is required.');
    } else if (data.content.trim().length < 5) {
      errors.push('Notice content must be at least 5 characters.');
    }
  }

  // Summary validation (optional)
  if (data.summary !== undefined && data.summary !== null) {
    if (typeof data.summary === 'string' && data.summary.trim().length > 500) {
      errors.push('Notice summary cannot exceed 500 characters.');
    }
  }

  // Notice Type validation
  if (!isUpdate || data.noticeType !== undefined) {
    if (!data.noticeType || !NOTICE_TYPES.includes(data.noticeType)) {
      errors.push(`Invalid notice type. Allowed values: ${NOTICE_TYPES.join(', ')}`);
    }
  }

  // Priority validation
  if (!isUpdate || data.priority !== undefined) {
    if (!data.priority || !PRIORITIES.includes(data.priority)) {
      errors.push(`Invalid priority. Allowed values: ${PRIORITIES.join(', ')}`);
    }
  }

  // Target Type validation
  if (!isUpdate || data.targetType !== undefined) {
    if (!data.targetType || !TARGET_TYPES.includes(data.targetType)) {
      errors.push(`Invalid target audience type. Allowed values: ${TARGET_TYPES.join(', ')}`);
    }
  }

  const targetType = data.targetType;

  // Validate audience-specific fields
  if (targetType === 'PROGRAM') {
    if (!data.targetProgramId || !mongoose.Types.ObjectId.isValid(data.targetProgramId)) {
      errors.push('A valid Program selection is required when target audience is PROGRAM.');
    }
  } else if (targetType === 'BRANCH') {
    if (!data.targetBranchId || !mongoose.Types.ObjectId.isValid(data.targetBranchId)) {
      errors.push('A valid Branch selection is required when target audience is BRANCH.');
    }
  } else if (targetType === 'ACADEMIC_YEAR') {
    if (!data.targetAcademicYearId || !mongoose.Types.ObjectId.isValid(data.targetAcademicYearId)) {
      errors.push('A valid Academic Year selection is required when target audience is ACADEMIC_YEAR.');
    }
  } else if (targetType === 'SEMESTER') {
    if (!data.targetSemesterId || !mongoose.Types.ObjectId.isValid(data.targetSemesterId)) {
      errors.push('A valid Semester selection is required when target audience is SEMESTER.');
    }
  } else if (targetType === 'SECTION') {
    if (!data.targetSection || typeof data.targetSection !== 'string' || !data.targetSection.trim()) {
      errors.push('A valid Section name is required when target audience is SECTION.');
    }
  } else if (targetType === 'STUDENT_SPECIFIC') {
    if (!data.targetStudentId || !mongoose.Types.ObjectId.isValid(data.targetStudentId)) {
      errors.push('A valid Student selection is required when target audience is STUDENT_SPECIFIC.');
    }
  } else if (targetType === 'FACULTY_SPECIFIC') {
    if (!data.targetFacultyId || !mongoose.Types.ObjectId.isValid(data.targetFacultyId)) {
      errors.push('A valid Faculty selection is required when target audience is FACULTY_SPECIFIC.');
    }
  }

  // Date validations
  let publishDate = null;
  let expiryDate = null;

  if (data.publishAt) {
    publishDate = new Date(data.publishAt);
    if (isNaN(publishDate.getTime())) {
      errors.push('Publish date must be a valid date.');
    }
  }

  if (data.expiryAt) {
    expiryDate = new Date(data.expiryAt);
    if (isNaN(expiryDate.getTime())) {
      errors.push('Expiry date must be a valid date.');
    }
  }

  if (publishDate && expiryDate && !isNaN(publishDate.getTime()) && !isNaN(expiryDate.getTime())) {
    if (publishDate.getTime() > expiryDate.getTime()) {
      errors.push('Publish date cannot be after expiry date.');
    }
  }

  // Status validation (if provided)
  if (data.status !== undefined) {
    if (!NOTICE_STATUSES.includes(data.status)) {
      errors.push(`Invalid notice status. Allowed values: ${NOTICE_STATUSES.join(', ')}`);
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validates notice status update.
 */
function validateNoticeStatusUpdate(status) {
  const errors = [];
  if (!status || !NOTICE_STATUSES.includes(status)) {
    errors.push(`Invalid status. Allowed values: ${NOTICE_STATUSES.join(', ')}`);
  }
  return {
    isValid: errors.length === 0,
    errors,
  };
}

module.exports = {
  validateNoticeInput,
  validateNoticeStatusUpdate,
  NOTICE_TYPES,
  NOTICE_PRIORITIES: PRIORITIES,
  TARGET_AUDIENCES: TARGET_TYPES,
  NOTICE_STATUSES,
};
