const mongoose = require('mongoose');
const { PUBLICATION_STATUSES } = require('../config/gradeConfig');

function validateGenerateResultInput(data = {}) {
  const errors = [];

  if (data.studentId && !mongoose.Types.ObjectId.isValid(data.studentId)) {
    errors.push('Invalid Student ID format.');
  }

  if (!data.semesterId) {
    errors.push('Semester ID is required.');
  } else if (!mongoose.Types.ObjectId.isValid(data.semesterId)) {
    errors.push('Invalid Semester ID format.');
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

function validateResultCorrectionInput(data = {}) {
  const errors = [];

  if (!data.marksId) {
    errors.push('Marks ID is required for correction.');
  } else if (!mongoose.Types.ObjectId.isValid(data.marksId)) {
    errors.push('Invalid Marks ID format.');
  }

  if (!data.correctionReason || data.correctionReason.trim().length === 0) {
    errors.push('Correction reason is mandatory for administrative auditing.');
  }

  if (data.totalMarks !== undefined && Number(data.totalMarks) < 0) {
    errors.push('Corrected marks cannot be negative.');
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

module.exports = {
  validateGenerateResultInput,
  validateResultCorrectionInput,
};
