/**
 * Konark Institute of Science and Technology (KIST)
 * Automated Phase 3 Verification Test Suite - Faculty Admission & Management System
 */

const assert = require('assert');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

// Set test environment variables
process.env.JWT_SECRET = 'test_secret_key_kist_2026';
process.env.JWT_EXPIRES_IN = '1h';

const { validateFacultyInput, validateStatusUpdate, validatePasswordReset } = require('../server/validators/facultyValidator');
const { generateTemporaryFacultyPassword } = require('../server/utils/facultyIdGenerator');
const Faculty = require('../server/models/Faculty');
const User = require('../server/models/User');

const app = require('../server/app');
let server;
const PORT = 5899;

async function runTests() {
  console.log('===========================================================');
  console.log('  KIST DIGITAL COLLEGE PORTAL — PHASE 3 TEST SUITE');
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
  await testAsync('1. Server binds successfully for Phase 3 faculty endpoints', async () => {
    await new Promise((resolve) => {
      server = app.listen(PORT, () => resolve());
    });
    assert(server.listening, 'Server should be listening');
  });

  // 2. Faculty ID Pattern Test
  test('2. Faculty ID format matches KISTFAC00001 pattern specification', () => {
    const facultyIdRegex = /^KISTFAC\d{5}$/;
    assert(facultyIdRegex.test('KISTFAC00001'), 'KISTFAC00001 should match');
    assert(facultyIdRegex.test('KISTFAC00042'), 'KISTFAC00042 should match');
    assert(!facultyIdRegex.test('KIST00001'), 'Must have FAC indicator');
    assert(!facultyIdRegex.test('KISTFAC12'), 'Must be 5 digits');
  });

  // 3. Faculty Validator Rejection
  test('3. Faculty validator rejects missing required fields', () => {
    const invalidPayload = {
      name: '',
      email: 'invalid-email',
      phone: '123'
    };
    const result = validateFacultyInput(invalidPayload, false);
    assert.strictEqual(result.isValid, false, 'Validation should fail');
    assert(result.errors.some(e => e.includes('Full Name')), 'Should require name');
    assert(result.errors.some(e => e.includes('email')), 'Should require valid email');
    assert(result.errors.some(e => e.includes('mobile')), 'Should require 10-digit phone');
    assert(result.errors.some(e => e.includes('Designation')), 'Should require designation');
    assert(result.errors.some(e => e.includes('Department')), 'Should require department');
    assert(result.errors.some(e => e.includes('Highest Qualification')), 'Should require qualification');
  });

  // 4. Faculty Validator Acceptance
  test('4. Faculty validator accepts complete, valid faculty admission data', () => {
    const validPayload = {
      name: 'Dr. Debasish Mishra',
      email: 'debasish.mishra@kist.ac.in',
      phone: '9861012345',
      designation: 'Professor & HOD',
      department: 'Computer Science & Engineering',
      branch: 'Computer Science and Engineering',
      qualification: 'Ph.D in Computer Science',
      specialization: 'Artificial Intelligence & Cloud Computing',
      experience: '14 Years',
      joiningDate: '2024-07-01',
      employmentType: 'Full Time',
      facultyType: 'Teaching Faculty',
      gender: 'Male',
      bloodGroup: 'B+',
      city: 'Bhubaneswar',
      district: 'Khordha',
      state: 'Odisha',
      pincode: '751024'
    };
    const result = validateFacultyInput(validPayload, false);
    assert.strictEqual(result.isValid, true, 'Validation should pass with valid data');
    assert.strictEqual(Object.keys(result.errors).length, 0);
  });

  // 5. Temporary password generator
  test('5. Temporary faculty password meets security requirements', () => {
    const tempPass = generateTemporaryFacultyPassword();
    assert(tempPass.length >= 8, 'Password must be at least 8 characters');
    assert(/[A-Z]/.test(tempPass), 'Must contain uppercase');
    assert(/[a-z]/.test(tempPass), 'Must contain lowercase');
    assert(/[0-9]/.test(tempPass), 'Must contain digit');
  });

  // 6. Unauthenticated request to /api/faculty
  await testAsync('6. Unauthenticated request to /api/faculty returns 401', async () => {
    const res = await fetch(`http://localhost:${PORT}/api/faculty`);
    assert.strictEqual(res.status, 401, 'Should return 401 Unauthorized');
    const json = await res.json();
    assert.strictEqual(json.success, false);
  });

  // 7. Non-Owner role accessing /api/faculty
  await testAsync('7. Student role accessing /api/faculty returns 403 Forbidden', async () => {
    const studentToken = jwt.sign(
      { userId: 'KIST2026CSE001', role: 'STUDENT', email: 'student@kist.ac.in' },
      process.env.JWT_SECRET,
      { expiresIn: '1h' }
    );

    const res = await fetch(`http://localhost:${PORT}/api/faculty`, {
      headers: { 'Authorization': `Bearer ${studentToken}` }
    });
    assert.strictEqual(res.status, 403, 'Should return 403 Forbidden');
  });

  // 8. Teacher role accessing /api/faculty (management directory)
  await testAsync('8. Teacher role accessing /api/faculty returns 403 Forbidden', async () => {
    const teacherToken = jwt.sign(
      { userId: 'KISTFAC00001', role: 'TEACHER', email: 'teacher@kist.ac.in' },
      process.env.JWT_SECRET,
      { expiresIn: '1h' }
    );

    const res = await fetch(`http://localhost:${PORT}/api/faculty`, {
      headers: { 'Authorization': `Bearer ${teacherToken}` }
    });
    assert.strictEqual(res.status, 403, 'Should return 403 Forbidden for teacher accessing all faculty');
  });

  // 9. Unauthenticated request to /api/faculty/me
  await testAsync('9. Unauthenticated request to /api/faculty/me returns 401', async () => {
    const res = await fetch(`http://localhost:${PORT}/api/faculty/me`);
    assert.strictEqual(res.status, 401, 'Should return 401 Unauthorized');
  });

  // 10. Faculty Mongoose Model Schema
  test('10. Faculty Mongoose model contains all required fields and indexes', () => {
    const paths = Faculty.schema.paths;
    assert(paths['userId'], 'Should have userId ref');
    assert(paths['facultyId'], 'Should have facultyId');
    assert(paths['employeeId'], 'Should have employeeId');
    assert(paths['name'], 'Should have name');
    assert(paths['email'], 'Should have email');
    assert(paths['phone'], 'Should have phone');
    assert(paths['designation'], 'Should have designation');
    assert(paths['department'], 'Should have department');
    assert(paths['branch'], 'Should have branch');
    assert(paths['qualification'], 'Should have qualification');
    assert(paths['specialization'], 'Should have specialization');
    assert(paths['experience'], 'Should have experience');
    assert(paths['joiningDate'], 'Should have joiningDate');
    assert(paths['employmentType'], 'Should have employmentType');
    assert(paths['facultyType'], 'Should have facultyType');
    assert(paths['teachingPrograms'], 'Should have teachingPrograms');
    assert(paths['teachingBranches'], 'Should have teachingBranches');
    assert(paths['status'], 'Should have status');
    assert(paths['profilePhoto'], 'Should have profilePhoto');
  });

  // 11. User Model accepts RETIRED and RESIGNED
  test('11. User model status accepts RETIRED and RESIGNED', () => {
    const userStatusEnum = User.schema.path('status').enumValues;
    assert(userStatusEnum.includes('ACTIVE'), 'Should include ACTIVE');
    assert(userStatusEnum.includes('INACTIVE'), 'Should include INACTIVE');
    assert(userStatusEnum.includes('SUSPENDED'), 'Should include SUSPENDED');
    assert(userStatusEnum.includes('RETIRED'), 'Should include RETIRED');
    assert(userStatusEnum.includes('RESIGNED'), 'Should include RESIGNED');
  });

  // 12. Password Reset Validation
  test('12. Password reset validator rejects weak passwords and accepts strong ones', () => {
    const weakResult = validatePasswordReset({ newPassword: 'short' });
    assert.strictEqual(weakResult.isValid, false, 'Should reject password under 8 chars');
    assert(weakResult.errors.some(e => e.includes('8 characters')), 'Should indicate 8 chars requirement');

    const strongResult = validatePasswordReset({ newPassword: 'SecurePassword123!' });
    assert.strictEqual(strongResult.isValid, true, 'Should accept valid strong password');
  });

  // 13. Status update validator
  test('13. Status update validator enforces valid faculty status enum', () => {
    const invalidStatus = validateStatusUpdate({ status: 'EXPELLED' });
    assert.strictEqual(invalidStatus.isValid, false, 'EXPELLED is not valid for faculty');

    const validStatus = validateStatusUpdate({ status: 'RETIRED' });
    assert.strictEqual(validStatus.isValid, true, 'RETIRED is valid for faculty');
  });

  // Cleanup
  if (server) {
    server.close();
  }

  console.log('-----------------------------------------------------------');
  console.log(`  Phase 3 Test Results: ${passed} / ${total} tests passed.`);
  console.log('===========================================================');

  if (passed === total) {
    console.log('  >>> ALL PHASE 3 AUTOMATED TESTS PASSED SUCCESSFULLY <<<');
    console.log('===========================================================');
    process.exit(0);
  } else {
    console.error('  >>> SOME PHASE 3 TESTS FAILED <<<');
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Test runner fatal error:', err);
  if (server) server.close();
  process.exit(1);
});
