const mongoose = require('mongoose');
const { MARK_STATUSES } = require('../config/gradeConfig');

/**
 * Validates a single student marks entry
 */
function validateSingleMarkInput(data = {}) {
  const errors = [];

  if (!data.studentId) {
    errors.push('Student ID is required.');
  } else if (!mongoose.Types.ObjectId.isValid(data.studentId)) {
    errors.push('Invalid Student ID format.');
  }

  if (!data.examinationId) {
    errors.push('Examination ID is required.');
  } else if (!mongoose.Types.ObjectId.isValid(data.examinationId)) {
    errors.push('Invalid Examination ID format.');
  }

  if (!data.subjectId) {
    errors.push('Subject ID is required.');
  } else if (!mongoose.Types.ObjectId.isValid(data.subjectId)) {
    errors.push('Invalid Subject ID format.');
  }

  const maximumMarks = Number(data.maximumMarks !== undefined ? data.maximumMarks : 100);
  if (isNaN(maximumMarks) || maximumMarks <= 0) {
    errors.push('Maximum marks must be a positive number greater than zero.');
  }

  const internalMarks = Number(data.internalMarks || 0);
  const practicalMarks = Number(data.practicalMarks || 0);
  const externalMarks = Number(data.externalMarks || 0);

  if (internalMarks < 0) errors.push('Internal marks cannot be negative.');
  if (internalMarks > 30) errors.push('Internal marks cannot exceed 30.');
  if (practicalMarks < 0) errors.push('Practical marks cannot be negative.');
  if (practicalMarks > 20) errors.push('Practical marks cannot exceed 20.');
  if (externalMarks < 0) errors.push('External marks cannot be negative.');
  if (externalMarks > 50) errors.push('External marks cannot exceed 50.');

  const totalMarks = data.totalMarks !== undefined
    ? Number(data.totalMarks)
    : internalMarks + practicalMarks + externalMarks;

  if (isNaN(totalMarks) || totalMarks < 0) {
    errors.push('Total marks cannot be negative.');
  }

  if (totalMarks > maximumMarks) {
    errors.push(`Total marks (${totalMarks}) cannot exceed maximum marks (${maximumMarks}).`);
  }

  return {
    isValid: errors.length === 0,
    errors,
    sanitized: {
      studentId: data.studentId,
      examinationId: data.examinationId,
      subjectId: data.subjectId,
      internalMarks,
      practicalMarks,
      externalMarks,
      totalMarks,
      maximumMarks,
      remarks: (data.remarks || '').trim(),
      status: data.status || MARK_STATUSES.DRAFT,
    },
  };
}

/**
 * Validates a bulk marks submission payload (from faculty or owner)
 */
function validateBulkMarksInput(data = {}) {
  const errors = [];

  if (!data.examinationId) {
    errors.push('Examination ID is required.');
  } else if (!mongoose.Types.ObjectId.isValid(data.examinationId)) {
    errors.push('Invalid Examination ID format.');
  }

  if (!data.subjectId) {
    errors.push('Subject ID is required.');
  } else if (!mongoose.Types.ObjectId.isValid(data.subjectId)) {
    errors.push('Invalid Subject ID format.');
  }

  if (!Array.isArray(data.records) || data.records.length === 0) {
    errors.push('Marks records must be a non-empty array.');
  } else {
    const studentIdSet = new Set();

    data.records.forEach((rec, idx) => {
      if (!rec.studentId) {
        errors.push(`Record #${idx + 1}: Student ID is required.`);
        return;
      }
      if (!mongoose.Types.ObjectId.isValid(rec.studentId)) {
        errors.push(`Record #${idx + 1}: Invalid Student ID format.`);
        return;
      }

      if (studentIdSet.has(rec.studentId.toString())) {
        errors.push(`Record #${idx + 1}: Duplicate student ID (${rec.studentId}) in same submission.`);
      }
      studentIdSet.add(rec.studentId.toString());

      const maxMarks = Number(rec.maximumMarks !== undefined ? rec.maximumMarks : (data.maximumMarks || 100));
      const internal = Number(rec.internalMarks || 0);
      const practical = Number(rec.practicalMarks || 0);
      const external = Number(rec.externalMarks || 0);

      if (internal < 0 || practical < 0 || external < 0) {
        errors.push(`Record #${idx + 1}: Marks cannot be negative.`);
      }

      const total = rec.totalMarks !== undefined ? Number(rec.totalMarks) : (internal + practical + external);
      if (total < 0) {
        errors.push(`Record #${idx + 1}: Total marks cannot be negative.`);
      }
      if (total > maxMarks) {
        errors.push(`Record #${idx + 1}: Total marks (${total}) cannot exceed maximum marks (${maxMarks}).`);
      }
    });
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

module.exports = {
  validateSingleMarkInput,
  validateBulkMarksInput,
};
