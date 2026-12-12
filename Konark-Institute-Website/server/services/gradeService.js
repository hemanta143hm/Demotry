const {
  getGradeScale,
  getPassCriteria,
  RESULT_STATUSES,
} = require('../config/gradeConfig');

/**
 * Konark Institute of Science and Technology (KIST)
 * Grade Service - Phase 11 Evaluation System
 * Calculates grades, percentages, grade points, and pass/fail states
 * based on configurable institutional rules.
 */

/**
 * Validates individual mark components against business constraints
 */
const validateMarkComponents = ({
  internalMarks = 0,
  practicalMarks = 0,
  externalMarks = 0,
  maximumMarks = 100,
}) => {
  if (internalMarks < 0 || practicalMarks < 0 || externalMarks < 0) {
    return {
      isValid: false,
      message: 'Mark components cannot be negative.',
    };
  }

  if (maximumMarks <= 0) {
    return {
      isValid: false,
      message: 'Maximum marks must be greater than zero.',
    };
  }

  const computedTotal = Number(internalMarks) + Number(practicalMarks) + Number(externalMarks);
  if (computedTotal > maximumMarks) {
    return {
      isValid: false,
      message: `Total marks obtained (${computedTotal}) exceed the maximum allowable marks (${maximumMarks}).`,
    };
  }

  return { isValid: true, totalMarks: computedTotal };
};

/**
 * Calculates grade and performance indicators for a subject mark entry
 * @param {Object} params
 * @param {number} params.totalMarks
 * @param {number} params.maximumMarks
 * @param {number} [params.internalMarks]
 * @param {number} [params.practicalMarks]
 * @param {number} [params.externalMarks]
 * @returns {Object} { percentage, grade, gradePoint, resultStatus, isPass, description }
 */
const calculateGrade = ({
  totalMarks,
  maximumMarks = 100,
  internalMarks = 0,
  practicalMarks = 0,
  externalMarks = 0,
}) => {
  if (totalMarks === undefined || totalMarks === null || isNaN(totalMarks)) {
    throw new Error('Total marks is required for grade calculation.');
  }

  if (!maximumMarks || maximumMarks <= 0) {
    throw new Error('Maximum marks must be greater than zero.');
  }

  const numTotal = Number(totalMarks);
  const numMax = Number(maximumMarks);

  if (numTotal < 0) {
    throw new Error('Total marks cannot be negative.');
  }

  if (numTotal > numMax) {
    throw new Error(`Total marks (${numTotal}) cannot exceed maximum marks (${numMax}).`);
  }

  // Calculate percentage to 2 decimal places
  const percentage = Number(((numTotal / numMax) * 100).toFixed(2));

  const gradeScale = getGradeScale();
  const passCriteria = getPassCriteria();

  // Find matching grade band
  let matchedBand = gradeScale.find(
    (band) => percentage >= band.minPercentage && percentage <= band.maxPercentage
  );

  // Fallback for edge cases (e.g. slight floating point margin around 100 or 0)
  if (!matchedBand) {
    if (percentage >= 100) {
      matchedBand = gradeScale[0];
    } else {
      matchedBand = gradeScale[gradeScale.length - 1];
    }
  }

  const isPass = percentage >= passCriteria.minPassPercentage && matchedBand.isPass;
  const resultStatus = isPass ? RESULT_STATUSES.PASS : RESULT_STATUSES.FAIL;

  return {
    percentage,
    grade: matchedBand.grade,
    gradePoint: matchedBand.gradePoint,
    resultStatus,
    isPass,
    description: matchedBand.description,
  };
};

module.exports = {
  validateMarkComponents,
  calculateGrade,
};
