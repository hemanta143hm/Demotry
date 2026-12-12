/**
 * Konark Institute of Science and Technology (KIST)
 * Attendance Configuration & Policy Rules - Phase 9
 * BPUT Affiliated Engineering College
 */

// Configurable attendance warning threshold in percentage
const ATTENDANCE_THRESHOLD = 75;

// Valid attendance statuses
const ATTENDANCE_STATUS = Object.freeze({
  PRESENT: 'PRESENT',
  ABSENT: 'ABSENT',
  LATE: 'LATE',
  EXCUSED: 'EXCUSED',
});

const ATTENDANCE_STATUS_VALUES = Object.values(ATTENDANCE_STATUS);

// Session lock statuses
const SESSION_STATUS = Object.freeze({
  OPEN: 'OPEN',
  LOCKED: 'LOCKED',
});

const SESSION_STATUS_VALUES = Object.values(SESSION_STATUS);

/**
 * Normalizes any Date string or Date object to midnight UTC (YYYY-MM-DD 00:00:00.000Z)
 * to ensure strict date-only comparisons and compound uniqueness without time-drift.
 * @param {Date|string} dateInput
 * @returns {Date} Normalized Date object
 */
function normalizeAttendanceDate(dateInput) {
  if (!dateInput) return null;
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return null;
  
  // Format to YYYY-MM-DD string first to avoid timezone boundary shifts
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return new Date(`${year}-${month}-${day}T00:00:00.000Z`);
}

/**
 * Calculate attendance percentage using standard institutional formula:
 * Attendance % = (Present + Late) / Total Applicable Classes * 100
 *
 * Status breakdown:
 * - PRESENT: Attended class
 * - LATE: Counted as attended by default policy
 * - ABSENT: Missed class
 * - EXCUSED: Official medical/event leave; excluded from total applicable denominator
 *
 * @param {number} presentCount
 * @param {number} lateCount
 * @param {number} absentCount
 * @param {number} excusedCount
 * @param {boolean} [includeExcusedInDenominator=false]
 * @returns {number} Percentage formatted to 2 decimal places (0.00 to 100.00)
 */
function calculateAttendancePercentage(
  presentCount = 0,
  lateCount = 0,
  absentCount = 0,
  excusedCount = 0,
  includeExcusedInDenominator = false
) {
  const attended = Number(presentCount || 0) + Number(lateCount || 0);
  const totalClasses =
    Number(presentCount || 0) +
    Number(lateCount || 0) +
    Number(absentCount || 0) +
    (includeExcusedInDenominator ? Number(excusedCount || 0) : 0);

  if (totalClasses <= 0) {
    return 0;
  }

  const rawPercentage = (attended / totalClasses) * 100;
  return Number(Math.min(100, Math.max(0, rawPercentage)).toFixed(2));
}

module.exports = {
  ATTENDANCE_THRESHOLD,
  ATTENDANCE_STATUS,
  ATTENDANCE_STATUS_VALUES,
  SESSION_STATUS,
  SESSION_STATUS_VALUES,
  normalizeAttendanceDate,
  calculateAttendancePercentage,
};
