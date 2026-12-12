/**
 * Konark Institute of Science and Technology (KIST)
 * Automated Phase 7 Verification Test Suite
 * Teaching Assignment & Subject Allocation + Faculty Portal System
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const {
  validateTeachingAssignmentInput,
  validateAcademicIntegrity,
} = require('../server/validators/teachingAssignmentValidator');

const Faculty = require('../server/models/Faculty');
const Program = require('../server/models/Program');
const Branch = require('../server/models/Branch');
const AcademicYear = require('../server/models/AcademicYear');
const Semester = require('../server/models/Semester');
const Subject = require('../server/models/Subject');
const TeachingAssignment = require('../server/models/TeachingAssignment');

const {
  validateFacultyProfileUpdate,
  ALLOWED_FACULTY_UPDATE_FIELDS,
  FORBIDDEN_FACULTY_FIELDS,
} = require('../server/validators/facultyProfileValidator');

async function runTests() {
  console.log('===========================================================');
  console.log('  KIST DIGITAL COLLEGE PORTAL — PHASE 7 TEST SUITE');
  console.log('  Teaching Assignments + Subject/Class Allocation + Faculty Portal');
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

  // -------------------------------------------------------------
  // Section 1: Teaching Assignment Validator Tests
  // -------------------------------------------------------------
  console.log('\n--- Section 1: Teaching Assignment Input Validator ---');

  test('Rejects missing required fields on creation', () => {
    const res = validateTeachingAssignmentInput({});
    assert.strictEqual(res.isValid, false);
    assert(res.errors.length >= 6);
  });

  test('Validates valid teaching assignment input', () => {
    const validData = {
      facultyId: '665000000000000000000001',
      programId: '665000000000000000000002',
      branchId: '665000000000000000000003',
      academicYearId: '665000000000000000000004',
      semesterId: '665000000000000000000005',
      subjectId: '665000000000000000000006',
      section: 'A',
      component: 'THEORY',
      status: 'ACTIVE',
    };
    const res = validateTeachingAssignmentInput(validData);
    assert.strictEqual(res.isValid, true);
    assert.strictEqual(res.errors.length, 0);
  });

  test('Rejects invalid teaching component type', () => {
    const res = validateTeachingAssignmentInput({
      facultyId: '665000000000000000000001',
      programId: '665000000000000000000002',
      branchId: '665000000000000000000003',
      academicYearId: '665000000000000000000004',
      semesterId: '665000000000000000000005',
      subjectId: '665000000000000000000006',
      section: 'A',
      component: 'INVALID_COMPONENT',
    });
    assert.strictEqual(res.isValid, false);
    assert(res.errors.some((e) => e.includes('Component must be one of')));
  });

  test('Supports partial updates when isUpdate flag is true', () => {
    const res = validateTeachingAssignmentInput({ status: 'COMPLETED' }, true);
    assert.strictEqual(res.isValid, true);
  });

  // -------------------------------------------------------------
  // Section 1.5: Deep Academic Integrity Business Rules
  // -------------------------------------------------------------
  console.log('\n--- Section 1.5: Academic Integrity Business Rules ---');

  await asyncTest('Rejects inactive faculty in academic integrity check', async () => {
    const origFind = Faculty.findById;
    Faculty.findById = async () => ({ _id: '1', name: 'Dr. Test', status: 'INACTIVE', branch: 'CSE' });
    try {
      const res = await validateAcademicIntegrity({ facultyId: '1' });
      assert.strictEqual(res.isValid, false);
      assert(res.errors.some((e) => e.includes('Cannot assign teaching duties to faculty with status: INACTIVE')));
    } finally {
      Faculty.findById = origFind;
    }
  });

  await asyncTest('Rejects cross-branch assignment (CSE faculty to Mechanical branch)', async () => {
    const origFac = Faculty.findById;
    const origProg = Program.findById;
    const origBranch = Branch.findById;

    Faculty.findById = async () => ({
      _id: '1',
      name: 'Dr. CSE',
      status: 'ACTIVE',
      branch: 'Computer Science and Engineering',
      branchId: '665000000000000000000010',
    });
    Program.findById = async () => ({ _id: '665000000000000000000001', name: 'B.Tech' });
    Branch.findById = async () => ({
      _id: '665000000000000000000020',
      name: 'Mechanical Engineering',
      shortName: 'ME',
      code: 'MECH',
      programId: '665000000000000000000001',
    });

    try {
      const res = await validateAcademicIntegrity({
        facultyId: '1',
        programId: '665000000000000000000001',
        branchId: '665000000000000000000020',
      });
      assert.strictEqual(res.isValid, false);
      assert(res.errors.some((e) => e.includes('cannot be assigned') || e.includes('different branch')));
    } finally {
      Faculty.findById = origFac;
      Program.findById = origProg;
      Branch.findById = origBranch;
    }
  });

  await asyncTest('Rejects assignment to an INACTIVE academic year', async () => {
    const origAY = AcademicYear.findById;
    AcademicYear.findById = async () => ({ _id: 'ay1', name: '2024-2025', status: 'INACTIVE' });
    try {
      const res = await validateAcademicIntegrity({ academicYearId: 'ay1' });
      assert.strictEqual(res.isValid, false);
      assert(res.errors.some((e) => e.includes('inactive Academic Year')));
    } finally {
      AcademicYear.findById = origAY;
    }
  });

  await asyncTest('Rejects assignment of an INACTIVE subject', async () => {
    const origSub = Subject.findById;
    Subject.findById = async () => ({
      _id: 's1',
      subjectName: 'Decommissioned Lab',
      subjectCode: 'LAB999',
      status: 'INACTIVE',
    });
    try {
      const res = await validateAcademicIntegrity({ subjectId: 's1' });
      assert.strictEqual(res.isValid, false);
      assert(res.errors.some((e) => e.includes('Cannot assign inactive subject')));
    } finally {
      Subject.findById = origSub;
    }
  });

  await asyncTest('Rejects duplicate assignment for identical teaching slot', async () => {
    const origFac = Faculty.findById;
    const origProg = Program.findById;
    const origBranch = Branch.findById;
    const origAY = AcademicYear.findById;
    const origSem = Semester.findById;
    const origSub = Subject.findById;
    const origTA = TeachingAssignment.findOne;

    const fId = '665000000000000000000011';
    const pId = '665000000000000000000022';
    const bId = '665000000000000000000033';
    const ayId = '665000000000000000000044';
    const semId = '665000000000000000000055';
    const sId = '665000000000000000000066';
    Faculty.findById = async () => ({ _id: fId, name: 'Dr. Valid', status: 'ACTIVE', branchId: bId });
    Program.findById = async () => ({ _id: pId, name: 'B.Tech' });
    Branch.findById = async () => ({ _id: bId, name: 'Computer Science and Engineering', programId: pId });
    AcademicYear.findById = async () => ({ _id: ayId, name: '2026-2027', status: 'ACTIVE' });
    Semester.findById = async () => ({ _id: semId, semesterNumber: 3, programId: pId, academicYearId: ayId });
    Subject.findById = async () => ({
      _id: sId,
      subjectName: 'Algorithms',
      subjectCode: 'CS302',
      status: 'ACTIVE',
      branchId: bId,
      semesterId: semId,
    });
    TeachingAssignment.findOne = async () => ({ _id: '665000000000000000000099', assignmentId: 'KIST-TA-00001' });

    try {
      const res = await validateAcademicIntegrity({
        facultyId: fId,
        programId: pId,
        branchId: bId,
        academicYearId: ayId,
        semesterId: semId,
        subjectId: sId,
        section: 'A',
        component: 'THEORY',
      });
      assert.strictEqual(res.isValid, false);
      assert(res.errors.some((e) => e.includes('already exists') || e.includes('already actively assigned')));
    } finally {
      Faculty.findById = origFac;
      Program.findById = origProg;
      Branch.findById = origBranch;
      AcademicYear.findById = origAY;
      Semester.findById = origSem;
      Subject.findById = origSub;
      TeachingAssignment.findOne = origTA;
    }
  });

  // -------------------------------------------------------------
  // Section 2: Faculty Self-Profile Validator Tests
  // -------------------------------------------------------------
  console.log('\n--- Section 2: Faculty Profile Validator ---');

  test('Permits valid contact updates', () => {
    const payload = {
      phone: '9861023456',
      alternatePhone: '9437012345',
      city: 'Bhubaneswar',
      district: 'Khurda',
      state: 'Odisha',
      pincode: '752050',
      bloodGroup: 'O+',
    };
    const res = validateFacultyProfileUpdate(payload);
    assert.strictEqual(res.isValid, true);
    assert.strictEqual(res.sanitized.phone, '9861023456');
    assert.strictEqual(res.sanitized.bloodGroup, 'O+');
  });

  test('Strictly rejects or ignores forbidden academic/institutional fields', () => {
    const payload = {
      phone: '9861023456',
      designation: 'Vice Chancellor',
      salary: 500000,
      facultyId: 'HACKED-ID',
      assignedSubjects: [],
      status: 'ADMIN',
    };
    const res = validateFacultyProfileUpdate(payload);
    assert.strictEqual(res.isValid, true);
    assert.strictEqual(res.sanitized.designation, undefined);
    assert.strictEqual(res.sanitized.facultyId, undefined);
    assert.strictEqual(res.sanitized.status, undefined);
    assert.strictEqual(res.sanitized.phone, '9861023456');
  });

  test('Rejects invalid phone numbers', () => {
    const res = validateFacultyProfileUpdate({ phone: '123' });
    assert.strictEqual(res.isValid, false);
    assert(res.errors.some((e) => e.includes('Mobile number must be a valid')));
  });

  test('Rejects invalid pincode', () => {
    const res = validateFacultyProfileUpdate({ pincode: 'ABC12' });
    assert.strictEqual(res.isValid, false);
    assert(res.errors.some((e) => e.includes('PIN code must be a 6-digit number')));
  });

  // -------------------------------------------------------------
  // Section 3: Portal Files and UI Pages Existence
  // -------------------------------------------------------------
  console.log('\n--- Section 3: UI Portal Templates Verification ---');

  const requiredFiles = [
    'owner/teaching-assignments.html',
    'owner/add-teaching-assignment.html',
    'teacher/dashboard.html',
    'teacher/profile.html',
    'teacher/subjects.html',
    'teacher/classes.html',
    'teacher/settings.html',
    'server/models/TeachingAssignment.js',
    'server/routes/teachingAssignments.js',
    'server/controllers/teachingAssignmentController.js',
    'server/validators/teachingAssignmentValidator.js',
    'server/validators/facultyProfileValidator.js',
  ];

  requiredFiles.forEach((file) => {
    test(`File exists: ${file}`, () => {
      const fullPath = path.join(__dirname, '..', file);
      assert(fs.existsSync(fullPath), `Expected file to exist: ${file}`);
      const stat = fs.statSync(fullPath);
      assert(stat.size > 100, `File ${file} should not be empty`);
    });
  });

  // -------------------------------------------------------------
  // Section 4: Faculty UI HTML Structure Check
  // -------------------------------------------------------------
  console.log('\n--- Section 4: Faculty Portal HTML Structure Checks ---');

  test('Teacher dashboard contains role protection and API hooks', () => {
    const content = fs.readFileSync(path.join(__dirname, '../teacher/dashboard.html'), 'utf8');
    assert(content.includes("protectPage('TEACHER')"));
    assert(content.includes('/api/faculty/me'));
    assert(content.includes('/api/faculty/me/stats'));
    assert(content.includes('/api/faculty/me/classes'));
  });

  test('Teacher profile page contains official locked view and contact editor', () => {
    const content = fs.readFileSync(path.join(__dirname, '../teacher/profile.html'), 'utf8');
    assert(content.includes("protectPage('TEACHER')"));
    assert(content.includes('Official Institutional Data'));
    assert(content.includes('profile-edit-form'));
    assert(content.includes('btn-open-edit'));
  });

  test('Teacher subjects page includes search and theory/lab filter', () => {
    const content = fs.readFileSync(path.join(__dirname, '../teacher/subjects.html'), 'utf8');
    assert(content.includes('search-subjects'));
    assert(content.includes('filter-type'));
    assert(content.includes('/api/faculty/me/subjects'));
  });

  test('Teacher classes page includes class roster rendering and section filter', () => {
    const content = fs.readFileSync(path.join(__dirname, '../teacher/classes.html'), 'utf8');
    assert(content.includes('search-classes'));
    assert(content.includes('filter-section'));
    assert(content.includes('/api/faculty/me/classes'));
  });

  test('Owner teaching assignments page has View, Edit, Activate/Deactivate, and full filters', () => {
    const content = fs.readFileSync(path.join(__dirname, '../owner/teaching-assignments.html'), 'utf8');
    assert(content.includes('/api/teaching-assignments'));
    assert(content.includes('filter-branch'));
    assert(content.includes('filter-semester'));
    assert(content.includes('filter-academic-year'));
    assert(content.includes('btn-view') || content.includes('showDetailModal'));
    assert(content.includes('btn-edit') || content.includes('showEditModal'));
    assert(content.includes('btn-toggle-status'));
  });

  test('Owner add-teaching-assignment page implements cascading dropdown flow', () => {
    const content = fs.readFileSync(path.join(__dirname, '../owner/add-teaching-assignment.html'), 'utf8');
    assert(content.includes('select-program'));
    assert(content.includes('select-branch'));
    assert(content.includes('select-academic-year'));
    assert(content.includes('select-semester'));
    assert(content.includes('select-subject'));
    assert(content.includes('select-faculty'));
    assert(content.includes('input-section'));
    assert(content.includes('select-component'));
    assert(content.includes('onProgramChange'));
    assert(content.includes('onBranchOrSemesterChange'));
  });

  test('Teacher dashboard displays qualification, specialization, and metrics', () => {
    const content = fs.readFileSync(path.join(__dirname, '../teacher/dashboard.html'), 'utf8');
    assert(content.includes('profile-qual'));
    assert(content.includes('profile-specialization'));
    assert(content.includes('stat-subjects'));
    assert(content.includes('stat-classes'));
    assert(content.includes('stat-credits'));
  });

  test('Teacher classes page shows program, branch, semester, academic year, section, subject, and assignment type', () => {
    const content = fs.readFileSync(path.join(__dirname, '../teacher/classes.html'), 'utf8');
    assert(content.includes('Academic Program'));
    assert(content.includes('Academic Year'));
    assert(content.includes('Semester & Branch'));
    assert(content.includes('Class Section'));
    assert(content.includes('Assignment Type'));
  });

  test('Teacher settings page provides secure change password and logout', () => {
    const content = fs.readFileSync(path.join(__dirname, '../teacher/settings.html'), 'utf8');
    assert(content.includes("protectPage('TEACHER')"));
    assert(content.includes('/api/auth/change-password'));
    assert(content.includes('data-action="logout"'));
  });

  console.log('\n===========================================================');
  console.log(`  Phase 7 Tests Finished: ${passed}/${total} Passed`);
  console.log('===========================================================');

  if (passed !== total) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Test execution fatal error:', err);
  process.exit(1);
});
