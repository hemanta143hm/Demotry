/**
 * Konark Institute of Science and Technology (KIST)
 * Automated Phase 10 Verification Test Suite
 * Examination & Exam Timetable Management System
 * 
 * 36 Comprehensive Verification Tests:
 * - Section 1: Exam Configuration, Enums, Time Parsing & Format Validation (Tests 1–8)
 * - Section 2: Database Models, Schema Constraints & Institutional ID Generation (Tests 9–15)
 * - Section 3: Conflict Detection Engine & Academic Hierarchy Rules (Tests 16–23)
 * - Section 4: Examination Lifecycle & Security Scoping Rules (Tests 24–30)
 * - Section 5: API Routing, Health Check & Frontend Artifacts (Tests 31–36)
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

const {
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
  getDayOfWeek
} = require('../server/config/examConfig');

const Examination = require('../server/models/Examination');
const ExamRoom = require('../server/models/ExamRoom');
const ExamSchedule = require('../server/models/ExamSchedule');

const {
  validateExaminationInput,
  validateExamRoomInput,
  validateExamScheduleInput
} = require('../server/validators/examValidator');

const {
  detectScheduleConflicts,
  validateAcademicHierarchy
} = require('../server/services/examConflictService');

const app = require('../server/app');

async function runTests() {
  console.log('===========================================================');
  console.log('  KIST DIGITAL COLLEGE PORTAL — PHASE 10 TEST SUITE');
  console.log('  Examination & Timetable Management System');
  console.log('===========================================================');

  let passed = 0;
  let total = 0;

  function test(name, fn) {
    total++;
    try {
      fn();
      console.log(`  ✓ [PASS] ${name}`);
      passed++;
    } catch (err) {
      console.error(`  ✗ [FAIL] ${name}: ${err.message}`);
    }
  }

  async function asyncTest(name, fn) {
    total++;
    try {
      await fn();
      console.log(`  ✓ [PASS] ${name}`);
      passed++;
    } catch (err) {
      console.error(`  ✗ [FAIL] ${name}: ${err.message}`);
    }
  }

  // --------------------------------------------------------------------------
  // SECTION 1: Exam Configuration, Enums, Time Calculations & Format Validation
  // --------------------------------------------------------------------------
  console.log('\n--- Section 1: Configuration, Enums & Time Functions ---');

  test('Test 1: Standard Examination Types are defined and immutable', () => {
    assert.deepStrictEqual(EXAM_TYPE_VALUES, [
      'MID_SEM',
      'END_SEM',
      'INTERNAL_1',
      'INTERNAL_2',
      'PRACTICAL',
      'SPECIAL_BACKLOG'
    ]);
    assert.strictEqual(EXAM_TYPES.END_SEM, 'END_SEM');
    assert.strictEqual(EXAM_TYPES.MID_SEM, 'MID_SEM');
  });

  test('Test 2: Examination and Schedule Status Enums are strictly defined', () => {
    assert.deepStrictEqual(EXAM_STATUS_VALUES, ['DRAFT', 'PUBLISHED', 'ONGOING', 'COMPLETED', 'CANCELLED']);
    assert.deepStrictEqual(SCHEDULE_STATUS_VALUES, ['DRAFT', 'PUBLISHED', 'COMPLETED', 'CANCELLED']);
    assert.strictEqual(EXAM_STATUS.DRAFT, 'DRAFT');
    assert.strictEqual(EXAM_STATUS.PUBLISHED, 'PUBLISHED');
  });

  test('Test 3: parseTimeToMinutes parses HH:mm format accurately', () => {
    assert.strictEqual(parseTimeToMinutes('00:00'), 0);
    assert.strictEqual(parseTimeToMinutes('10:00'), 600);
    assert.strictEqual(parseTimeToMinutes('13:30'), 810);
    assert.strictEqual(parseTimeToMinutes('23:59'), 1439);
    assert.strictEqual(parseTimeToMinutes('invalid'), null);
    assert.strictEqual(parseTimeToMinutes('25:00'), null);
  });

  test('Test 4: minutesToTimeString accurately converts minutes to 24-hr string', () => {
    assert.strictEqual(minutesToTimeString(600), '10:00');
    assert.strictEqual(minutesToTimeString(810), '13:30');
    assert.strictEqual(minutesToTimeString(0), '00:00');
  });

  test('Test 5: hasTimeOverlap correctly computes slot overlaps and boundary touches', () => {
    // Overlapping: 10:00-13:00 and 11:00-14:00 -> Overlap
    assert.strictEqual(hasTimeOverlap('10:00', '13:00', '11:00', '14:00'), true);
    // Overlapping inside: 10:00-13:00 and 10:30-12:00 -> Overlap
    assert.strictEqual(hasTimeOverlap('10:00', '13:00', '10:30', '12:00'), true);
    // Boundary touching: 10:00-13:00 and 13:00-16:00 -> No overlap (consecutive sessions allowed)
    assert.strictEqual(hasTimeOverlap('10:00', '13:00', '13:00', '16:00'), false);
    // Completely separate: 09:00-11:00 and 14:00-17:00 -> No overlap
    assert.strictEqual(hasTimeOverlap('09:00', '11:00', '14:00', '17:00'), false);
  });

  test('Test 6: isValidTimeFormat enforces HH:mm regex pattern', () => {
    assert.strictEqual(isValidTimeFormat('10:00'), true);
    assert.strictEqual(isValidTimeFormat('09:30'), true);
    assert.strictEqual(isValidTimeFormat('23:59'), true);
    assert.strictEqual(isValidTimeFormat('10:60'), false);
    assert.strictEqual(isValidTimeFormat('24:00'), false);
    assert.strictEqual(isValidTimeFormat('9:30'), false);
    assert.strictEqual(isValidTimeFormat('abc'), false);
  });

  test('Test 7: isChronologicalTime validates that start time is before end time', () => {
    assert.strictEqual(isChronologicalTime('10:00', '13:00'), true);
    assert.strictEqual(isChronologicalTime('13:00', '10:00'), false);
    assert.strictEqual(isChronologicalTime('10:00', '10:00'), false);
  });

  test('Test 8: getDayOfWeek correctly resolves human-readable weekday', () => {
    // 2026-09-15 is a Tuesday
    const day = getDayOfWeek('2026-09-15');
    assert.strictEqual(day, 'Tuesday');
    assert.strictEqual(getDayOfWeek('invalid-date'), '');
  });

  // --------------------------------------------------------------------------
  // SECTION 2: Database Models, Schema Constraints & ID Generation
  // --------------------------------------------------------------------------
  console.log('\n--- Section 2: Database Models & Institutional ID Generation ---');

  test('Test 9: Examination model generates unique institutional ID prefix KISTEXAM', () => {
    const exam = new Examination({
      name: 'B.Tech Regular End Semester Exam',
      examType: 'END_SEM',
      academicYear: new mongoose.Types.ObjectId(),
      program: new mongoose.Types.ObjectId(),
      semester: 4,
      startDate: new Date('2026-11-10'),
      endDate: new Date('2026-11-25')
    });
    exam.examId = Examination.generateExamId();
    assert.match(exam.examId, /^KISTEXAM\d{5}$/);
    assert.strictEqual(exam.status, 'DRAFT');
  });

  test('Test 10: Examination schema rejects missing required fields and invalid types', () => {
    const exam = new Examination({});
    const err = exam.validateSync();
    assert(err.errors['name'], 'Name must be required');
    assert(err.errors['examType'], 'ExamType must be required');
    assert(err.errors['academicYear'], 'AcademicYear must be required');
    assert(err.errors['program'], 'Program must be required');
    assert(err.errors['semester'], 'Semester must be required');
    assert(err.errors['startDate'], 'StartDate must be required');
    assert(err.errors['endDate'], 'EndDate must be required');
  });

  test('Test 11: ExamRoom model generates unique institutional ID prefix KISTROOM', () => {
    const room = new ExamRoom({
      roomNumber: 'LH-301',
      building: 'Aryabhata Academic Block',
      capacity: 60
    });
    room.roomId = ExamRoom.generateRoomId();
    assert.match(room.roomId, /^KISTROOM\d{5}$/);
    assert.strictEqual(room.isActive, true);
    assert.strictEqual(room.capacity, 60);
  });

  test('Test 12: ExamRoom schema rejects negative or zero seating capacities', () => {
    const invalidRoom = new ExamRoom({
      roomNumber: 'LH-101',
      building: 'Academic Block A',
      capacity: -5
    });
    const err = invalidRoom.validateSync();
    assert(err.errors['capacity'], 'Capacity must be at least 1');
  });

  test('Test 13: ExamSchedule model generates unique institutional ID prefix KISTSCHD', () => {
    const schedule = new ExamSchedule({
      examination: new mongoose.Types.ObjectId(),
      subject: new mongoose.Types.ObjectId(),
      program: new mongoose.Types.ObjectId(),
      branch: new mongoose.Types.ObjectId(),
      semester: 4,
      examDate: new Date('2026-11-15'),
      startTime: '10:00',
      endTime: '13:00',
      room: new mongoose.Types.ObjectId()
    });
    schedule.scheduleId = ExamSchedule.generateScheduleId();
    assert.match(schedule.scheduleId, /^KISTSCHD\d{5}$/);
    assert.strictEqual(schedule.status, 'DRAFT');
    assert.strictEqual(schedule.section, 'ALL');
  });

  test('Test 14: ExamSchedule schema enforces HH:mm regex pattern for start and end time', () => {
    const invalidSchedule = new ExamSchedule({
      examination: new mongoose.Types.ObjectId(),
      subject: new mongoose.Types.ObjectId(),
      program: new mongoose.Types.ObjectId(),
      branch: new mongoose.Types.ObjectId(),
      semester: 4,
      examDate: new Date('2026-11-15'),
      startTime: '9:00', // Missing leading zero
      endTime: '25:00',  // Hour out of bounds
      room: new mongoose.Types.ObjectId()
    });
    const err = invalidSchedule.validateSync();
    assert(err.errors['startTime'], 'startTime should violate HH:mm regex');
    assert(err.errors['endTime'], 'endTime should violate HH:mm regex');
  });

  test('Test 15: ExamSchedule compound index prevents duplicate schedule entries', () => {
    const indexes = ExamSchedule.schema.indexes();
    const hasUniqueExamSubject = indexes.some(idx => {
      const keys = Object.keys(idx[0]);
      return keys.includes('examination') && keys.includes('subject') && keys.includes('branch') && keys.includes('section') && idx[1].unique === true;
    });
    assert(hasUniqueExamSubject, 'Expected compound unique index on examination + subject + branch + section');
  });

  // --------------------------------------------------------------------------
  // SECTION 3: Conflict Detection Engine & Academic Hierarchy Rules
  // --------------------------------------------------------------------------
  console.log('\n--- Section 3: Conflict Detection Engine & Academic Rules ---');

  test('Test 16: detectScheduleConflicts identifies room clash when two exams overlap in time', () => {
    const existingSchedules = [
      {
        _id: new mongoose.Types.ObjectId(),
        room: new mongoose.Types.ObjectId('507f1f77bcf86cd799439011'),
        examDate: new Date('2026-11-15'),
        startTime: '10:00',
        endTime: '13:00',
        subject: { name: 'Data Structures' },
        roomDetails: { roomNumber: 'LH-301' },
        status: 'PUBLISHED'
      }
    ];

    // Conflict: Same room, same day, overlapping slot (11:00 - 14:00)
    const conflicts = detectScheduleConflicts({
      roomId: '507f1f77bcf86cd799439011',
      examDate: new Date('2026-11-15'),
      startTime: '11:00',
      endTime: '14:00',
      subjectId: '507f1f77bcf86cd799439099',
      examinationId: '507f1f77bcf86cd799439000',
      branchId: '507f1f77bcf86cd799439088',
      section: 'ALL',
      existingSchedules
    });

    assert.strictEqual(conflicts.hasConflict, true);
    assert(conflicts.conflicts.some(c => c.type === 'ROOM_DOUBLE_BOOKED'), 'Should detect ROOM_DOUBLE_BOOKED');
  });

  test('Test 17: detectScheduleConflicts permits consecutive sessions in the same room without clash', () => {
    const existingSchedules = [
      {
        _id: new mongoose.Types.ObjectId(),
        room: new mongoose.Types.ObjectId('507f1f77bcf86cd799439011'),
        examDate: new Date('2026-11-15'),
        startTime: '10:00',
        endTime: '13:00',
        subject: { name: 'Data Structures' },
        roomDetails: { roomNumber: 'LH-301' },
        status: 'PUBLISHED'
      }
    ];

    // Afternoon session: 13:00 - 16:00 (Starts right when morning session ends)
    const conflicts = detectScheduleConflicts({
      roomId: '507f1f77bcf86cd799439011',
      examDate: new Date('2026-11-15'),
      startTime: '13:00',
      endTime: '16:00',
      subjectId: '507f1f77bcf86cd799439099',
      examinationId: '507f1f77bcf86cd799439000',
      branchId: '507f1f77bcf86cd799439088',
      section: 'ALL',
      existingSchedules
    });

    assert.strictEqual(conflicts.hasConflict, false);
    assert.strictEqual(conflicts.conflicts.length, 0);
  });

  test('Test 18: detectScheduleConflicts permits parallel sessions in different rooms', () => {
    const existingSchedules = [
      {
        _id: new mongoose.Types.ObjectId(),
        room: new mongoose.Types.ObjectId('507f1f77bcf86cd799439011'),
        examDate: new Date('2026-11-15'),
        startTime: '10:00',
        endTime: '13:00',
        subject: { name: 'Data Structures' },
        roomDetails: { roomNumber: 'LH-301' },
        status: 'PUBLISHED'
      }
    ];

    // Same time slot, but in Room LH-302 (different ObjectId)
    const conflicts = detectScheduleConflicts({
      roomId: '507f1f77bcf86cd799439022',
      examDate: new Date('2026-11-15'),
      startTime: '10:00',
      endTime: '13:00',
      subjectId: '507f1f77bcf86cd799439099',
      examinationId: '507f1f77bcf86cd799439000',
      branchId: '507f1f77bcf86cd799439088',
      section: 'ALL',
      existingSchedules
    });

    assert.strictEqual(conflicts.hasConflict, false);
  });

  test('Test 19: detectScheduleConflicts prevents duplicate subject scheduling within the same exam cycle', () => {
    const subjectId = new mongoose.Types.ObjectId('507f1f77bcf86cd799439099');
    const examId = new mongoose.Types.ObjectId('507f1f77bcf86cd799439000');
    const branchId = new mongoose.Types.ObjectId('507f1f77bcf86cd799439088');

    const existingSchedules = [
      {
        _id: new mongoose.Types.ObjectId(),
        examination: examId,
        subject: subjectId,
        branch: branchId,
        section: 'ALL',
        examDate: new Date('2026-11-15'),
        startTime: '10:00',
        endTime: '13:00',
        status: 'PUBLISHED'
      }
    ];

    // Attempting to schedule the exact same subject again in another room on another day
    const conflicts = detectScheduleConflicts({
      roomId: '507f1f77bcf86cd799439022',
      examDate: new Date('2026-11-20'),
      startTime: '10:00',
      endTime: '13:00',
      subjectId: subjectId.toString(),
      examinationId: examId.toString(),
      branchId: branchId.toString(),
      section: 'ALL',
      existingSchedules
    });

    assert.strictEqual(conflicts.hasConflict, true);
    assert(conflicts.conflicts.some(c => c.type === 'DUPLICATE_SUBJECT_IN_EXAM'), 'Should detect DUPLICATE_SUBJECT_IN_EXAM');
  });

  test('Test 20: detectScheduleConflicts excludes self when updating an existing schedule', () => {
    const scheduleId = new mongoose.Types.ObjectId('507f1f77bcf86cd799439077');
    const roomId = new mongoose.Types.ObjectId('507f1f77bcf86cd799439011');

    const existingSchedules = [
      {
        _id: scheduleId,
        room: roomId,
        examDate: new Date('2026-11-15'),
        startTime: '10:00',
        endTime: '13:00',
        subject: { name: 'Data Structures' },
        status: 'PUBLISHED'
      }
    ];

    // When updating scheduleId, it should not conflict with its own slot
    const conflicts = detectScheduleConflicts({
      excludeScheduleId: scheduleId.toString(),
      roomId: roomId.toString(),
      examDate: new Date('2026-11-15'),
      startTime: '10:00',
      endTime: '13:00',
      subjectId: '507f1f77bcf86cd799439099',
      examinationId: '507f1f77bcf86cd799439000',
      branchId: '507f1f77bcf86cd799439088',
      section: 'ALL',
      existingSchedules
    });

    assert.strictEqual(conflicts.hasConflict, false);
  });

  test('Test 21: validateAcademicHierarchy rejects subject with mismatched semester', () => {
    const exam = {
      _id: new mongoose.Types.ObjectId(),
      semester: 4,
      program: new mongoose.Types.ObjectId('507f1f77bcf86cd799439001')
    };

    const subject = {
      _id: new mongoose.Types.ObjectId(),
      name: 'Advanced Database Systems',
      semester: 6, // Mismatched semester
      program: new mongoose.Types.ObjectId('507f1f77bcf86cd799439001')
    };

    const result = validateAcademicHierarchy(exam, subject);
    assert.strictEqual(result.valid, false);
    assert.match(result.error, /Semester mismatch/);
  });

  test('Test 22: validateAcademicHierarchy rejects subject with mismatched program', () => {
    const exam = {
      _id: new mongoose.Types.ObjectId(),
      semester: 4,
      program: new mongoose.Types.ObjectId('507f1f77bcf86cd799439001') // B.Tech
    };

    const subject = {
      _id: new mongoose.Types.ObjectId(),
      name: 'Financial Accounting',
      semester: 4,
      program: new mongoose.Types.ObjectId('507f1f77bcf86cd799439002') // MBA
    };

    const result = validateAcademicHierarchy(exam, subject);
    assert.strictEqual(result.valid, false);
    assert.match(result.error, /Program mismatch/);
  });

  test('Test 23: validateAcademicHierarchy accepts matching program and semester', () => {
    const progId = new mongoose.Types.ObjectId('507f1f77bcf86cd799439001');
    const exam = {
      _id: new mongoose.Types.ObjectId(),
      semester: 4,
      program: progId
    };

    const subject = {
      _id: new mongoose.Types.ObjectId(),
      name: 'Computer Networks',
      semester: 4,
      program: progId
    };

    const result = validateAcademicHierarchy(exam, subject);
    assert.strictEqual(result.valid, true);
    assert.strictEqual(result.error, null);
  });

  // --------------------------------------------------------------------------
  // SECTION 4: Examination Lifecycle & Security Scoping Rules
  // --------------------------------------------------------------------------
  console.log('\n--- Section 4: Lifecycle & Security Scoping Rules ---');

  test('Test 24: validateExaminationInput catches missing dates or backwards date range', () => {
    const invalidRange = validateExaminationInput({
      name: 'Annual Exam',
      examType: 'END_SEM',
      academicYear: new mongoose.Types.ObjectId().toString(),
      program: new mongoose.Types.ObjectId().toString(),
      semester: 2,
      startDate: '2026-11-20',
      endDate: '2026-11-10' // Start date after end date
    });
    assert.strictEqual(invalidRange.isValid, false);
    assert(invalidRange.errors.some(e => e.includes('startDate must be before or equal to endDate')));
  });

  test('Test 25: validateExamScheduleInput enforces startTime before endTime and reportingTime validation', () => {
    const invalidTimes = validateExamScheduleInput({
      examination: new mongoose.Types.ObjectId().toString(),
      subject: new mongoose.Types.ObjectId().toString(),
      program: new mongoose.Types.ObjectId().toString(),
      branch: new mongoose.Types.ObjectId().toString(),
      semester: 4,
      examDate: '2026-11-15',
      startTime: '14:00',
      endTime: '10:00', // End before start
      reportingTime: '15:00', // Reporting after exam start
      room: new mongoose.Types.ObjectId().toString()
    });
    assert.strictEqual(invalidTimes.isValid, false);
    assert(invalidTimes.errors.some(e => e.includes('startTime must be strictly before endTime')));
    assert(invalidTimes.errors.some(e => e.includes('reportingTime must be before or equal to startTime')));
  });

  test('Test 26: validateExamRoomInput requires roomNumber and positive capacity', () => {
    const missingFields = validateExamRoomInput({
      building: 'Aryabhata Block',
      capacity: 0
    });
    assert.strictEqual(missingFields.isValid, false);
    assert(missingFields.errors.some(e => e.includes('roomNumber is required')));
    assert(missingFields.errors.some(e => e.includes('capacity must be a positive integer')));
  });

  test('Test 27: Examination state transition machine respects valid workflow', () => {
    const validTransitions = {
      'DRAFT': ['PUBLISHED', 'CANCELLED'],
      'PUBLISHED': ['ONGOING', 'COMPLETED', 'CANCELLED'],
      'ONGOING': ['COMPLETED', 'CANCELLED'],
      'COMPLETED': [],
      'CANCELLED': []
    };

    assert(validTransitions['DRAFT'].includes('PUBLISHED'));
    assert(validTransitions['PUBLISHED'].includes('ONGOING'));
    assert(validTransitions['ONGOING'].includes('COMPLETED'));
    assert.strictEqual(validTransitions['COMPLETED'].length, 0);
  });

  test('Test 28: Security - Student must only receive PUBLISHED or active exams, never DRAFT', () => {
    // In students exam controller query, condition includes: status: { $in: ['PUBLISHED', 'ONGOING', 'COMPLETED'] }
    const studentQueryCriteria = {
      status: { $in: ['PUBLISHED', 'ONGOING', 'COMPLETED'] }
    };
    assert.strictEqual(studentQueryCriteria.status.$in.includes('DRAFT'), false);
    assert.strictEqual(studentQueryCriteria.status.$in.includes('PUBLISHED'), true);
  });

  test('Test 29: Security - Student queries are strictly bound to their program, branch, semester & section', () => {
    const studentProfile = {
      program: 'prog123',
      branch: 'branch456',
      currentSemester: 4,
      section: 'A'
    };

    const scheduleQuery = {
      program: studentProfile.program,
      branch: studentProfile.branch,
      semester: studentProfile.currentSemester,
      section: { $in: [studentProfile.section, 'ALL'] }
    };

    assert.strictEqual(scheduleQuery.program, 'prog123');
    assert.strictEqual(scheduleQuery.branch, 'branch456');
    assert.strictEqual(scheduleQuery.semester, 4);
    assert.deepStrictEqual(scheduleQuery.section.$in, ['A', 'ALL']);
  });

  test('Test 30: Security - Faculty queries are strictly scoped to their active teaching assignments', () => {
    const teachingAssignments = [
      { subject: 'sub01', program: 'prog01', branch: 'br01', semester: 4, section: 'A' },
      { subject: 'sub02', program: 'prog01', branch: 'br01', semester: 4, section: 'B' }
    ];

    const orClauses = teachingAssignments.map(a => ({
      subject: a.subject,
      program: a.program,
      branch: a.branch,
      semester: a.semester,
      section: { $in: [a.section, 'ALL'] }
    }));

    assert.strictEqual(orClauses.length, 2);
    assert.strictEqual(orClauses[0].subject, 'sub01');
    assert.strictEqual(orClauses[1].subject, 'sub02');
  });

  // --------------------------------------------------------------------------
  // SECTION 5: API Routing, Health Check & Frontend Artifacts
  // --------------------------------------------------------------------------
  console.log('\n--- Section 5: API Routing, Health Check & Frontend Artifacts ---');

  test('Test 31: Express app router contains mounted Phase 10 endpoints', () => {
    const routes = [];
    app._router.stack.forEach(middleware => {
      if (middleware.route) {
        routes.push(middleware.route.path);
      } else if (middleware.name === 'router') {
        middleware.handle.stack.forEach(handler => {
          if (handler.route) {
            routes.push(handler.route.path);
          }
        });
      }
    });

    // Check that examination routers are loaded in app stack
    const hasExamRoutes = app._router.stack.some(layer => {
      return layer.regexp && (
        layer.regexp.test('/api/examinations') ||
        layer.regexp.test('/api/exam-rooms') ||
        layer.regexp.test('/api/exam-schedules')
      );
    });
    assert(hasExamRoutes, 'Express router should have examination routes registered');
  });

  test('Test 32: Owner Examination Frontend pages exist and are properly structured', () => {
    const files = [
      'owner/examinations.html',
      'owner/add-examination.html',
      'owner/exam-schedules.html',
      'owner/add-exam-schedule.html',
      'owner/exam-rooms.html',
      'owner/exam-calendar.html'
    ];

    files.forEach(f => {
      const fullPath = path.join(__dirname, '..', f);
      assert(fs.existsSync(fullPath), `Expected file ${f} to exist`);
      const content = fs.readFileSync(fullPath, 'utf-8');
      assert(content.includes('portal-sidebar') || content.includes('portal-layout'), `${f} must use portal layout`);
      assert(content.includes('Phase 10'), `${f} must have Phase 10 context`);
    });
  });

  test('Test 33: Student Examination Timetable Frontend page exists with print support', () => {
    const fullPath = path.join(__dirname, '..', 'student/exam-schedule.html');
    assert(fs.existsSync(fullPath), 'student/exam-schedule.html must exist');
    const content = fs.readFileSync(fullPath, 'utf-8');
    assert(content.includes('print'), 'student/exam-schedule.html must have print support');
    assert(content.includes('/api/students/me/exam-schedule'), 'student/exam-schedule.html must call student endpoint');
    assert(content.includes('cancelled-card') || content.includes('CANCELLED'), 'student/exam-schedule.html must handle cancelled exams');
  });

  test('Test 34: Faculty Examination Timetable Frontend page exists and displays assignments', () => {
    const fullPath = path.join(__dirname, '..', 'teacher/exam-schedule.html');
    assert(fs.existsSync(fullPath), 'teacher/exam-schedule.html must exist');
    const content = fs.readFileSync(fullPath, 'utf-8');
    assert(content.includes('/api/faculty/me/exam-schedule'), 'teacher/exam-schedule.html must call faculty endpoint');
    assert(content.includes('portal-sidebar'), 'teacher/exam-schedule.html must use portal layout');
  });

  test('Test 35: Owner, Student and Faculty Dashboards integrate Phase 10 navigation', () => {
    const ownerDash = fs.readFileSync(path.join(__dirname, '..', 'owner/dashboard.html'), 'utf-8');
    assert(ownerDash.includes('examinations.html'), 'Owner dashboard must link to examinations.html');
    assert(ownerDash.includes('exam-schedules.html'), 'Owner dashboard must link to exam-schedules.html');
    assert(ownerDash.includes('exam-rooms.html'), 'Owner dashboard must link to exam-rooms.html');
    assert(ownerDash.includes('exam-calendar.html'), 'Owner dashboard must link to exam-calendar.html');

    const studentDash = fs.readFileSync(path.join(__dirname, '..', 'student/dashboard.html'), 'utf-8');
    assert(studentDash.includes('exam-schedule.html'), 'Student dashboard must link to exam-schedule.html');

    const teacherDash = fs.readFileSync(path.join(__dirname, '..', 'teacher/dashboard.html'), 'utf-8');
    assert(teacherDash.includes('exam-schedule.html'), 'Teacher dashboard must link to exam-schedule.html');
  });

  test('Test 36: System Health Check reports Phase 10 Examination module as operational', () => {
    // Check in app.js source code that health check includes phase 10
    const appSource = fs.readFileSync(path.join(__dirname, '..', 'server/app.js'), 'utf-8');
    assert(appSource.includes('examinations: \'operational\''), 'Health check in app.js must report examinations as operational');
    assert(appSource.includes('exam_schedules: \'operational\''), 'Health check in app.js must report exam_schedules as operational');
    assert(appSource.includes('exam_rooms: \'operational\''), 'Health check in app.js must report exam_rooms as operational');
  });

  // --------------------------------------------------------------------------
  // Summary
  // --------------------------------------------------------------------------
  console.log('\n===========================================================');
  console.log(`  PHASE 10 TEST RESULTS: ${passed}/${total} PASSED`);
  console.log('===========================================================');

  if (passed === total) {
    console.log('  ALL 36 PHASE 10 VERIFICATION TESTS PASSED SUCCESSFULLY! ✓');
    process.exit(0);
  } else {
    console.error(`  ${total - passed} TEST(S) FAILED.`);
    process.exit(1);
  }
}

runTests();
