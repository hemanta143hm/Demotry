/**
 * Konark Institute of Science and Technology (KIST)
 * Automated Phase 4 Verification Test Suite - Academic Program / Department / Branch Management System
 */

const assert = require('assert');
const jwt = require('jsonwebtoken');

// Set test environment variables
process.env.JWT_SECRET = 'test_secret_key_kist_2026';
process.env.JWT_EXPIRES_IN = '1h';

const {
  validateProgramInput,
  validateDepartmentInput,
  validateBranchInput,
  validateAcademicStatusUpdate,
} = require('../server/validators/academicValidator');

const initAcademicStructure = require('../server/seed/initAcademic');
const DEFAULT_DEPARTMENTS = initAcademicStructure.DEFAULT_DEPARTMENTS;
const DEFAULT_BRANCHES = initAcademicStructure.DEFAULT_BRANCHES;

const Program = require('../server/models/Program');
const Department = require('../server/models/Department');
const Branch = require('../server/models/Branch');
const Student = require('../server/models/Student');
const Faculty = require('../server/models/Faculty');

const app = require('../server/app');
let server;
const PORT = 5905;

async function runTests() {
  console.log('===========================================================');
  console.log('  KIST DIGITAL COLLEGE PORTAL — PHASE 4 TEST SUITE');
  console.log('  Academic Program / Department / Branch Management System');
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
  await testAsync('1. Server binds successfully for Phase 4 academic endpoints', async () => {
    await new Promise((resolve) => {
      server = app.listen(PORT, () => resolve());
    });
    assert(server.listening, 'Server should be listening');
  });

  // -------------------------------------------------------------
  // 2. VALIDATION TESTS: PROGRAM
  // -------------------------------------------------------------
  console.log('\n--- 2. Program Validation Tests ---');

  test('2. Valid program data passes validation', () => {
    const res = validateProgramInput({
      name: 'Bachelor of Technology',
      shortName: 'B.Tech',
      level: 'UNDERGRADUATE',
      durationYears: 4,
      totalSemesters: 8,
      university: 'Biju Patnaik University of Technology (BPUT)',
    });
    assert.strictEqual(res.isValid, true);
    assert.strictEqual(res.errors.length, 0);
  });

  test('3. Missing program name or shortName is rejected', () => {
    const res = validateProgramInput({
      level: 'UNDERGRADUATE',
      durationYears: 4,
      totalSemesters: 8,
    });
    assert.strictEqual(res.isValid, false);
    assert.ok(res.errors.some(e => e.includes('Program name is required')));
    assert.ok(res.errors.some(e => e.includes('Program short name is required')));
  });

  test('4. Invalid level is rejected', () => {
    const res = validateProgramInput({
      name: 'Master of Science',
      shortName: 'M.Sc',
      level: 'INVALID_LEVEL',
      durationYears: 2,
      totalSemesters: 4,
    });
    assert.strictEqual(res.isValid, false);
    assert.ok(res.errors.some(e => e.includes('Program level must be one of')));
  });

  test('5. Invalid duration or semesters rejected', () => {
    const res = validateProgramInput({
      name: 'Diploma in Engineering',
      shortName: 'Diploma',
      level: 'DIPLOMA',
      durationYears: 0,
      totalSemesters: 25,
    });
    assert.strictEqual(res.isValid, false);
    assert.ok(res.errors.some(e => e.includes('Duration must be a valid number of years')));
    assert.ok(res.errors.some(e => e.includes('Total semesters must be a valid number')));
  });

  // -------------------------------------------------------------
  // 3. VALIDATION TESTS: DEPARTMENT
  // -------------------------------------------------------------
  console.log('\n--- 3. Department Validation Tests ---');

  test('6. Valid department data passes validation', () => {
    const res = validateDepartmentInput({
      name: 'Department of Computer Science and Engineering',
      shortName: 'CSE',
      description: 'Department of CSE at KIST Bhubaneswar',
    });
    assert.strictEqual(res.isValid, true);
    assert.strictEqual(res.errors.length, 0);
  });

  test('7. Missing department name or code is rejected', () => {
    const res = validateDepartmentInput({});
    assert.strictEqual(res.isValid, false);
    assert.ok(res.errors.some(e => e.includes('Department name is required')));
    assert.ok(res.errors.some(e => e.includes('Department short name is required')));
  });

  // -------------------------------------------------------------
  // 4. VALIDATION TESTS: BRANCH
  // -------------------------------------------------------------
  console.log('\n--- 4. Branch Validation Tests ---');

  test('8. Valid branch data passes validation', () => {
    const res = validateBranchInput({
      name: 'Computer Science and Engineering',
      shortName: 'CSE',
      code: 'CSE',
      programId: '507f1f77bcf86cd799439011',
      departmentId: '507f1f77bcf86cd799439012',
    });
    assert.strictEqual(res.isValid, true);
    assert.strictEqual(res.errors.length, 0);
  });

  test('9. Missing branch programId or departmentId is rejected', () => {
    const res = validateBranchInput({
      name: 'Electrical Engineering',
      shortName: 'EE',
      code: 'EE',
    });
    assert.strictEqual(res.isValid, false);
    assert.ok(res.errors.some(e => e.includes('Associated Program is required')));
    assert.ok(res.errors.some(e => e.includes('Associated Department is required')));
  });

  test('10. Branch missing name or code is rejected', () => {
    const res = validateBranchInput({
      programId: '507f1f77bcf86cd799439011',
      departmentId: '507f1f77bcf86cd799439012',
    });
    assert.strictEqual(res.isValid, false);
    assert.ok(res.errors.some(e => e.includes('Branch name is required')));
    assert.ok(res.errors.some(e => e.includes('Branch code is required')));
  });

  // -------------------------------------------------------------
  // 5. STATUS VALIDATION (SAFE DEACTIVATION)
  // -------------------------------------------------------------
  console.log('\n--- 5. Safe Deactivation & Status Tests ---');

  test('11. Valid status ACTIVE and INACTIVE are accepted', () => {
    assert.strictEqual(validateAcademicStatusUpdate({ status: 'ACTIVE' }).isValid, true);
    assert.strictEqual(validateAcademicStatusUpdate({ status: 'INACTIVE' }).isValid, true);
  });

  test('12. Invalid status is rejected', () => {
    const res = validateAcademicStatusUpdate({ status: 'DELETED' });
    assert.strictEqual(res.isValid, false);
    assert.ok(res.errors.some(e => e.includes('ACTIVE or INACTIVE')));
  });

  // -------------------------------------------------------------
  // 6. SEEDER VERIFICATION (KIST BASE ACADEMIC DATA)
  // -------------------------------------------------------------
  console.log('\n--- 6. Initial Academic Structure Seed Data Tests ---');

  test('13. Default departments contain KIST core departments', () => {
    assert.strictEqual(DEFAULT_DEPARTMENTS.length, 6);
    const codes = DEFAULT_DEPARTMENTS.map(d => d.shortName);
    assert.ok(codes.includes('CSE'));
    assert.ok(codes.includes('ETC'));
    assert.ok(codes.includes('EE'));
    assert.ok(codes.includes('ME'));
    assert.ok(codes.includes('CE'));
    assert.ok(codes.includes('BSH'));
  });

  test('14. Default branches contain all 6 core engineering branches', () => {
    assert.strictEqual(DEFAULT_BRANCHES.length, 6);
    const branchCodes = DEFAULT_BRANCHES.map(b => b.code);
    assert.ok(branchCodes.includes('CSE'));
    assert.ok(branchCodes.includes('ETC'));
    assert.ok(branchCodes.includes('EE'));
    assert.ok(branchCodes.includes('ME'));
    assert.ok(branchCodes.includes('CE'));
    assert.ok(branchCodes.includes('AIML'));
  });

  // -------------------------------------------------------------
  // 7. MODEL COMPATIBILITY: STUDENT & FACULTY
  // -------------------------------------------------------------
  console.log('\n--- 7. Model Compatibility Tests ---');

  test('15. Student model schema supports both legacy strings and Phase 4 academic IDs', () => {
    const paths = Student.schema.paths;
    assert.ok(paths['program'], 'Student schema must retain program string field');
    assert.ok(paths['branch'], 'Student schema must retain branch string field');
    assert.ok(paths['programId'], 'Student schema must support programId ObjectId');
    assert.ok(paths['departmentId'], 'Student schema must support departmentId ObjectId');
    assert.ok(paths['branchId'], 'Student schema must support branchId ObjectId');
  });

  test('16. Faculty model schema supports both legacy strings and Phase 4 academic IDs', () => {
    const paths = Faculty.schema.paths;
    assert.ok(paths['department'], 'Faculty schema must retain department string field');
    assert.ok(paths['branch'], 'Faculty schema must retain branch string field');
    assert.ok(paths['teachingPrograms'], 'Faculty schema must retain teachingPrograms array');
    assert.ok(paths['departmentId'], 'Faculty schema must support departmentId ObjectId');
    assert.ok(paths['programId'], 'Faculty schema must support programId ObjectId');
    assert.ok(paths['branchId'], 'Faculty schema must support branchId ObjectId');
  });

  test('17. Program, Department, and Branch models have audit fields (createdAt, updatedAt, status)', () => {
    const progPaths = Program.schema.paths;
    assert.ok(progPaths['programId'], 'Program must have programId');
    assert.ok(progPaths['name'], 'Program must have name');
    assert.ok(progPaths['shortName'], 'Program must have shortName');
    assert.ok(progPaths['status'], 'Program must have status');
    assert.ok(progPaths['createdAt'], 'Program must have createdAt');
    assert.ok(progPaths['updatedAt'], 'Program must have updatedAt');

    const deptPaths = Department.schema.paths;
    assert.ok(deptPaths['departmentId'], 'Department must have departmentId');
    assert.ok(deptPaths['name'], 'Department must have name');
    assert.ok(deptPaths['shortName'], 'Department must have shortName');
    assert.ok(deptPaths['status'], 'Department must have status');
    assert.ok(deptPaths['createdAt'], 'Department must have createdAt');
    assert.ok(deptPaths['updatedAt'], 'Department must have updatedAt');

    const branchPaths = Branch.schema.paths;
    assert.ok(branchPaths['branchId'], 'Branch must have branchId');
    assert.ok(branchPaths['name'], 'Branch must have name');
    assert.ok(branchPaths['code'], 'Branch must have code');
    assert.ok(branchPaths['programId'], 'Branch must have programId');
    assert.ok(branchPaths['departmentId'], 'Branch must have departmentId');
    assert.ok(branchPaths['status'], 'Branch must have status');
    assert.ok(branchPaths['createdAt'], 'Branch must have createdAt');
    assert.ok(branchPaths['updatedAt'], 'Branch must have updatedAt');
  });

  // -------------------------------------------------------------
  // 8. HTTP AUTH GUARDS FOR ACADEMIC ROUTES
  // -------------------------------------------------------------
  console.log('\n--- 8. HTTP Route Auth Guards Tests ---');

  const studentToken = jwt.sign(
    { id: '507f1f77bcf86cd799439098', role: 'STUDENT', email: 'student@kist.edu.in' },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );

  const teacherToken = jwt.sign(
    { id: '507f1f77bcf86cd799439097', role: 'TEACHER', email: 'teacher@kist.edu.in' },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );

  await testAsync('18. Unauthenticated POST /api/programs returns 401 Unauthorized', async () => {
    const res = await fetch(`http://localhost:${PORT}/api/programs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Master of Technology', shortName: 'M.Tech', level: 'POSTGRADUATE' }),
    });
    assert.strictEqual(res.status, 401, 'Should return 401 Unauthorized');
  });

  await testAsync('19. Student role accessing POST /api/programs returns 403 Forbidden', async () => {
    const res = await fetch(`http://localhost:${PORT}/api/programs`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`,
      },
      body: JSON.stringify({ name: 'Master of Technology', shortName: 'M.Tech', level: 'POSTGRADUATE' }),
    });
    assert.strictEqual(res.status, 403, 'Should return 403 Forbidden');
  });

  await testAsync('20. Teacher role accessing POST /api/departments returns 403 Forbidden', async () => {
    const res = await fetch(`http://localhost:${PORT}/api/departments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${teacherToken}`,
      },
      body: JSON.stringify({ name: 'Dept of Nano Tech', shortName: 'NANO' }),
    });
    assert.strictEqual(res.status, 403, 'Should return 403 Forbidden');
  });

  await testAsync('21. Student role accessing POST /api/branches returns 403 Forbidden', async () => {
    const res = await fetch(`http://localhost:${PORT}/api/branches`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`,
      },
      body: JSON.stringify({ name: 'Data Science', shortName: 'DS', code: 'DS' }),
    });
    assert.strictEqual(res.status, 403, 'Should return 403 Forbidden');
  });

  // Cleanup
  if (server) {
    server.close();
  }

  // -------------------------------------------------------------
  // SUMMARY
  // -------------------------------------------------------------
  console.log('-----------------------------------------------------------');
  console.log(`  Phase 4 Test Results: ${passed} / ${total} tests passed.`);
  console.log('===========================================================');

  if (passed === total) {
    console.log('  >>> ALL PHASE 4 AUTOMATED TESTS PASSED SUCCESSFULLY <<<');
    console.log('===========================================================');
    process.exit(0);
  } else {
    console.error('  >>> SOME PHASE 4 TESTS FAILED <<<');
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Fatal error running Phase 4 tests:', err);
  if (server) server.close();
  process.exit(1);
});
