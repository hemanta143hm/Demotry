/**
 * Konark Institute of Science and Technology (KIST)
 * Examination & Timetable Configuration & Helper Rules - Phase 10
 */

// Standard examination types supported by KIST
const EXAM_TYPES = Object.freeze({
  MID_SEM: 'MID_SEM',
  END_SEM: 'END_SEM',
  INTERNAL_1: 'INTERNAL_1',
  INTERNAL_2: 'INTERNAL_2',
  PRACTICAL: 'PRACTICAL',
  SPECIAL_BACKLOG: 'SPECIAL_BACKLOG',
});

const EXAM_TYPE_VALUES = Object.values(EXAM_TYPES);

// Examination lifecycle statuses
const EXAM_STATUS = Object.freeze({
  DRAFT: 'DRAFT',
  PUBLISHED: 'PUBLISHED',
  ONGOING: 'ONGOING',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
});

const EXAM_STATUS_VALUES = Object.values(EXAM_STATUS);

// Individual schedule slot statuses
const SCHEDULE_STATUS = Object.freeze({
  DRAFT: 'DRAFT',
  PUBLISHED: 'PUBLISHED',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
});

const SCHEDULE_STATUS_VALUES = Object.values(SCHEDULE_STATUS);

// Default institutional time slots
const TIME_SLOTS = Object.freeze([
  { label: 'Morning Session', startTime: '10:00', endTime: '13:00', reportingTime: '09:30' },
  { label: 'Afternoon Session', startTime: '14:00', endTime: '17:00', reportingTime: '13:30' },
]);

/**
 * Parses "HH:mm" time string into total minutes from 00:00
 * @param {string} timeStr - e.g. "10:30"
 * @returns {number|null} Minutes from start of day, or null if invalid
 */
function parseTimeToMinutes(timeStr) {
  if (!timeStr || typeof timeStr !== 'string') return null;
  const match = timeStr.trim().match(/^([0-1][0-9]|2[0-3]):([0-5][0-9])$/);
  if (!match) return null;
  const hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  return hours * 60 + minutes;
}

/**
 * Converts total minutes from midnight into 24-hr "HH:mm" string
 * @param {number} minutes
 * @returns {string} e.g. "13:30"
 */
function minutesToTimeString(minutes) {
  if (typeof minutes !== 'number' || minutes < 0 || minutes > 1439) return '00:00';
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

/**
 * Determines if two time intervals [startA, endA] and [startB, endB] overlap.
 * Touching boundaries (e.g. 10:00-13:00 and 13:00-16:00) do NOT overlap.
 */
function hasTimeOverlap(startA, endA, startB, endB) {
  const aStart = parseTimeToMinutes(startA);
  const aEnd = parseTimeToMinutes(endA);
  const bStart = parseTimeToMinutes(startB);
  const bEnd = parseTimeToMinutes(endB);

  if (aStart === null || aEnd === null || bStart === null || bEnd === null) {
    return false;
  }

  // Interval overlap: max(start) < min(end)
  return Math.max(aStart, bStart) < Math.min(aEnd, bEnd);
}

/**
 * Validates that string matches strict HH:mm format
 */
function isValidTimeFormat(timeStr) {
  return parseTimeToMinutes(timeStr) !== null;
}

/**
 * Validates that start time is strictly before end time
 */
function isChronologicalTime(startTime, endTime) {
  const start = parseTimeToMinutes(startTime);
  const end = parseTimeToMinutes(endTime);
  if (start === null || end === null) return false;
  return start < end;
}

/**
 * Resolves human-readable weekday name (e.g. "Tuesday") from date string
 */
function getDayOfWeek(dateInput) {
  if (!dateInput) return '';
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
}

/**
 * Normalizes any Date string or Date object to midnight UTC
 */
function normalizeDateToUTC(dateInput) {
  if (!dateInput) return null;
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return null;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0));
}

module.exports = {
  EXAM_TYPES,
  EXAM_TYPE_VALUES,
  EXAM_STATUS,
  EXAM_STATUS_VALUES,
  SCHEDULE_STATUS,
  SCHEDULE_STATUS_VALUES,
  TIME_SLOTS,
  parseTimeToMinutes,
  minutesToTimeString,
  hasTimeOverlap,
  isValidTimeFormat,
  isChronologicalTime,
  getDayOfWeek,
  normalizeDateToUTC,
};
