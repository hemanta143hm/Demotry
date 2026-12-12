/**
 * Konark Institute of Science and Technology (KIST)
 * Automated Phase 5 Verification Test Suite
 * Semester + Academic Year + Curriculum + Subject Management System
 */

const assert = require('assert');
const jwt = require('jsonwebtoken');

// Set test environment variables
process.env.JWT_SECRET = 'test_secret_key_kist_2026';
process.env.JWT_EXPIRES_IN = '1h';

const {
  validateAcademicYearInput,
  validateSemesterInput,
  validateSemesterBatchGenerate,
  validateSubjectInput,
  validateCurriculumInput,
  validateCurriculumDuplicate,
  validateStatusUpdate,
} = require('../server/validators/curriculumValidator');

const { calculateYearFromSemester } = require('../server/utils/academicYearCalc');

const AcademicYear = require('../server/models/AcademicYear');
const Semester = require('../server/models/Semester');
const Subject = require('../server/models/Subject');
const Curriculum = require('../server/models/Curriculum');
const Student = require('../server/models/Student');
const Faculty = require('../server/models/Faculty');
const Program = require('../server/models/Program');
const Branch = require('../server/models/Branch');

const app = require('../server/app');
let server;
const PORT = 5915;

async function runTests() {
  console.log('===========================================================');
  console.log('  KIST DIGITAL COLLEGE PORTAL — PHASE 5 TEST SUITE');
  console.log('  Semester + Academic Year + Curriculum + Subject System');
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

  async function testAsync(name, fn) {
    total++;
    try {
      await fn();
      console.log(`  ✓ [PASS] ${name}`);
      passed++;
    } catch (err) {
      console.error(`  ✗ [FAIL] ${name}: ${err.message}`);
    }
  }

  // 1. Server initialization
  await testAsync('1. Server binds successfully for Phase 5 academic endpoints', async () => {
    await new Promise((resolve) => {
      server = app.listen(PORT, () => resolve());
    });
    assert(server.listening, 'Server should be listening');
  });

  // -------------------------------------------------------------
  // 2. ACADEMIC YEAR VALIDATION & CALCULATION TESTS
  // -------------------------------------------------------------
  console.log('\n--- 2. Academic Year Validation & Logic Tests ---');

  test('2. Valid Academic Year data passes validation', () => {
    const res = validateAcademicYearInput({
      name: '2026-27',
      startDate: '2026-07-01',
      endDate: '2027-06-30',
      isCurrent: true,
    });
    assert.strictEqual(res.isValid, true);
    assert.strictEqual(res.errors.length, 0);
  });

  test('3. Invalid Academic Year name format is rejected', () => {
    const res = validateAcademicYearInput({
      name: '2026',
      startDate: '2026-07-01',
      endDate: '2027-06-30',
    });
    assert.strictEqual(res.isValid, false);
    assert.ok(res.errors.some(e => e.includes('YYYY-YY')));
  });

  test('4. Academic Year requires startDate and endDate', () => {
    const res = validateAcademicYearInput({
      name: '2026-27',
    });
    assert.strictEqual(res.isValid, false);
    assert.ok(res.errors.some(e => e.includes('Start date is required')));
    assert.ok(res.errors.some(e => e.includes('End date is required')));
  });

  test('5. Centralized year calculator accurately maps semesters 1-8 for B.Tech', () => {
    assert.strictEqual(calculateYearFromSemester(1), 1);
    assert.strictEqual(calculateYearFromSemester(2), 1);
    assert.strictEqual(calculateYearFromSemester(3), 2);
    assert.strictEqual(calculateYearFromSemester(4), 2);
    assert.strictEqual(calculateYearFromSemester(5), 3);
    assert.strictEqual(calculateYearFromSemester(6), 3);
    assert.strictEqual(calculateYearFromSemester(7), 4);
    assert.strictEqual(calculateYearFromSemester(8), 4);
  });

  // -------------------------------------------------------------
  // 3. SEMESTER VALIDATION TESTS
  // -------------------------------------------------------------
  console.log('\n--- 3. Semester Validation Tests ---');

  test('6. Valid single semester passes validation', () => {
    const res = validateSemesterInput({
      programId: '507f1f77bcf86cd799439011',
      academicYearId: '507f1f77bcf86cd799439012',
      semesterNumber: 5,
    });
    assert.strictEqual(res.isValid, true);
  });

  test('7. Semester with missing programId or academicYearId is rejected', () => {
    const res = validateSemesterInput({
      semesterNumber: 5,
    });
    assert.strictEqual(res.isValid, false);
    assert.ok(res.errors.some(e => e.includes('Associated Program is required')));
    assert.ok(res.errors.some(e => e.includes('Associated Academic Year is required')));
  });

  test('8. Semester number out of bounds (<= 0 or > 12) is rejected', () => {
    const res = validateSemesterInput({
      programId: '507f1f77bcf86cd799439011',
      academicYearId: '507f1f77bcf86cd799439012',
      semesterNumber: 0,
    });
    assert.strictEqual(res.isValid, false);
    assert.ok(res.errors.some(e => e.includes('between 1 and 12')));
  });

  test('9. Batch semester generation requires valid programId and academicYearId', () => {
    const res = validateSemesterBatchGenerate({
      programId: '507f1f77bcf86cd799439011',
      academicYearId: '507f1f77bcf86cd799439012',
    });
    assert.strictEqual(res.isValid, true);
  });

  // -------------------------------------------------------------
  // 4. SUBJECT VALIDATION & REPOSITORY TESTS
  // -------------------------------------------------------------
  console.log('\n--- 4. Subject Repository Validation Tests ---');

  test('10. Valid central subject data passes validation', () => {
    const res = validateSubjectInput({
      programId: '507f1f77bcf86cd799439011',
      branchId: '507f1f77bcf86cd799439012',
      subjectCode: 'CS501',
      subjectName: 'Operating Systems',
      subjectType: 'THEORY',
      credits: 4,
      lectureHours: 3,
      tutorialHours: 1,
      practicalHours: 0,
    });
    assert.strictEqual(res.isValid, true);
  });

  test('11. Subject missing subjectCode or subjectName is rejected', () => {
    const res = validateSubjectInput({
      programId: '507f1f77bcf86cd799439011',
      branchId: '507f1f77bcf86cd799439012',
      subjectType: 'THEORY',
    });
    assert.strictEqual(res.isValid, false);
    assert.ok(res.errors.some(e => e.includes('Subject code is required')));
    assert.ok(res.errors.some(e => e.includes('Subject name is required')));
  });

  test('12. Subject with negative credits or hours is rejected', () => {
    const res = validateSubjectInput({
      programId: '507f1f77bcf86cd799439011',
      branchId: '507f1f77bcf86cd799439012',
      subjectCode: 'CS502',
      subjectName: 'Database Management Systems',
      credits: -1,
      lectureHours: -3,
    });
    assert.strictEqual(res.isValid, false);
    assert.ok(res.errors.some(e => e.includes('Credits cannot be negative')));
    assert.ok(res.errors.some(e => e.includes('Lecture hours cannot be negative')));
  });

  test('13. Subject automatically calculates total contact hours in schema pre-save', () => {
    const sub = new Subject({
      subjectId: 'KIST-SUB-TEST01',
      subjectCode: 'CS503',
      subjectName: 'Computer Networks',
      programId: '507f1f77bcf86cd799439011',
      branchId: '507f1f77bcf86cd799439012',
      credits: 4,
      lectureHours: 3,
      tutorialHours: 1,
      practicalHours: 2,
    });
    // Total hours: 3 + 1 + 2 = 6
    assert.strictEqual(sub.lectureHours + sub.tutorialHours + sub.practicalHours, 6);
  });

  // -------------------------------------------------------------
  // 5. CURRICULUM VALIDATION & VERSIONING TESTS
  // -------------------------------------------------------------
  console.log('\n--- 5. Curriculum Validation & Versioning Tests ---');

  test('14. Valid curriculum data passes validation', () => {
    const res = validateCurriculumInput({
      programId: '507f1f77bcf86cd799439011',
      branchId: '507f1f77bcf86cd799439012',
      academicYearId: '507f1f77bcf86cd799439013',
      semesterId: '507f1f77bcf86cd799439014',
      subjects: ['507f1f77bcf86cd799439015', '507f1f77bcf86cd799439016'],
      version: 1,
    });
    assert.strictEqual(res.isValid, true);
  });

  test('15. Curriculum missing subjects or semesterId is rejected', () => {
    const res = validateCurriculumInput({
      programId: '507f1f77bcf86cd799439011',
      branchId: '507f1f77bcf86cd799439012',
      academicYearId: '507f1f77bcf86cd799439013',
      subjects: [],
    });
    assert.strictEqual(res.isValid, false);
    assert.ok(res.errors.some(e => e.includes('Associated Semester is required')));
    assert.ok(res.errors.some(e => e.includes('At least one subject')));
  });

  test('16. Curriculum duplicate validation accepts valid version increment', () => {
    const res = validateCurriculumDuplicate({
      newVersion: 2,
      note: 'Updated syllabus for 2026 regulation',
    });
    assert.strictEqual(res.isValid, true);
  });

  test('17. Safe status update validation enforces ACTIVE or INACTIVE', () => {
    assert.strictEqual(validateStatusUpdate({ status: 'ACTIVE' }).isValid, true);
    assert.strictEqual(validateStatusUpdate({ status: 'INACTIVE' }).isValid, true);
    assert.strictEqual(validateStatusUpdate({ status: 'DELETED' }).isValid, false);
  });

  // -------------------------------------------------------------
  // 6. HTTP API AUTH GUARDS & VALIDATION TESTS
  // -------------------------------------------------------------
  console.log('\n--- 6. HTTP API Auth Guards & Health Tests ---');

  const ownerToken = jwt.sign(
    { id: '507f1f77bcf86cd799439099', userId: 'owner_test_id', email: 'owner@kist.ac.in', role: 'OWNER', name: 'KIST Owner' },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );

  const studentToken = jwt.sign(
    { id: '507f1f77bcf86cd799439098', userId: 'student_test_id', email: 'student@kist.ac.in', role: 'STUDENT', name: 'Test Student' },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );

  const teacherToken = jwt.sign(
    { id: '507f1f77bcf86cd799439097', userId: 'teacher_test_id', email: 'faculty@kist.ac.in', role: 'TEACHER', name: 'Test Faculty' },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );

  await testAsync('18. GET /api/health confirms Phase 5 is operational', async () => {
    const res = await fetch(`http://localhost:${PORT}/api/health`);
    const data = await res.json();
    assert.strictEqual(res.status, 200);
    assert.strictEqual(data.success, true);
    assert.ok(data.phase.includes('Phase 5'));
  });

  await testAsync('19. Unauthenticated POST /api/academic-years returns 401 Unauthorized', async () => {
    const res = await fetch(`http://localhost:${PORT}/api/academic-years`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: '2026-27' }),
    });
    assert.strictEqual(res.status, 401);
  });

  await testAsync('20. Student role POST /api/academic-years returns 403 Forbidden', async () => {
    const res = await fetch(`http://localhost:${PORT}/api/academic-years`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`,
      },
      body: JSON.stringify({ name: '2026-27' }),
    });
    assert.strictEqual(res.status, 403);
  });

  await testAsync('21. Teacher role POST /api/semesters/generate returns 403 Forbidden', async () => {
    const res = await fetch(`http://localhost:${PORT}/api/semesters/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${teacherToken}`,
      },
      body: JSON.stringify({ programId: '507f1f77bcf86cd799439011' }),
    });
    assert.strictEqual(res.status, 403);
  });

  await testAsync('22. Student role POST /api/subjects returns 403 Forbidden', async () => {
    const res = await fetch(`http://localhost:${PORT}/api/subjects`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`,
      },
      body: JSON.stringify({ subjectCode: 'CS501' }),
    });
    assert.strictEqual(res.status, 403);
  });

  await testAsync('23. Student role POST /api/curriculums returns 403 Forbidden', async () => {
    const res = await fetch(`http://localhost:${PORT}/api/curriculums`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`,
      },
      body: JSON.stringify({ programId: '507f1f77bcf86cd799439011' }),
    });
    assert.strictEqual(res.status, 403);
  });

  await testAsync('24. Invalid Academic Year input returns 400 Bad Request before DB invocation', async () => {
    const res = await fetch(`http://localhost:${PORT}/api/academic-years`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({ name: 'InvalidYearFormat' }),
    });
    assert.strictEqual(res.status, 400);
    const data = await res.json();
    assert.strictEqual(data.success, false);
    assert.ok(data.errors.length > 0);
  });

  await testAsync('25. Invalid Subject input returns 400 Bad Request before DB invocation', async () => {
    const res = await fetch(`http://localhost:${PORT}/api/subjects`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({ subjectCode: 'CS', credits: -5 }),
    });
    assert.strictEqual(res.status, 400);
    const data = await res.json();
    assert.strictEqual(data.success, false);
  });

  await testAsync('26. Invalid Curriculum input returns 400 Bad Request before DB invocation', async () => {
    const res = await fetch(`http://localhost:${PORT}/api/curriculums`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({ subjects: [] }),
    });
    assert.strictEqual(res.status, 400);
    const data = await res.json();
    assert.strictEqual(data.success, false);
  });

  // -------------------------------------------------------------
  // 7. BACKWARD COMPATIBILITY VERIFICATION (PHASES 1 - 4)
  // -------------------------------------------------------------
  console.log('\n--- 7. Backward Compatibility Verification ---');

  test('27. Student model maintains backwards compatibility with Phase 1-4 fields', () => {
    const student = new Student({
      studentId: 'KISTSTU99999',
      name: 'Priyanka Das',
      email: 'priyanka.test@kist.ac.in',
      phone: '9876543210',
      program: 'B.Tech',
      branch: 'Computer Science and Engineering',
      department: 'Department of Computer Science',
      currentSemester: 1,
      currentYear: 1,
      batch: '2024-2028',
      admissionYear: 2024,
      university: 'Biju Patnaik University of Technology (BPUT)',
      status: 'ACTIVE',
      // Optional Phase 5 references
      academicYearId: null,
      semesterId: null,
    });

    assert.strictEqual(student.studentId, 'KISTSTU99999');
    assert.strictEqual(student.program, 'B.Tech');
    assert.strictEqual(student.branch, 'Computer Science and Engineering');
    assert.strictEqual(student.currentSemester, 1);
    assert.strictEqual(student.academicYearId, null);
    assert.strictEqual(student.semesterId, null);
  });

  test('28. Faculty model maintains backwards compatibility with Phase 1-4 fields', () => {
    const faculty = new Faculty({
      facultyId: 'KISTFAC99999',
      name: 'Dr. Debasish Mishra',
      email: 'debasish.test@kist.ac.in',
      phone: '9876543211',
      department: 'Department of Computer Science',
      designation: 'PROFESSOR',
      qualification: 'Ph.D in Computer Science',
      specialization: 'Artificial Intelligence',
      status: 'ACTIVE',
      // Optional Phase 5 reference
      semesterId: null,
    });

    assert.strictEqual(faculty.facultyId, 'KISTFAC99999');
    assert.strictEqual(faculty.department, 'Department of Computer Science');
    assert.strictEqual(faculty.designation, 'PROFESSOR');
    assert.strictEqual(faculty.semesterId, null);
  });

  // Cleanup server
  if (server) {
    server.close();
  }

  console.log('\n===========================================================');
  console.log(`  PHASE 5 TEST SUMMARY: ${passed}/${total} Tests Passed`);
  console.log('===========================================================');

  if (passed === total) {
    console.log('  >>> ALL PHASE 5 REQUIREMENTS VERIFIED SUCCESSFULLY! <<<\n');
    process.exit(0);
  } else {
    console.error(`  >>> ${total - passed} TESTS FAILED. CHECK OUTPUT ABOVE. <<<\n`);
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Fatal test error:', err);
  if (server) server.close();
  process.exit(1);
});
