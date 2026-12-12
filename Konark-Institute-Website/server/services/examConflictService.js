const Examination = require('../models/Examination');
const ExamSchedule = require('../models/ExamSchedule');
const ExamRoom = require('../models/ExamRoom');
const Program = require('../models/Program');
const Branch = require('../models/Branch');
const AcademicYear = require('../models/AcademicYear');
const Semester = require('../models/Semester');
const Subject = require('../models/Subject');
const Curriculum = require('../models/Curriculum');
const { parseTimeToMinutes } = require('../validators/examScheduleValidator');

/**
 * Normalizes Date to midnight UTC for uniform date comparisons
 */
const normalizeDateToUTC = (dateInput) => {
  const d = new Date(dateInput);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0));
};

/**
 * Checks if two time intervals [s1, e1] and [s2, e2] overlap
 * Returns true if overlap exists.
 */
const checkTimeOverlap = (startA, endA, startB, endB) => {
  const aStart = parseTimeToMinutes(startA);
  const aEnd = parseTimeToMinutes(endA);
  const bStart = parseTimeToMinutes(startB);
  const bEnd = parseTimeToMinutes(endB);

  if (aStart === null || aEnd === null || bStart === null || bEnd === null) {
    return false;
  }

  return Math.max(aStart, bStart) < Math.min(aEnd, bEnd);
};

/**
 * Validates academic hierarchy for an examination or schedule
 */
const validateAcademicHierarchy = (arg1, arg2) => {
  // Case 1: Called with (exam, subject) in-memory objects (e.g. Test 21-23)
  if (arg2 !== undefined || (arg1 && (arg1.program || arg1.semester) && !arg1.programId)) {
    const exam = arg1 || {};
    const subject = arg2 || {};

    const examProg = (exam.program?._id || exam.program)?.toString();
    const subjProg = (subject.program?._id || subject.program)?.toString();

    if (examProg && subjProg && examProg !== subjProg) {
      return {
        valid: false,
        isValid: false,
        error: 'Program mismatch: Subject does not belong to the examination program.',
        message: 'Program mismatch: Subject does not belong to the examination program.',
      };
    }

    const examSem = exam.semesterNumber !== undefined ? exam.semesterNumber : exam.semester;
    const subjSem = subject.semesterNumber !== undefined ? subject.semesterNumber : subject.semester;

    if (examSem !== undefined && subjSem !== undefined && String(examSem) !== String(subjSem)) {
      return {
        valid: false,
        isValid: false,
        error: `Semester mismatch: Subject is for semester ${subjSem} while examination is for semester ${examSem}.`,
        message: `Semester mismatch: Subject is for semester ${subjSem} while examination is for semester ${examSem}.`,
      };
    }

    return {
      valid: true,
      isValid: true,
      error: null,
      message: null,
    };
  }

  // Case 2: Database validation with Object IDs
  return (async () => {
    const {
      programId,
      branchId,
      academicYearId,
      semesterId,
      subjectId = null,
    } = arg1 || {};

    // 1. Program Check
    const program = await Program.findById(programId);
    if (!program) {
      return { isValid: false, message: 'Selected Program does not exist.' };
    }

    // 2. Branch Check
    const branch = await Branch.findById(branchId);
    if (!branch) {
      return { isValid: false, message: 'Selected Branch does not exist.' };
    }
    if (branch.programId.toString() !== programId.toString()) {
      return {
        isValid: false,
        message: `Branch '${branch.name}' does not belong to Program '${program.name}'.`,
      };
    }

    // 3. Academic Year Check
    const academicYear = await AcademicYear.findById(academicYearId);
    if (!academicYear) {
      return { isValid: false, message: 'Selected Academic Year does not exist.' };
    }

    // 4. Semester Check
    const semester = await Semester.findById(semesterId);
    if (!semester) {
      return { isValid: false, message: 'Selected Semester does not exist.' };
    }
    if (semester.programId && semester.programId.toString() !== programId.toString()) {
      return {
        isValid: false,
        message: `Semester '${semester.semesterName}' does not belong to Program '${program.name}'.`,
      };
    }

    // 5. Subject Check (if provided)
    let subject = null;
    if (subjectId) {
      subject = await Subject.findById(subjectId);
      if (!subject) {
        return { isValid: false, message: 'Selected Subject does not exist.' };
      }

      // Verify Curriculum / Subject branch & semester alignment
      const curriculum = await Curriculum.findOne({
        programId,
        branchId,
        academicYearId,
        semesterId,
        status: 'ACTIVE',
      });

      if (curriculum && curriculum.subjects && curriculum.subjects.length > 0) {
        const subjectMatched = curriculum.subjects.some(
          (sId) => sId.toString() === subjectId.toString()
        );
        if (!subjectMatched) {
          return {
            isValid: false,
            message: `Subject '${subject.name}' (${subject.code}) is not part of the active curriculum for ${branch.name} Semester ${semester.semesterNumber}.`,
          };
        }
      } else {
        // Fallback check on Subject direct relations if curriculum document not yet configured
        if (subject.branchId && subject.branchId.toString() !== branchId.toString()) {
          return {
            isValid: false,
            message: `Subject '${subject.name}' does not belong to Branch '${branch.name}'.`,
          };
        }
        if (subject.semesterId && subject.semesterId.toString() !== semesterId.toString()) {
          return {
            isValid: false,
            message: `Subject '${subject.name}' is assigned to Semester ${subject.semesterNumber || ''}, not Semester ${semester.semesterNumber}.`,
          };
        }
      }
    }

    return {
      isValid: true,
      program,
      branch,
      academicYear,
      semester,
      subject,
    };
  })();
};

/**
 * Validates Exam Room availability, active status, and time slot conflicts
 */
const validateRoomConflict = async ({
  roomId,
  examDate,
  startTime,
  endTime,
  excludeScheduleId = null,
}) => {
  const room = await ExamRoom.findById(roomId);
  if (!room) {
    return { isValid: false, message: 'Selected Exam Room does not exist.' };
  }

  if (room.status !== 'ACTIVE') {
    return {
      isValid: false,
      message: `Exam Room '${room.roomName}' is currently INACTIVE and cannot be assigned to examinations.`,
    };
  }

  const normalizedDate = normalizeDateToUTC(examDate);
  const nextDay = new Date(normalizedDate);
  nextDay.setUTCDate(nextDay.getUTCDate() + 1);

  // Find all active schedules in this room on this date
  const query = {
    roomId,
    examDate: { $gte: normalizedDate, $lt: nextDay },
    status: { $ne: 'CANCELLED' },
  };

  if (excludeScheduleId) {
    query._id = { $ne: excludeScheduleId };
  }

  const existingSchedules = await ExamSchedule.find(query);

  for (const existing of existingSchedules) {
    if (checkTimeOverlap(startTime, endTime, existing.startTime, existing.endTime)) {
      return {
        isValid: false,
        message: `Room conflict: Room '${room.roomName}' is already booked on ${normalizedDate.toISOString().slice(0, 10)} from ${existing.startTime} to ${existing.endTime} (Schedule ID: ${existing.scheduleId}).`,
      };
    }
  }

  return { isValid: true, room };
};

/**
 * Checks for duplicate subject scheduling within the same exam cycle, branch, semester & section
 */
const validateSubjectConflict = async ({
  examinationId,
  subjectId,
  branchId,
  semesterId,
  section = 'ALL',
  excludeScheduleId = null,
}) => {
  const sectionFilter =
    section === 'ALL'
      ? {} // matches any section if scheduling for ALL
      : { $in: [section, 'ALL'] };

  const query = {
    examinationId,
    subjectId,
    branchId,
    semesterId,
    status: { $ne: 'CANCELLED' },
    section: sectionFilter,
  };

  if (excludeScheduleId) {
    query._id = { $ne: excludeScheduleId };
  }

  const existing = await ExamSchedule.findOne(query).populate('subjectId', 'name code');
  if (existing) {
    const subjName = existing.subjectId ? existing.subjectId.name : 'this subject';
    return {
      isValid: false,
      message: `Duplicate schedule: An active exam schedule already exists for ${subjName} (Section ${existing.section}) in this examination (Schedule ID: ${existing.scheduleId}).`,
    };
  }

  return { isValid: true };
};

/**
 * Pure in-memory conflict detection helper for rapid validation and unit testing
 */
const detectScheduleConflicts = ({
  roomId,
  examDate,
  startTime,
  endTime,
  subjectId,
  examinationId,
  branchId,
  section = 'ALL',
  existingSchedules = [],
  excludeScheduleId = null,
}) => {
  const conflicts = [];
  const targetDateStr = new Date(examDate).toISOString().slice(0, 10);

  for (const s of existingSchedules) {
    if (excludeScheduleId && s._id && s._id.toString() === excludeScheduleId.toString()) {
      continue;
    }
    if (s.status === 'CANCELLED') {
      continue;
    }

    const sDateStr = new Date(s.examDate).toISOString().slice(0, 10);

    // 1. Room Double Booking Check
    const sRoomId = (s.roomId || s.room)?._id?.toString() || (s.roomId || s.room)?.toString();
    if (sRoomId === roomId.toString() && sDateStr === targetDateStr) {
      if (checkTimeOverlap(startTime, endTime, s.startTime, s.endTime)) {
        conflicts.push({
          type: 'ROOM_DOUBLE_BOOKED',
          message: `Room is already scheduled for another examination on ${targetDateStr} during ${s.startTime}-${s.endTime}.`,
          conflictingSchedule: s,
        });
      }
    }

    // 2. Duplicate Subject in Exam Cycle Check
    const sExamId = (s.examinationId || s.examination)?._id?.toString() || (s.examinationId || s.examination)?.toString();
    const sSubjectId = (s.subjectId || s.subject)?._id?.toString() || (s.subjectId || s.subject)?.toString();
    const sBranchId = (s.branchId || s.branch)?._id?.toString() || (s.branchId || s.branch)?.toString();

    if (
      examinationId &&
      sExamId === examinationId.toString() &&
      sSubjectId === subjectId.toString() &&
      (!branchId || !sBranchId || sBranchId === branchId.toString())
    ) {
      if (section === 'ALL' || s.section === 'ALL' || s.section === section) {
        conflicts.push({
          type: 'DUPLICATE_SUBJECT_IN_EXAM',
          message: `Subject has already been scheduled in this examination cycle.`,
          conflictingSchedule: s,
        });
      }
    }
  }

  return {
    hasConflict: conflicts.length > 0,
    conflicts,
  };
};

module.exports = {
  normalizeDateToUTC,
  checkTimeOverlap,
  validateAcademicHierarchy,
  validateRoomConflict,
  validateSubjectConflict,
  detectScheduleConflicts,
};
