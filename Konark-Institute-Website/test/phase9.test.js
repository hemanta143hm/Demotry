/**
 * Konark Institute of Science and Technology (KIST)
 * Automated Phase 9 Verification Test Suite
 * Attendance Management System
 * 
 * 36 Comprehensive Verification Tests:
 * - Section 1: Attendance Configuration, Date Normalization & Formula Rules (Tests 1–9)
 * - Section 2: Database Model & Compound Unique Strategy (Tests 10–18)
 * - Section 3: Input Validation, Academic Integrity & Security Rules (Tests 19–27)
 * - Section 4: API Routing, Controllers & Frontend Portal Pages (Tests 28–36)
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

const {
  ATTENDANCE_THRESHOLD,
  ATTENDANCE_STATUS,
  ATTENDANCE_STATUS_VALUES,
  SESSION_STATUS,
  normalizeAttendanceDate,
  calculateAttendancePercentage,
} = require('../server/config/attendanceConfig');

const Attendance = require('../server/models/Attendance');

const {
  validateBulkAttendanceInput,
  validateAttendanceCorrectionInput,
} = require('../server/validators/attendanceValidator');

const app = require('../server/app');

async function runTests() {
  console.log('===========================================================');
  console.log('  KIST DIGITAL COLLEGE PORTAL — PHASE 9 TEST SUITE');
  console.log('  Attendance Management System');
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

  // =============================================================
  // SECTION 1: Attendance Config, Date Normalization & Formula (1–9)
  // =============================================================
  console.log('\n--- Section 1: Configuration, Formulas & Date Normalization ---');

  test('Test 1: Configurable attendance threshold defaults to 75%', () => {
    assert.strictEqual(ATTENDANCE_THRESHOLD, 75, 'ATTENDANCE_THRESHOLD must equal 75%');
    assert(typeof ATTENDANCE_THRESHOLD === 'number', 'ATTENDANCE_THRESHOLD must be a number');
  });

  test('Test 2: Valid attendance statuses: PRESENT, ABSENT, LATE, EXCUSED', () => {
    assert.deepStrictEqual(ATTENDANCE_STATUS_VALUES.sort(), ['ABSENT', 'EXCUSED', 'LATE', 'PRESENT']);
    assert.strictEqual(ATTENDANCE_STATUS.PRESENT, 'PRESENT');
    assert.strictEqual(ATTENDANCE_STATUS.ABSENT, 'ABSENT');
    assert.strictEqual(ATTENDANCE_STATUS.LATE, 'LATE');
    assert.strictEqual(ATTENDANCE_STATUS.EXCUSED, 'EXCUSED');
  });

  test('Test 3: Standard formula calculates 100% when all present', () => {
    const pct = calculateAttendancePercentage(10, 0, 0, 0);
    assert.strictEqual(pct, 100);
  });

  test('Test 4: Formula treats PRESENT + LATE as attended classes', () => {
    // 8 present + 2 late = 10 attended out of 10 = 100%
    const pctAllAttended = calculateAttendancePercentage(8, 2, 0, 0);
    assert.strictEqual(pctAllAttended, 100);

    // 7 present + 1 late = 8 attended out of 10 = 80.00%
    const pctMixed = calculateAttendancePercentage(7, 1, 2, 0);
    assert.strictEqual(pctMixed, 80);
  });

  test('Test 5: Formula computes accurate percentage with ABSENT classes (e.g., 3 present, 1 absent = 75.00%)', () => {
    const pct75 = calculateAttendancePercentage(3, 0, 1, 0);
    assert.strictEqual(pct75, 75.00);

    const pct50 = calculateAttendancePercentage(5, 0, 5, 0);
    assert.strictEqual(pct50, 50.00);
  });

  test('Test 6: Formula flags attendance below 75% threshold as low attendance', () => {
    const pctLow = calculateAttendancePercentage(7, 0, 3, 0); // 70.00%
    assert.strictEqual(pctLow, 70);
    assert(pctLow < ATTENDANCE_THRESHOLD, '70% must be strictly below 75% threshold');

    const pctOk = calculateAttendancePercentage(15, 0, 5, 0); // 75.00%
    assert.strictEqual(pctOk, 75);
    assert(pctOk >= ATTENDANCE_THRESHOLD, '75% meets threshold');
  });

  test('Test 7: EXCUSED absences are excluded from applicable denominator by default', () => {
    // 3 present, 1 absent, 1 excused = 3 / (3 + 1) = 75.00%
    const pct = calculateAttendancePercentage(3, 0, 1, 1, false);
    assert.strictEqual(pct, 75.00);
  });

  test('Test 8: Normalizes attendance date to midnight UTC without time-drift', () => {
    const d1 = normalizeAttendanceDate('2026-09-10T14:35:22.000Z');
    assert.strictEqual(d1.toISOString(), '2026-09-10T00:00:00.000Z');

    const d2 = normalizeAttendanceDate('2026-09-10');
    assert.strictEqual(d2.toISOString(), '2026-09-10T00:00:00.000Z');
  });

  test('Test 9: Rejects invalid or corrupted date inputs gracefully', () => {
    assert.strictEqual(normalizeAttendanceDate(null), null);
    assert.strictEqual(normalizeAttendanceDate(''), null);
    assert.strictEqual(normalizeAttendanceDate('invalid-date-format'), null);
  });

  // =============================================================
  // SECTION 2: Database Model & Compound Unique Strategy (10–18)
  // =============================================================
  console.log('\n--- Section 2: Database Model & Compound Unique Strategy ---');

  test('Test 10: Attendance model defines required attendanceId field', () => {
    const attIdPath = Attendance.schema.path('attendanceId');
    assert(attIdPath, 'attendanceId path must exist in schema');
    assert.strictEqual(attIdPath.instance, 'String');
    assert(attIdPath.isRequired, 'attendanceId must be required');
  });

  test('Test 11: Attendance model links studentId, facultyId, and assignmentId', () => {
    const sPath = Attendance.schema.path('studentId');
    const fPath = Attendance.schema.path('facultyId');
    const aPath = Attendance.schema.path('assignmentId');

    assert(sPath && sPath.isRequired, 'studentId must be required ObjectId ref');
    assert.strictEqual(sPath.options.ref, 'Student');
    assert(fPath && fPath.isRequired, 'facultyId must be required ObjectId ref');
    assert.strictEqual(fPath.options.ref, 'Faculty');
    assert(aPath && aPath.isRequired, 'assignmentId must be required ObjectId ref');
    assert.strictEqual(aPath.options.ref, 'TeachingAssignment');
  });

  test('Test 12: Attendance model links academic hierarchy (programId, branchId, academicYearId, semesterId, subjectId, section)', () => {
    const paths = ['programId', 'branchId', 'academicYearId', 'semesterId', 'subjectId', 'section'];
    paths.forEach((p) => {
      const field = Attendance.schema.path(p);
      assert(field, `Field '${p}' must exist in Attendance schema`);
      assert(field.isRequired, `Field '${p}' must be marked required`);
    });
  });

  test('Test 13: Attendance model defines status enum with PRESENT as default', () => {
    const statusPath = Attendance.schema.path('status');
    assert(statusPath, 'status path must exist');
    assert.strictEqual(statusPath.defaultValue, 'PRESENT');
    assert.deepStrictEqual(statusPath.options.enum.values.sort(), ['ABSENT', 'EXCUSED', 'LATE', 'PRESENT']);
  });

  test('Test 14: Attendance model enforces compound unique index on (studentId, subjectId, section, academicYearId, semesterId, attendanceDate)', () => {
    const indexes = Attendance.schema.indexes();
    const compoundUniqueIndex = indexes.find((idx) => {
      const fields = idx[0];
      const opts = idx[1] || {};
      return (
        opts.unique === true &&
        fields.studentId === 1 &&
        fields.subjectId === 1 &&
        fields.section === 1 &&
        fields.academicYearId === 1 &&
        fields.semesterId === 1 &&
        fields.attendanceDate === 1
      );
    });
    assert(
      compoundUniqueIndex,
      'Compound unique index for ONE ATTENDANCE RECORD = ONE STUDENT + ONE CLASS + ONE SUBJECT + ONE DATE must be declared'
    );
  });

  test('Test 15: Attendance model defines secondary query indexes for performance', () => {
    const indexes = Attendance.schema.indexes();
    const facultyIdx = indexes.find((idx) => idx[0].facultyId && idx[0].assignmentId);
    assert(facultyIdx, 'Secondary index on facultyId and assignmentId must exist');
  });

  await asyncTest('Test 16: Static generateAttendanceId produces valid institutional IDs (KISTATT...)', async () => {
    const genId = await Attendance.generateAttendanceId();
    assert(typeof genId === 'string', 'Generated ID must be a string');
    assert(genId.startsWith('KISTATT'), `Generated ID '${genId}' must start with KISTATT prefix`);
    assert(genId.length >= 10, 'Generated ID must have valid length');
  });

  test('Test 17: Pre-validate hook normalizes attendanceDate and uppercases section', () => {
    const doc = new Attendance({
      attendanceId: 'KISTATT00000001',
      studentId: new mongoose.Types.ObjectId(),
      facultyId: new mongoose.Types.ObjectId(),
      assignmentId: new mongoose.Types.ObjectId(),
      programId: new mongoose.Types.ObjectId(),
      branchId: new mongoose.Types.ObjectId(),
      academicYearId: new mongoose.Types.ObjectId(),
      semesterId: new mongoose.Types.ObjectId(),
      subjectId: new mongoose.Types.ObjectId(),
      section: '  b  ',
      attendanceDate: '2026-09-10T11:22:33.000Z',
    });

    doc.validateSync();
    assert.strictEqual(doc.section, 'B', 'Section must be trimmed and converted to uppercase');
    assert.strictEqual(doc.attendanceDate.toISOString(), '2026-09-10T00:00:00.000Z', 'Date must be normalized');
  });

  test('Test 18: Attendance toSafeObject removes internal __v fields', () => {
    const doc = new Attendance({
      attendanceId: 'KISTATT00000001',
      studentId: new mongoose.Types.ObjectId(),
      facultyId: new mongoose.Types.ObjectId(),
      assignmentId: new mongoose.Types.ObjectId(),
      programId: new mongoose.Types.ObjectId(),
      branchId: new mongoose.Types.ObjectId(),
      academicYearId: new mongoose.Types.ObjectId(),
      semesterId: new mongoose.Types.ObjectId(),
      subjectId: new mongoose.Types.ObjectId(),
      section: 'A',
      attendanceDate: '2026-09-10',
    });
    doc.__v = 0;
    const safe = doc.toSafeObject();
    assert.strictEqual(safe.__v, undefined, '__v should be stripped in toSafeObject');
  });

  // =============================================================
  // SECTION 3: Input Validation, Academic Integrity & Security (19–27)
  // =============================================================
  console.log('\n--- Section 3: Input Validation, Integrity & Security ---');

  test('Test 19: Rejects bulk attendance submission with missing assignmentId', () => {
    const res = validateBulkAttendanceInput({
      attendanceDate: '2026-09-10',
      records: [{ studentId: new mongoose.Types.ObjectId().toString(), status: 'PRESENT' }],
    });
    assert.strictEqual(res.isValid, false);
    assert(res.errors.some((e) => e.includes('assignmentId')));
  });

  test('Test 20: Rejects bulk attendance submission with missing attendance date', () => {
    const res = validateBulkAttendanceInput({
      assignmentId: new mongoose.Types.ObjectId().toString(),
      records: [{ studentId: new mongoose.Types.ObjectId().toString(), status: 'PRESENT' }],
    });
    assert.strictEqual(res.isValid, false);
    assert(res.errors.some((e) => e.includes('Attendance Date is required')));
  });

  test('Test 21: Rejects future attendance dates strictly', () => {
    const tomorrow = new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0];
    const res = validateBulkAttendanceInput({
      assignmentId: new mongoose.Types.ObjectId().toString(),
      attendanceDate: tomorrow,
      records: [{ studentId: new mongoose.Types.ObjectId().toString(), status: 'PRESENT' }],
    });
    assert.strictEqual(res.isValid, false);
    assert(res.errors.some((e) => e.includes('Future attendance dates are not permitted')));
  });

  test('Test 22: Rejects empty or non-array student records', () => {
    const resEmpty = validateBulkAttendanceInput({
      assignmentId: new mongoose.Types.ObjectId().toString(),
      attendanceDate: '2026-09-10',
      records: [],
    });
    assert.strictEqual(resEmpty.isValid, false);
    assert(resEmpty.errors.some((e) => e.includes('non-empty array')));

    const resNull = validateBulkAttendanceInput({
      assignmentId: new mongoose.Types.ObjectId().toString(),
      attendanceDate: '2026-09-10',
      records: null,
    });
    assert.strictEqual(resNull.isValid, false);
  });

  test('Test 23: Rejects records with invalid status values', () => {
    const res = validateBulkAttendanceInput({
      assignmentId: new mongoose.Types.ObjectId().toString(),
      attendanceDate: '2026-09-10',
      records: [
        { studentId: new mongoose.Types.ObjectId().toString(), status: 'UNAUTHORIZED_STATUS' },
      ],
    });
    assert.strictEqual(res.isValid, false);
    assert(res.errors.some((e) => e.includes('invalid status')));
  });

  test('Test 24: Rejects records with duplicate student IDs in the same payload', () => {
    const sId = new mongoose.Types.ObjectId().toString();
    const res = validateBulkAttendanceInput({
      assignmentId: new mongoose.Types.ObjectId().toString(),
      attendanceDate: '2026-09-10',
      records: [
        { studentId: sId, status: 'PRESENT' },
        { studentId: sId, status: 'ABSENT' },
      ],
    });
    assert.strictEqual(res.isValid, false);
    assert(res.errors.some((e) => e.includes('Duplicate studentId')));
  });

  test('Test 25: Rejects excessively long student remarks (> 500 chars)', () => {
    const longRemarks = 'A'.repeat(505);
    const res = validateBulkAttendanceInput({
      assignmentId: new mongoose.Types.ObjectId().toString(),
      attendanceDate: '2026-09-10',
      records: [
        {
          studentId: new mongoose.Types.ObjectId().toString(),
          status: 'EXCUSED',
          remarks: longRemarks,
        },
      ],
    });
    assert.strictEqual(res.isValid, false);
    assert(res.errors.some((e) => e.includes('cannot exceed 500 characters')));
  });

  test('Test 26: Validates valid bulk attendance submission payload', () => {
    const valid = validateBulkAttendanceInput({
      assignmentId: new mongoose.Types.ObjectId().toString(),
      attendanceDate: '2026-09-10',
      records: [
        { studentId: new mongoose.Types.ObjectId().toString(), status: 'PRESENT' },
        { studentId: new mongoose.Types.ObjectId().toString(), status: 'LATE', remarks: 'Bus delay' },
        { studentId: new mongoose.Types.ObjectId().toString(), status: 'ABSENT' },
        { studentId: new mongoose.Types.ObjectId().toString(), status: 'EXCUSED', remarks: 'Medical' },
      ],
    });
    assert.strictEqual(valid.isValid, true);
    assert.strictEqual(valid.errors.length, 0);
    assert.strictEqual(valid.sanitized.records.length, 4);
  });

  test('Test 27: Validates administrative correction payload rules', () => {
    const invalidStatus = validateAttendanceCorrectionInput({ status: 'BOGUS' });
    assert.strictEqual(invalidStatus.isValid, false);

    const validCorrection = validateAttendanceCorrectionInput({
      status: 'PRESENT',
      correctionReason: 'Medical leave certificate approved by Principal',
      remarks: 'Leave approved',
    });
    assert.strictEqual(validCorrection.isValid, true);
    assert.strictEqual(validCorrection.sanitized.status, 'PRESENT');
  });

  // =============================================================
  // SECTION 4: API Routing, Health Check & Frontend Pages (28–36)
  // =============================================================
  console.log('\n--- Section 4: Routing, Health & Frontend Portals ---');

  test('Test 28: Express app mounts /api/attendance routes', () => {
    // Inspect express router stack
    const routerStack = app._router.stack;
    const attendanceLayer = routerStack.find((layer) => layer.regexp && layer.regexp.test('/api/attendance'));
    assert(attendanceLayer, 'app must mount /api/attendance router');
  });

  test('Test 29: Express app mounts student self attendance endpoints under /api/students/me/attendance', () => {
    const routerStack = app._router.stack;
    const studentsLayer = routerStack.find((layer) => layer.regexp && layer.regexp.test('/api/students'));
    assert(studentsLayer, 'app must mount /api/students router');
  });

  await asyncTest('Test 30: Express health check reports Phase 9 operational status', async () => {
    const http = require('http');
    const server = http.createServer(app);
    await new Promise((resolve, reject) => {
      server.listen(0, () => {
        const port = server.address().port;
        http.get(`http://localhost:${port}/api/health`, (res) => {
          let rawData = '';
          res.on('data', (chunk) => { rawData += chunk; });
          res.on('end', () => {
            server.close();
            try {
              const body = JSON.parse(rawData);
              assert.strictEqual(body.success, true);
              assert(body.phase.includes('Phase 9'), 'Health check phase must include Phase 9');
              resolve();
            } catch (e) {
              reject(e);
            }
          });
        }).on('error', (e) => {
          server.close();
          reject(e);
        });
      });
    });
  });

  test('Test 31: Teacher Mark Attendance page (teacher/attendance.html) exists with status toggles and bulk actions', () => {
    const p = path.join(__dirname, '../teacher/attendance.html');
    assert(fs.existsSync(p), 'teacher/attendance.html must exist');
    const content = fs.readFileSync(p, 'utf8');
    assert(content.includes('select-assignment'), 'Must have class selection dropdown');
    assert(content.includes('input-date'), 'Must have attendance date input');
    assert(content.includes('btn-load-roster'), 'Must have load roster button');
    assert(content.includes('btn-mark-all-present'), 'Must have mark all present button');
    assert(content.includes('btn-mark-all-absent'), 'Must have mark all absent button');
    assert(content.includes('btn-save-attendance'), 'Must have save attendance button');
  });

  test('Test 32: Teacher Attendance History page (teacher/attendance-history.html) exists with session filters and stats', () => {
    const p = path.join(__dirname, '../teacher/attendance-history.html');
    assert(fs.existsSync(p), 'teacher/attendance-history.html must exist');
    const content = fs.readFileSync(p, 'utf8');
    assert(content.includes('filter-assignment'), 'Must have filter assignment');
    assert(content.includes('filter-start-date'), 'Must have filter start date');
    assert(content.includes('history-table'), 'Must have history table');
    assert(content.includes('kpi-sessions'), 'Must have sessions metric');
  });

  test('Test 33: Student Attendance page (student/attendance.html) exists with KPI cards, 75% warning banner, and subject breakdown', () => {
    const p = path.join(__dirname, '../student/attendance.html');
    assert(fs.existsSync(p), 'student/attendance.html must exist');
    const content = fs.readFileSync(p, 'utf8');
    assert(content.includes('low-attendance-banner'), 'Must have low attendance warning banner');
    assert(content.includes('kpi-overall-pct'), 'Must have overall percentage card');
    assert(content.includes('subjects-table'), 'Must have subject breakdown table');
    assert(content.includes('history-records-table'), 'Must have date-wise records table');
  });

  test('Test 34: Owner Attendance Monitoring page (owner/attendance.html) exists with metrics, records log, and correction modal', () => {
    const p = path.join(__dirname, '../owner/attendance.html');
    assert(fs.existsSync(p), 'owner/attendance.html must exist');
    const content = fs.readFileSync(p, 'utf8');
    assert(content.includes('kpi-today-count'), 'Must have today count metric');
    assert(content.includes('kpi-avg-pct'), 'Must have average percentage metric');
    assert(content.includes('kpi-low-attendance-count'), 'Must have low attendance count metric');
    assert(content.includes('correction-modal'), 'Must have administrative correction modal');
    assert(content.includes('btn-submit-correction'), 'Must have submit correction button');
  });

  test('Test 35: Faculty portal dashboard integrates Phase 9 attendance links', () => {
    const p = path.join(__dirname, '../teacher/dashboard.html');
    assert(fs.existsSync(p), 'teacher/dashboard.html must exist');
    const content = fs.readFileSync(p, 'utf8');
    assert(content.includes('href="attendance.html"'), 'Must link to attendance.html');
    assert(content.includes('href="attendance-history.html"'), 'Must link to attendance-history.html');
  });

  test('Test 36: Student and Owner portal dashboards integrate Phase 9 attendance links', () => {
    const studentDash = fs.readFileSync(path.join(__dirname, '../student/dashboard.html'), 'utf8');
    assert(studentDash.includes('href="attendance.html"'), 'Student dashboard must link to attendance.html');

    const ownerDash = fs.readFileSync(path.join(__dirname, '../owner/dashboard.html'), 'utf8');
    assert(ownerDash.includes('href="attendance.html"'), 'Owner dashboard must link to attendance.html');
  });

  console.log('\n===========================================================');
  console.log(`  Phase 9 Tests Finished: ${passed}/${total} Passed`);
  console.log('===========================================================');

  if (passed !== total) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Test execution fatal error:', err);
  process.exit(1);
});
