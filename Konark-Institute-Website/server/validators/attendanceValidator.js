const mongoose = require('mongoose');
const {
  ATTENDANCE_STATUS_VALUES,
  normalizeAttendanceDate,
} = require('../config/attendanceConfig');

/**
 * Validates a bulk attendance marking/saving payload submitted by faculty.
 * @param {Object} data - Payload containing assignmentId, attendanceDate, records
 * @returns {{ isValid: boolean, errors: string[], sanitized: Object }}
 */
function validateBulkAttendanceInput(data = {}) {
  const errors = [];

  // 1. Validate Teaching Assignment ID
  if (!data.assignmentId) {
    errors.push('Teaching Assignment ID (assignmentId) is required.');
  } else if (!mongoose.Types.ObjectId.isValid(data.assignmentId)) {
    errors.push('Invalid Teaching Assignment ID format.');
  }

  // 2. Validate Attendance Date
  if (!data.attendanceDate) {
    errors.push('Attendance Date is required.');
  } else {
    const parsedDate = new Date(data.attendanceDate);
    if (isNaN(parsedDate.getTime())) {
      errors.push('Invalid Attendance Date format. Please provide a valid date.');
    } else {
      const normalized = normalizeAttendanceDate(parsedDate);
      const todayNormalized = normalizeAttendanceDate(new Date());

      // Reject future dates strictly
      if (normalized.getTime() > todayNormalized.getTime()) {
        errors.push('Future attendance dates are not permitted.');
      }
    }
  }

  // 3. Validate Student Attendance Records Array
  if (!Array.isArray(data.records) || data.records.length === 0) {
    errors.push('Student attendance records must be a non-empty array.');
  } else {
    const studentIdSet = new Set();

    data.records.forEach((rec, idx) => {
      if (!rec || typeof rec !== 'object') {
        errors.push(`Record at index ${idx} is invalid.`);
        return;
      }

      if (!rec.studentId) {
        errors.push(`Record at index ${idx} is missing studentId.`);
      } else if (!mongoose.Types.ObjectId.isValid(rec.studentId)) {
        errors.push(`Record at index ${idx} has an invalid studentId format.`);
      } else {
        const sidStr = String(rec.studentId);
        if (studentIdSet.has(sidStr)) {
          errors.push(`Duplicate studentId '${sidStr}' detected in the submitted payload.`);
        }
        studentIdSet.add(sidStr);
      }

      if (!rec.status) {
        errors.push(`Record for student at index ${idx} is missing attendance status.`);
      } else if (!ATTENDANCE_STATUS_VALUES.includes(String(rec.status).toUpperCase())) {
        errors.push(
          `Record at index ${idx} has invalid status '${rec.status}'. Allowed: ${ATTENDANCE_STATUS_VALUES.join(', ')}.`
        );
      }

      if (rec.remarks && typeof rec.remarks === 'string' && rec.remarks.length > 500) {
        errors.push(`Remarks for student at index ${idx} cannot exceed 500 characters.`);
      }
    });
  }

  const sanitized = {
    assignmentId: data.assignmentId,
    attendanceDate: normalizeAttendanceDate(data.attendanceDate),
    records: Array.isArray(data.records)
      ? data.records.map((r) => ({
          studentId: r.studentId,
          status: String(r.status || 'PRESENT').toUpperCase(),
          remarks: typeof r.remarks === 'string' ? r.remarks.trim() : '',
        }))
      : [],
  };

  return {
    isValid: errors.length === 0,
    errors,
    sanitized,
  };
}

/**
 * Validates owner / admin correction payload for a specific attendance record.
 * @param {Object} data
 * @returns {{ isValid: boolean, errors: string[], sanitized: Object }}
 */
function validateAttendanceCorrectionInput(data = {}) {
  const errors = [];

  if (data.status && !ATTENDANCE_STATUS_VALUES.includes(String(data.status).toUpperCase())) {
    errors.push(`Invalid status '${data.status}'. Allowed: ${ATTENDANCE_STATUS_VALUES.join(', ')}.`);
  }

  if (data.correctionReason && typeof data.correctionReason !== 'string') {
    errors.push('Correction reason must be a string.');
  }

  if (data.remarks && typeof data.remarks === 'string' && data.remarks.length > 500) {
    errors.push('Remarks cannot exceed 500 characters.');
  }

  const sanitized = {
    status: data.status ? String(data.status).toUpperCase() : undefined,
    remarks: typeof data.remarks === 'string' ? data.remarks.trim() : undefined,
    correctionReason:
      typeof data.correctionReason === 'string'
        ? data.correctionReason.trim()
        : 'Administrative correction',
  };

  return {
    isValid: errors.length === 0,
    errors,
    sanitized,
  };
}

module.exports = {
  validateBulkAttendanceInput,
  validateAttendanceCorrectionInput,
};
