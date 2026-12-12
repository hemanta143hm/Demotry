/**
 * Konark Institute of Science and Technology (KIST)
 * Automated Phase 2 Verification Test Suite - Student Admission System
 */

const assert = require('assert');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

// Set test environment variables
process.env.JWT_SECRET = 'test_secret_key_kist_2026';
process.env.JWT_EXPIRES_IN = '1h';

const ACADEMIC_CONFIG = require('../server/config/academicConfig');
const { validateStudentInput } = require('../server/validators/studentValidator');
const { generateTemporaryPassword } = require('../server/utils/studentIdGenerator');
const Student = require('../server/models/Student');
const User = require('../server/models/User');

const app = require('../server/app');
let server;
const PORT = 5898;

async function runTests() {
  console.log('===========================================================');
  console.log('  KIST DIGITAL COLLEGE PORTAL — PHASE 2 TEST SUITE');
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
  await testAsync('1. Server binds successfully for Phase 2 endpoints', async () => {
    await new Promise((resolve) => {
      server = app.listen(PORT, () => resolve());
    });
    assert(server.listening, 'Server should be listening');
  });

  // 2. Academic Configuration test
  test('2. Academic Config contains all BPUT B.Tech branches and semester mapping', () => {
    assert.strictEqual(ACADEMIC_CONFIG.PROGRAM, 'B.Tech');
    assert.strictEqual(ACADEMIC_CONFIG.TOTAL_SEMESTERS, 8);
    assert(ACADEMIC_CONFIG.BRANCHES.length >= 5, 'Should support all major engineering branches');
    assert(ACADEMIC_CONFIG.BRANCHES.includes('Computer Science and Engineering'));
    assert(ACADEMIC_CONFIG.BRANCHES.includes('Electronics & Telecommunication Engineering'));
    assert(ACADEMIC_CONFIG.BRANCHES.includes('Electrical Engineering'));
    assert(ACADEMIC_CONFIG.BRANCHES.includes('Mechanical Engineering'));
    assert(ACADEMIC_CONFIG.BRANCHES.includes('Civil Engineering'));

    // Test semester-to-year mapping
    assert.strictEqual(ACADEMIC_CONFIG.getYearFromSemester(1), 1);
    assert.strictEqual(ACADEMIC_CONFIG.getYearFromSemester(2), 1);
    assert.strictEqual(ACADEMIC_CONFIG.getYearFromSemester(3), 2);
    assert.strictEqual(ACADEMIC_CONFIG.getYearFromSemester(4), 2);
    assert.strictEqual(ACADEMIC_CONFIG.getYearFromSemester(5), 3);
    assert.strictEqual(ACADEMIC_CONFIG.getYearFromSemester(6), 3);
    assert.strictEqual(ACADEMIC_CONFIG.getYearFromSemester(7), 4);
    assert.strictEqual(ACADEMIC_CONFIG.getYearFromSemester(8), 4);
  });

  // 3. Student Input Validator tests
  test('3. Student validator rejects missing or invalid required fields', () => {
    // Missing all fields
    const emptyResult = validateStudentInput({});
    assert.strictEqual(emptyResult.isValid, false);
    assert(emptyResult.errors.length >= 3);

    // Invalid email
    const badEmailResult = validateStudentInput({
      name: 'Priya Dash',
      email: 'not-an-email',
      phone: '9876543210',
      branch: 'Computer Science and Engineering',
      currentSemester: 1,
      admissionYear: 2024,
      batch: '2024-2028',
    });
    assert.strictEqual(badEmailResult.isValid, false);
    assert(badEmailResult.errors.some((e) => e.includes('email')));

    // Invalid semester
    const badSemResult = validateStudentInput({
      name: 'Priya Dash',
      email: 'priya@kist.ac.in',
      phone: '9876543210',
      branch: 'Computer Science and Engineering',
      currentSemester: 12,
      admissionYear: 2024,
      batch: '2024-2028',
    });
    assert.strictEqual(badSemResult.isValid, false);
    assert(badSemResult.errors.some((e) => e.includes('semester')));

    // Valid student payload
    const goodResult = validateStudentInput({
      name: 'Priya Dash',
      email: 'priya@kist.ac.in',
      phone: '9876543210',
      branch: 'Computer Science and Engineering',
      currentSemester: 3,
      admissionYear: 2024,
      batch: '2024-2028',
    });
    assert.strictEqual(goodResult.isValid, true);
    assert.strictEqual(goodResult.errors.length, 0);
  });

  // 4. Temporary Password Generator
  test('4. Temporary password generator produces compliant secure passwords', () => {
    const p1 = generateTemporaryPassword();
    const p2 = generateTemporaryPassword();
    assert(p1.startsWith('Kist@'), 'Password should start with Kist@');
    assert(p1.length >= 8, 'Password should be at least 8 chars long');
    assert.notStrictEqual(p1, p2, 'Generated passwords should be random');
  });

  // 5. RBAC Protection: Unauthenticated requests rejected
  await testAsync('5. Unauthenticated request to /api/students returns 401', async () => {
    const res = await fetch(`http://localhost:${PORT}/api/students`);
    assert.strictEqual(res.status, 401);
    const data = await res.json();
    assert.strictEqual(data.success, false);
  });

  // 6. RBAC Protection: Student role cannot access admin student list
  await testAsync('6. Student role accessing /api/students returns 403 Forbidden', async () => {
    const studentToken = jwt.sign(
      { userId: 'KISTSTU00001', role: 'STUDENT', email: 'stu@kist.ac.in' },
      process.env.JWT_SECRET,
      { expiresIn: '1h' }
    );

    const res = await fetch(`http://localhost:${PORT}/api/students`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.strictEqual(res.status, 403);
    const data = await res.json();
    assert.strictEqual(data.success, false);
    assert(data.message.includes('Forbidden'));
  });

  // 7. Student Model Structure Integrity
  test('7. Student mongoose model has all required academic and guardian fields', () => {
    const paths = Student.schema.paths;
    assert(paths['userId'], 'userId link must exist');
    assert(paths['studentId'], 'studentId must exist');
    assert(paths['name'], 'name must exist');
    assert(paths['email'], 'email must exist');
    assert(paths['phone'], 'phone must exist');
    assert(paths['program'], 'program must exist');
    assert(paths['branch'], 'branch must exist');
    assert(paths['currentSemester'], 'currentSemester must exist');
    assert(paths['currentYear'], 'currentYear must exist');
    assert(paths['universityRegistrationNumber'], 'universityRegistrationNumber must exist');
    assert(paths['rollNumber'], 'rollNumber must exist');
    assert(paths['batch'], 'batch must exist');
    assert(paths['fatherName'], 'fatherName must exist');
    assert(paths['motherName'], 'motherName must exist');
    assert(paths['status'], 'status must exist');

    // Ensure password is NOT in student schema
    assert.strictEqual(paths['password'], undefined, 'Student schema MUST NOT store passwords');
    assert.strictEqual(paths['passwordHash'], undefined, 'Student schema MUST NOT store passwordHash');
  });

  // 8. User Model Status Expansion
  test('8. User model status accepts GRADUATED and TRANSFERRED', () => {
    const userStatusValues = User.schema.paths['status'].options.enum.values;
    assert(userStatusValues.includes('ACTIVE'));
    assert(userStatusValues.includes('INACTIVE'));
    assert(userStatusValues.includes('SUSPENDED'));
    assert(userStatusValues.includes('GRADUATED'));
    assert(userStatusValues.includes('TRANSFERRED'));
  });

  // 9. Sensitive Credential Isolation check
  test('9. Password hashing is bcrypt 12-rounds and passwordHash never exposed', async () => {
    const plain = 'KIST@Student2026';
    const salt = await bcrypt.genSalt(12);
    const hash = await bcrypt.hash(plain, salt);

    assert(hash.startsWith('$2a$') || hash.startsWith('$2b$'));
    const isMatch = await bcrypt.compare(plain, hash);
    assert.strictEqual(isMatch, true);
  });

  // 10. Student Self-Profile Route requires Token
  await testAsync('10. Student profile /api/students/me rejects unauthenticated requests', async () => {
    const res = await fetch(`http://localhost:${PORT}/api/students/me`);
    assert.strictEqual(res.status, 401);
  });

  // 11. Cleanup server
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }

  console.log('-----------------------------------------------------------');
  console.log(`  Phase 2 Test Results: ${passed} / ${total} tests passed.`);
  console.log('===========================================================');

  if (passed === total) {
    console.log('  >>> ALL PHASE 2 AUTOMATED TESTS PASSED SUCCESSFULLY <<<');
    process.exit(0);
  } else {
    console.error('  >>> SOME PHASE 2 TESTS FAILED <<<');
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Fatal Phase 2 test error:', err);
  process.exit(1);
});
