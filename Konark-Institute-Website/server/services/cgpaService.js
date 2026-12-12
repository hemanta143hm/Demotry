/**
 * Konark Institute of Science and Technology (KIST)
 * CGPA Service - Phase 11 Evaluation System
 *
 * CGPA = Σ(Credits × SGPA for each semester) / Σ(Credits across semesters)
 * Equivalent to Σ(Credit × GradePoint) / Σ(Credits) across all completed semesters.
 */

/**
 * Calculates Cumulative Grade Point Average (CGPA) across completed semesters
 * @param {Array<{ sgpa: number, totalCredits: number, earnedCredits: number }>} semesterRecords
 * @returns {{ cgpa: number, totalCredits: number, earnedCredits: number }}
 */
const calculateCGPA = (semesterRecords = []) => {
  if (!Array.isArray(semesterRecords) || semesterRecords.length === 0) {
    return {
      cgpa: 0.0,
      totalCredits: 0,
      earnedCredits: 0,
    };
  }

  let cumulativeWeightedPoints = 0;
  let cumulativeCredits = 0;
  let cumulativeEarnedCredits = 0;

  for (const sem of semesterRecords) {
    const credits = Number(sem.totalCredits) || 0;
    const sgpa = Number(sem.sgpa) || 0;
    const earned = Number(sem.earnedCredits) || 0;

    cumulativeCredits += credits;
    cumulativeEarnedCredits += earned;
    cumulativeWeightedPoints += credits * sgpa;
  }

  if (cumulativeCredits === 0) {
    return {
      cgpa: 0.0,
      totalCredits: 0,
      earnedCredits: 0,
    };
  }

  const cgpa = Number((cumulativeWeightedPoints / cumulativeCredits).toFixed(2));

  return {
    cgpa,
    totalCredits: cumulativeCredits,
    earnedCredits: cumulativeEarnedCredits,
  };
};

module.exports = {
  calculateCGPA,
};
