/**
 * Konark Institute of Science and Technology (KIST)
 * Unified Examination & Schedule Input Validators - Phase 10
 */

const mongoose = require('mongoose');
const { validateCreateExamination, validateUpdateExamination } = require('./examinationValidator');
const { validateExamSchedulePayload } = require('./examScheduleValidator');
const { parseTimeToMinutes, isValidTimeFormat, isChronologicalTime } = require('../config/examConfig');

/**
 * Validates examination payload
 */
function validateExaminationInput(data) {
  const errors = [];
  if (!data.name || typeof data.name !== 'string' || data.name.trim().length === 0) {
    errors.push('name is required');
  }
  if (!data.examType) {
    errors.push('examType is required');
  }
  if (!data.academicYear && !data.academicYearId) {
    errors.push('academicYear is required');
  }
  if (!data.program && !data.programId) {
    errors.push('program is required');
  }
  if (!data.startDate) {
    errors.push('startDate is required');
  }
  if (!data.endDate) {
    errors.push('endDate is required');
  }
  if (data.startDate && data.endDate) {
    const s = new Date(data.startDate);
    const e = new Date(data.endDate);
    if (isNaN(s.getTime()) || isNaN(e.getTime())) {
      errors.push('Invalid date format');
    } else if (s > e) {
      errors.push('startDate must be before or equal to endDate');
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validates exam room creation payload
 */
function validateExamRoomInput(data) {
  const errors = [];
  if (!data.roomNumber && !data.roomName) {
    errors.push('roomNumber is required');
  }
  if (!data.capacity || typeof data.capacity !== 'number' || data.capacity <= 0) {
    errors.push('capacity must be a positive integer');
  }
  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validates exam schedule payload
 */
function validateExamScheduleInput(data) {
  const errors = [];
  if (!data.examination && !data.examinationId) errors.push('examination is required');
  if (!data.subject && !data.subjectId) errors.push('subject is required');
  if (!data.room && !data.roomId) errors.push('room is required');
  if (!data.examDate) errors.push('examDate is required');

  if (!data.startTime) {
    errors.push('startTime is required');
  } else if (!isValidTimeFormat(data.startTime)) {
    errors.push('startTime format is invalid');
  }

  if (!data.endTime) {
    errors.push('endTime is required');
  } else if (!isValidTimeFormat(data.endTime)) {
    errors.push('endTime format is invalid');
  }

  if (data.startTime && data.endTime && isValidTimeFormat(data.startTime) && isValidTimeFormat(data.endTime)) {
    if (!isChronologicalTime(data.startTime, data.endTime)) {
      errors.push('startTime must be strictly before endTime');
    }
  }

  if (data.reportingTime && isValidTimeFormat(data.reportingTime) && data.startTime && isValidTimeFormat(data.startTime)) {
    const rMin = parseTimeToMinutes(data.reportingTime);
    const sMin = parseTimeToMinutes(data.startTime);
    if (rMin > sMin) {
      errors.push('reportingTime must be before or equal to startTime');
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

module.exports = {
  validateExaminationInput,
  validateExamRoomInput,
  validateExamScheduleInput,
  validateCreateExamination,
  validateUpdateExamination,
  validateExamSchedulePayload,
};
