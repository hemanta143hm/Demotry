/**
 * Konark Institute of Science and Technology (KIST)
 * Automated Phase 6 Verification Test Suite
 * Student Portal + Student Dashboard + Student Profile + Enrolled Subjects System
 */

const assert = require('assert');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const http = require('http');
const fs = require('fs');
const path = require('path');

// Set test environment variables
process.env.JWT_SECRET = 'test_secret_key_kist_2026';
process.env.JWT_EXPIRES_IN = '1h';

const {
  validateStudentProfileUpdate,
  calculateProfileCompletion,
  ALLOWED_STUDENT_UPDATE_FIELDS,
  FORBIDDEN_STUDENT_FIELDS,
} = require('../server/validators/studentProfileValidator');

const Student = require('../server/models/Student');
const User = require('../server/models/User');
const Program = require('../server/models/Program');
const Department = require('../server/models/Department');
const Branch = require('../server/models/Branch');
const AcademicYear = require('../server/models/AcademicYear');
const Semester = require('../server/models/Semester');
const Curriculum = require('../server/models/Curriculum');
const Subject = require('../server/models/Subject');

const app = require('../server/app');
let server;
const PORT = 5916;

async function runTests() {
  console.log('===========================================================');
  console.log('  KIST DIGITAL COLLEGE PORTAL — PHASE 6 TEST SUITE');
  console.log('  Student Portal + Dashboard + Profile + Enrolled Subjects');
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

  // -------------------------------------------------------------
  // 1. VALIDATORS & BUSINESS LOGIC
  // -------------------------------------------------------------
  console.log('\n--- 1. Student Profile Validator & Business Logic ---');

  test('1. Validates allowed contact update fields', () => {
    const payload = {
      phone: '9876543210',
      alternatePhone: '9876543211',
      address: 'Plot 102, KIST Square',
      city: 'Jatni',
      district: 'Khurda',
      state: 'Odisha',
      pincode: '752050',
      guardianPhone: '9876543212',
      guardianEmail: 'guardian@kist.ac.in',
      bloodGroup: 'O+',
      profilePhoto: 'https://images.unsplash.com/photo-student.jpg',
    };
    const res = validateStudentProfileUpdate(payload);
    assert.strictEqual(res.isValid, true);
    assert.strictEqual(res.sanitized.phone, '9876543210');
    assert.strictEqual(res.sanitized.pincode, '752050');
    assert.strictEqual(res.sanitized.guardianEmail, 'guardian@kist.ac.in');
  });

  test('2. Rejects invalid mobile number in update payload', () => {
    const payload = { phone: '123' };
    const res = validateStudentProfileUpdate(payload);
    assert.strictEqual(res.isValid, false);
    assert.ok(res.errors[0].includes('10-15 digit'));
  });

  test('3. Rejects invalid PIN code in update payload', () => {
    const payload = { pincode: '7520' };
    const res = validateStudentProfileUpdate(payload);
    assert.strictEqual(res.isValid, false);
    assert.ok(res.errors[0].includes('6-digit'));
  });

  test('4. Rejects invalid guardian email format in update payload', () => {
    const payload = { guardianEmail: 'not-an-email' };
    const res = validateStudentProfileUpdate(payload);
    assert.strictEqual(res.isValid, false);
    assert.ok(res.errors[0].includes('guardian email'));
  });

  test('5. Strictly strips forbidden academic fields from sanitized update payload', () => {
    const hostilePayload = {
      studentId: 'HACKED-ID-999',
      rollNumber: 'NEW-ROLL-1',
      universityRegistrationNumber: 'NEW-REG-1',
      program: 'M.Tech',
      branch: 'Electrical Engineering',
      currentSemester: 8,
      currentYear: 4,
      batch: '2020-2024',
      status: 'GRADUATED',
      role: 'OWNER',
      phone: '9876543210',
    };

    const res = validateStudentProfileUpdate(hostilePayload);
    assert.strictEqual(res.isValid, true);
    assert.strictEqual(res.sanitized.phone, '9876543210');

    // Forbidden fields must NOT exist in sanitized output
    assert.strictEqual(res.sanitized.studentId, undefined);
    assert.strictEqual(res.sanitized.rollNumber, undefined);
    assert.strictEqual(res.sanitized.universityRegistrationNumber, undefined);
    assert.strictEqual(res.sanitized.program, undefined);
    assert.strictEqual(res.sanitized.branch, undefined);
    assert.strictEqual(res.sanitized.currentSemester, undefined);
    assert.strictEqual(res.sanitized.currentYear, undefined);
    assert.strictEqual(res.sanitized.status, undefined);
    assert.strictEqual(res.sanitized.role, undefined);
  });

  test('6. Computes dynamic profile completion score truthfully', () => {
    const incompleteStudent = {
      name: 'Rohan Senapati',
      email: 'rohan@kist.ac.in',
      phone: '9876543210',
    };
    const comp1 = calculateProfileCompletion(incompleteStudent);
    assert.strictEqual(comp1.isComplete, false);
    assert.ok(comp1.percentage > 0 && comp1.percentage < 50);
    assert.ok(comp1.missingFields.includes('Residential Address'));
    assert.ok(comp1.missingFields.includes('Guardian Phone'));

    const completeStudent = {
      name: 'Rohan Senapati',
      email: 'rohan@kist.ac.in',
      phone: '9876543210',
      alternatePhone: '9876543211',
      dateOfBirth: '2004-05-15',
      gender: 'MALE',
      bloodGroup: 'O+',
      address: 'Plot 42, KIST Enclave',
      city: 'Bhubaneswar',
      district: 'Khurda',
      state: 'Odisha',
      pincode: '751024',
      fatherName: 'Alok Senapati',
      motherName: 'Sunita Senapati',
      guardianPhone: '9876543212',
      guardianEmail: 'alok@senapati.com',
      profilePhoto: 'https://images.unsplash.com/photo-avatar.jpg',
    };
    const comp2 = calculateProfileCompletion(completeStudent);
    assert.strictEqual(comp2.isComplete, true);
    assert.strictEqual(comp2.percentage, 100);
    assert.strictEqual(comp2.missingFields.length, 0);
  });

  // -------------------------------------------------------------
  // 2. FRONTEND FILES & STRUCTURE VERIFICATION
  // -------------------------------------------------------------
  console.log('\n--- 2. Frontend Files & Structure Verification ---');

  const clientDir = path.join(__dirname, '..');

  test('7. student/dashboard.html exists with Phase 6 UI components', () => {
    const file = path.join(clientDir, 'student', 'dashboard.html');
    assert.ok(fs.existsSync(file), 'student/dashboard.html must exist');
    const content = fs.readFileSync(file, 'utf8');
    assert.ok(content.includes('Student Dashboard'), 'Must have Student Dashboard title');
    assert.ok(content.includes('hdr-student-id'), 'Must display Student ID');
    assert.ok(content.includes('hdr-roll-number'), 'Must display Roll Number');
    assert.ok(content.includes('hdr-reg-number'), 'Must display University Reg Number');
    assert.ok(content.includes('profile-pct-bar'), 'Must include Profile Completion Bar');
    assert.ok(content.includes('No notices available yet'), 'Must include empty state for notices');
  });

  test('8. student/profile.html exists with complete personal, contact, and guardian info', () => {
    const file = path.join(clientDir, 'student', 'profile.html');
    assert.ok(fs.existsSync(file), 'student/profile.html must exist');
    const content = fs.readFileSync(file, 'utf8');
    assert.ok(content.includes('Personal Information'), 'Must contain Personal Information section');
    assert.ok(content.includes('Contact Information'), 'Must contain Contact Information section');
    assert.ok(content.includes('Guardian Information'), 'Must contain Guardian Information section');
    assert.ok(content.includes('btn-open-edit') || content.includes('form-edit-profile'), 'Must support contact info editing');
  });

  test('9. student/academic.html exists with institutional hierarchy', () => {
    const file = path.join(clientDir, 'student', 'academic.html');
    assert.ok(fs.existsSync(file), 'student/academic.html must exist');
    const content = fs.readFileSync(file, 'utf8');
    assert.ok(content.includes('Academic Information') || content.includes('Academic Structure'), 'Must display academic hierarchy');
    assert.ok(content.includes('node-program'), 'Must have program node');
    assert.ok(content.includes('node-branch'), 'Must have branch node');
    assert.ok(content.includes('val-acad-year'), 'Must display academic year');
    assert.ok(content.includes('val-curr-sem'), 'Must display current semester');
  });

  test('10. student/subjects.html exists with curriculum course scheme table', () => {
    const file = path.join(clientDir, 'student', 'subjects.html');
    assert.ok(fs.existsSync(file), 'student/subjects.html must exist');
    const content = fs.readFileSync(file, 'utf8');
    assert.ok(content.includes('Enrolled Curriculum Subjects'), 'Must display subjects header');
    assert.ok(content.includes('subjects-tbody'), 'Must have subjects table body');
    assert.ok(content.includes('stat-total-credits'), 'Must display total credits metric');
    assert.ok(content.includes('stat-total-hours'), 'Must display contact hours metric');
  });

  test('11. student/settings.html exists with change password form and logout', () => {
    const file = path.join(clientDir, 'student', 'settings.html');
    assert.ok(fs.existsSync(file), 'student/settings.html must exist');
    const content = fs.readFileSync(file, 'utf8');
    assert.ok(content.includes('Account Settings'), 'Must display account settings');
    assert.ok(content.includes('form-change-password'), 'Must have change password form');
    assert.ok(content.includes('currentPassword'), 'Must require current password');
    assert.ok(content.includes('newPassword'), 'Must require new password');
    assert.ok(content.includes('data-action="logout"'), 'Must have logout button');
  });

  // -------------------------------------------------------------
  // 3. HTTP SERVER & API INTEGRATION TESTS
  // -------------------------------------------------------------
  console.log('\n--- 3. HTTP API Endpoint Tests ---');

  // Start server on dedicated test port
  await new Promise((resolve) => {
    server = app.listen(PORT, () => {
      resolve();
    });
  });

  function makeRequest({ method, path, headers = {}, body = null }) {
    return new Promise((resolve, reject) => {
      const options = {
        hostname: 'localhost',
        port: PORT,
        path,
        method,
        headers: {
          'Content-Type': 'application/json',
          ...headers,
        },
      };

      const req = http.request(options, (res) => {
        let rawData = '';
        res.on('data', (chunk) => {
          rawData += chunk;
        });
        res.on('end', () => {
          let parsed;
          try {
            parsed = JSON.parse(rawData);
          } catch (e) {
            parsed = { raw: rawData };
          }
          resolve({ status: res.statusCode, data: parsed, headers: res.headers });
        });
      });

      req.on('error', (err) => {
        reject(err);
      });

      if (body) {
        req.write(JSON.stringify(body));
      }
      req.end();
    });
  }

  // Generate mock JWT tokens
  const studentToken = jwt.sign(
    {
      id: '66d000000000000000000001',
      userId: 'KISTSTU00001',
      email: 'student.test@kist.ac.in',
      role: 'STUDENT',
      name: 'Rohan Senapati',
    },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );

  const ownerToken = jwt.sign(
    {
      id: '66d000000000000000000000',
      userId: 'OWNER001',
      email: 'owner@kist.ac.in',
      role: 'OWNER',
      name: 'KIST Administrator',
    },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );

  await testAsync('12. GET /api/health confirms Phase 6 is operational', async () => {
    const res = await makeRequest({ method: 'GET', path: '/api/health' });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.success, true);
    assert.ok(res.data.phase.includes('Phase 6'));
  });

  await testAsync('13. Student token is blocked from accessing Owner student directory (403 Forbidden)', async () => {
    const res = await makeRequest({
      method: 'GET',
      path: '/api/students',
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.strictEqual(res.status, 403);
    assert.strictEqual(res.data.success, false);
    assert.ok(res.data.message.includes('Forbidden') || res.data.message.includes('Access denied'));
  });

  await testAsync('14. Student token is blocked from accessing Owner student stats (403 Forbidden)', async () => {
    const res = await makeRequest({
      method: 'GET',
      path: '/api/students/stats',
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.strictEqual(res.status, 403);
    assert.strictEqual(res.data.success, false);
  });

  await testAsync('15. Student token is blocked from accessing other student record by ID (403 Forbidden)', async () => {
    const res = await makeRequest({
      method: 'GET',
      path: '/api/students/66d000000000000000000099',
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.strictEqual(res.status, 403);
    assert.strictEqual(res.data.success, false);
  });

  await testAsync('16. POST /api/auth/change-password requires authentication (401 Unauthorized)', async () => {
    const res = await makeRequest({
      method: 'POST',
      path: '/api/auth/change-password',
      body: { currentPassword: 'test', newPassword: 'newPassword123' },
    });
    assert.strictEqual(res.status, 401);
  });

  await testAsync('17. POST /api/auth/change-password validates password length (400 Bad Request)', async () => {
    const res = await makeRequest({
      method: 'POST',
      path: '/api/auth/change-password',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: { currentPassword: 'any', newPassword: '123' },
    });
    assert.strictEqual(res.status, 400);
    assert.ok(res.data.message.includes('at least 6 characters'));
  });

  await testAsync('18. POST /api/auth/change-password validates password match (400 Bad Request)', async () => {
    const res = await makeRequest({
      method: 'POST',
      path: '/api/auth/change-password',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: { currentPassword: 'any', newPassword: 'newPassword123', confirmPassword: 'differentPassword123' },
    });
    assert.strictEqual(res.status, 400);
    assert.ok(res.data.message.includes('do not match'));
  });

  await testAsync('19. PUT /api/students/me rejects invalid payload format (400 Bad Request)', async () => {
    const res = await makeRequest({
      method: 'PUT',
      path: '/api/students/me',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: { phone: '123' },
    });
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.data.success, false);
  });

  await testAsync('20. PUT /api/students/me requires authentication (401 Unauthorized)', async () => {
    const res = await makeRequest({
      method: 'PUT',
      path: '/api/students/me',
      body: { phone: '9876543210' },
    });
    assert.strictEqual(res.status, 401);
  });

  await testAsync('21. GET /api/students/me requires authentication (401 Unauthorized)', async () => {
    const res = await makeRequest({
      method: 'GET',
      path: '/api/students/me',
    });
    assert.strictEqual(res.status, 401);
  });

  await testAsync('22. GET /api/students/me/subjects requires authentication (401 Unauthorized)', async () => {
    const res = await makeRequest({
      method: 'GET',
      path: '/api/students/me/subjects',
    });
    assert.strictEqual(res.status, 401);
  });

  // -------------------------------------------------------------
  // 4. BACKWARD COMPATIBILITY WITH PHASES 1 - 5
  // -------------------------------------------------------------
  console.log('\n--- 4. Backward Compatibility Verification (Phases 1-5) ---');

  test('23. Student model has all required Phase 1, 2, 4, 5, and 6 fields', () => {
    const s = new Student({
      studentId: 'KISTSTU00001',
      name: 'Rohan Senapati',
      email: 'rohan@kist.ac.in',
      phone: '9876543210',
      program: 'B.Tech',
      branch: 'Computer Science and Engineering',
      currentSemester: 5,
      currentYear: 3,
      batch: '2024-2028',
      admissionYear: 2024,
      university: 'Biju Patnaik University of Technology (BPUT)',
      status: 'ACTIVE',
      guardianPhone: '9876543212',
      guardianEmail: 'guardian@kist.ac.in',
    });
    assert.strictEqual(s.studentId, 'KISTSTU00001');
    assert.strictEqual(s.name, 'Rohan Senapati');
    assert.strictEqual(s.guardianPhone, '9876543212');
  });

  test('24. Curriculum and Subject models function as central academic backbone', () => {
    const sub = new Subject({
      subjectId: 'KIST-SUB-TEST-1',
      subjectCode: 'CS501',
      subjectName: 'Operating Systems',
      programId: '66d000000000000000000010',
      branchId: '66d000000000000000000020',
      subjectType: 'THEORY',
      credits: 4,
      lectureHours: 3,
      tutorialHours: 1,
      practicalHours: 0,
    });
    assert.strictEqual(sub.subjectCode, 'CS501');
    assert.strictEqual(sub.credits, 4);

    const curr = new Curriculum({
      curriculumId: 'KIST-CURR-TEST-1',
      programId: '66d000000000000000000010',
      branchId: '66d000000000000000000020',
      academicYearId: '66d000000000000000000030',
      semesterId: '66d000000000000000000040',
      subjects: [sub._id],
      version: 1,
      status: 'ACTIVE',
    });
    assert.strictEqual(curr.curriculumId, 'KIST-CURR-TEST-1');
    assert.strictEqual(curr.status, 'ACTIVE');
  });

  // Cleanup server
  if (server) {
    server.close();
  }

  console.log('\n===========================================================');
  console.log(`  PHASE 6 TEST SUMMARY: ${passed}/${total} Tests Passed`);
  console.log('===========================================================');

  if (passed === total) {
    console.log('  >>> ALL PHASE 6 REQUIREMENTS VERIFIED SUCCESSFULLY! <<<\n');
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
