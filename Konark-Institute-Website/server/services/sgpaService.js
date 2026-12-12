/**
 * Konark Institute of Science and Technology (KIST)
 * SGPA Service - Phase 11 Evaluation System
 *
 * SGPA = Σ(Credit × Grade Point) / Σ(Credits)
 * Calculated dynamically using subject/curriculum credits from database models.
 */

/**
 * Calculates Semester Grade Point Average (SGPA) for a student's semester performance
 * @param {Array<{ credits: number, gradePoint: number, resultStatus?: string }>} subjectResults
 * @returns {{ sgpa: number, totalCredits: number, earnedCredits: number, totalCreditPoints: number }}
 */
const calculateSGPA = (subjectResults = []) => {
  if (!Array.isArray(subjectResults) || subjectResults.length === 0) {
    return {
      sgpa: 0.0,
      totalCredits: 0,
      earnedCredits: 0,
      totalCreditPoints: 0,
      resultStatus: 'FAIL',
    };
  }

  let totalCredits = 0;
  let earnedCredits = 0;
  let totalCreditPoints = 0;

  for (const item of subjectResults) {
    const credits = Number(item.credits) || 0;
    const gradePoint = Number(item.gradePoint) || 0;

    totalCredits += credits;
    totalCreditPoints += credits * gradePoint;

    // Credits are earned if the student passed the course (gradePoint > 0 or resultStatus === 'PASS')
    if (gradePoint > 0 && item.resultStatus !== 'FAIL') {
      earnedCredits += credits;
    }
  }

  if (totalCredits === 0) {
    return {
      sgpa: 0.0,
      totalCredits: 0,
      earnedCredits: 0,
      totalCreditPoints: 0,
      resultStatus: 'FAIL',
    };
  }

  // Round consistently to 2 decimal places
  const sgpa = Number((totalCreditPoints / totalCredits).toFixed(2));
  const resultStatus = earnedCredits === totalCredits && totalCredits > 0 ? 'PASS' : 'FAIL';

  return {
    sgpa,
    totalCredits,
    earnedCredits,
    totalCreditPoints,
    resultStatus,
  };
};

module.exports = {
  calculateSGPA,
};
