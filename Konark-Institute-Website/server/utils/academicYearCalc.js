/**
 * Konark Institute of Science and Technology (KIST)
 * Academic Year & Semester Calculation Utility - Phase 5
 */

/**
 * Calculates the Academic Year (1 to N) from the semester number.
 * For B.Tech (4 years, 8 semesters):
 * Semester 1, 2 -> Year 1
 * Semester 3, 4 -> Year 2
 * Semester 5, 6 -> Year 3
 * Semester 7, 8 -> Year 4
 *
 * @param {number|string} semesterNumber - The semester index (e.g. 1 to 8)
 * @param {object} [program] - Optional program definition with durationYears and totalSemesters
 * @returns {number} yearNumber - Integer between 1 and durationYears (default max 4)
 */
function calculateYearFromSemester(semesterNumber, program = null) {
  const sem = parseInt(semesterNumber, 10);
  if (isNaN(sem) || sem < 1) return 1;

  if (program && program.durationYears && program.totalSemesters) {
    const semsPerYear = Math.ceil(program.totalSemesters / program.durationYears);
    const calculatedYear = Math.ceil(sem / semsPerYear);
    return Math.min(Math.max(1, calculatedYear), program.durationYears);
  }

  // Standard B.Tech (4 years, 8 semesters)
  if (sem <= 2) return 1;
  if (sem <= 4) return 2;
  if (sem <= 6) return 3;
  if (sem <= 8) return 4;

  return Math.ceil(sem / 2);
}

/**
 * Returns the human-readable ordinal label for a year (e.g. "1st Year", "2nd Year")
 * @param {number} yearNumber
 * @returns {string}
 */
function getYearLabel(yearNumber) {
  switch (parseInt(yearNumber, 10)) {
    case 1: return '1st Year';
    case 2: return '2nd Year';
    case 3: return '3rd Year';
    case 4: return '4th Year';
    case 5: return '5th Year';
    case 6: return '6th Year';
    default: return `Year ${yearNumber}`;
  }
}

/**
 * Generates sequential semester descriptor list for a program
 * e.g., for B.Tech: [{ semesterNumber: 1, semesterName: "Semester 1", yearNumber: 1 }, ...]
 * @param {object} program
 * @returns {Array<{semesterNumber: number, semesterName: string, yearNumber: number}>}
 */
function generateProgramSemesterDefinitions(program) {
  const totalSemesters = program?.totalSemesters || 8;
  const durationYears = program?.durationYears || 4;
  const list = [];

  for (let s = 1; s <= totalSemesters; s++) {
    const yearNumber = calculateYearFromSemester(s, { durationYears, totalSemesters });
    list.push({
      semesterNumber: s,
      semesterName: `Semester ${s}`,
      yearNumber,
    });
  }

  return list;
}

module.exports = {
  calculateYearFromSemester,
  getYearLabel,
  generateProgramSemesterDefinitions,
};
