const mongoose = require('mongoose');

const VALID_EXAM_MODES = ['OFFLINE', 'ONLINE', 'HYBRID'];
const VALID_SCHEDULE_STATUSES = ['DRAFT', 'PUBLISHED', 'COMPLETED', 'CANCELLED'];

/**
 * Parses time string (e.g. "09:00", "9:00 AM", "14:30", "02:30 PM") into minutes since midnight
 * @param {string} timeStr
 * @returns {number|null}
 */
const parseTimeToMinutes = (timeStr) => {
  if (!timeStr || typeof timeStr !== 'string') return null;

  const trimmed = timeStr.trim().toUpperCase();
  // Check 12-hour format with AM/PM
  const ampmMatch = trimmed.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/);
  if (ampmMatch) {
    let hours = parseInt(ampmMatch[1], 10);
    const minutes = parseInt(ampmMatch[2], 10);
    const modifier = ampmMatch[3];

    if (hours < 1 || hours > 12 || minutes < 0 || minutes > 59) return null;
    if (modifier === 'PM' && hours !== 12) hours += 12;
    if (modifier === 'AM' && hours === 12) hours = 0;
    return hours * 60 + minutes;
  }

  // Check 24-hour format (HH:mm or H:mm)
  const standardMatch = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (standardMatch) {
    const hours = parseInt(standardMatch[1], 10);
    const minutes = parseInt(standardMatch[2], 10);
    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
    return hours * 60 + minutes;
  }

  return null;
};

/**
 * Validates exam schedule creation and update payloads
 */
const validateExamSchedulePayload = (data) => {
  const errors = [];

  if (!data.examinationId || !mongoose.Types.ObjectId.isValid(data.examinationId)) {
    errors.push('Valid Examination reference is required');
  }

  if (!data.programId || !mongoose.Types.ObjectId.isValid(data.programId)) {
    errors.push('Valid Program reference is required');
  }

  if (!data.branchId || !mongoose.Types.ObjectId.isValid(data.branchId)) {
    errors.push('Valid Branch reference is required');
  }

  if (!data.academicYearId || !mongoose.Types.ObjectId.isValid(data.academicYearId)) {
    errors.push('Valid Academic Year reference is required');
  }

  if (!data.semesterId || !mongoose.Types.ObjectId.isValid(data.semesterId)) {
    errors.push('Valid Semester reference is required');
  }

  if (!data.subjectId || !mongoose.Types.ObjectId.isValid(data.subjectId)) {
    errors.push('Valid Subject reference is required');
  }

  if (!data.roomId || !mongoose.Types.ObjectId.isValid(data.roomId)) {
    errors.push('Valid Exam Room reference is required');
  }

  if (!data.examDate) {
    errors.push('Exam date is required');
  } else {
    const dateObj = new Date(data.examDate);
    if (isNaN(dateObj.getTime())) {
      errors.push('Invalid exam date format');
    }
  }

  // Time Validation
  if (!data.startTime) {
    errors.push('Start time is required');
  }
  if (!data.endTime) {
    errors.push('End time is required');
  }

  const startMinutes = parseTimeToMinutes(data.startTime);
  const endMinutes = parseTimeToMinutes(data.endTime);

  if (startMinutes === null) {
    errors.push('Start time format is invalid (use HH:mm or HH:mm AM/PM)');
  }
  if (endMinutes === null) {
    errors.push('End time format is invalid (use HH:mm or HH:mm AM/PM)');
  }

  if (startMinutes !== null && endMinutes !== null) {
    if (startMinutes >= endMinutes) {
      errors.push('Start time must be before end time and cannot have zero duration');
    }
  }

  // Reporting time validation if provided
  if (data.reportingTime) {
    const reportMinutes = parseTimeToMinutes(data.reportingTime);
    if (reportMinutes === null) {
      errors.push('Reporting time format is invalid');
    } else if (startMinutes !== null && reportMinutes >= startMinutes) {
      errors.push('Reporting time must be before exam start time');
    }
  }

  if (data.examMode && !VALID_EXAM_MODES.includes(data.examMode)) {
    errors.push(`Invalid exam mode. Must be one of: ${VALID_EXAM_MODES.join(', ')}`);
  }

  if (data.status && !VALID_SCHEDULE_STATUSES.includes(data.status)) {
    errors.push(`Invalid schedule status. Must be one of: ${VALID_SCHEDULE_STATUSES.join(', ')}`);
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
};

module.exports = {
  VALID_EXAM_MODES,
  VALID_SCHEDULE_STATUSES,
  parseTimeToMinutes,
  validateExamSchedulePayload,
};
