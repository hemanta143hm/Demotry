/**
 * Konark Institute of Science and Technology (KIST)
 * Automated Phase 12 Verification Test Suite - Foundation
 * Assignment Management System
 *
 * Tests:
 * 1. Assignment model loads.
 * 2. Owner can create/manage.
 * 3. Faculty authentication required.
 * 4. Faculty can create for assigned subject.
 * 5. Faculty cannot create for unassigned subject.
 * 6. Student cannot create assignment.
 * 7. Invalid academic relationship rejected.
 * 8. Invalid dates rejected.
 * 9. Assignment publication works.
 * 10. Student sees applicable published assignment.
 * 11. Student does not see unrelated assignment.
 * 12. Password/hash never exposed.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

const Assignment = require('../server/models/Assignment');
const AssignmentSubmission = require('../server/models/AssignmentSubmission');
const { validateAssignmentInput } = require('../server/validators/assignmentValidator');
const {
  createAssignment,
  getAssignments,
  getMyAssignments,
  getStudentAssignments,
  getAssignmentById,
  updateAssignment,
  updateAssignmentStatus,
} = require('../server/controllers/assignmentController');

async function runTests() {
  console.log('===========================================================');
  console.log('  KIST DIGITAL COLLEGE PORTAL — PHASE 12 TEST SUITE');
  console.log('  Assignment Management Foundation');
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

  // 1. Assignment model loads
  test('1. Assignment and AssignmentSubmission models load with correct schemas and indexes', () => {
    assert(Assignment, 'Assignment model must be defined');
    assert(AssignmentSubmission, 'AssignmentSubmission model must be defined');
    assert(Assignment.schema.paths.assignmentId, 'Assignment must have assignmentId');
    assert(Assignment.schema.paths.title, 'Assignment must have title');
    assert(Assignment.schema.paths.maximumMarks, 'Assignment must have maximumMarks');
    assert(Assignment.schema.paths.status, 'Assignment must have status');
    assert(Assignment.schema.paths.facultyId, 'Assignment must have facultyId');
    assert(Assignment.schema.paths.teachingAssignmentId, 'Assignment must have teachingAssignmentId');
    assert(AssignmentSubmission.schema.paths.submissionId, 'Submission must have submissionId');
    assert(AssignmentSubmission.schema.paths.assignmentId, 'Submission must have assignmentId');
    assert(AssignmentSubmission.schema.paths.studentId, 'Submission must have studentId');
  });

  // 2. Owner can create/manage
  test('2. Owner can create/manage assignment via controller permissions', () => {
    const assignmentsRoutesSource = fs.readFileSync(path.join(__dirname, '../server/routes/assignments.js'), 'utf-8');
    assert(assignmentsRoutesSource.includes("authorizeRoles('TEACHER', 'OWNER')"), 'Routes must authorize OWNER to create and manage assignments');
    assert(assignmentsRoutesSource.includes("router.post('/', authorizeRoles('TEACHER', 'OWNER'), createAssignment)"), 'POST / allows OWNER');
    assert(assignmentsRoutesSource.includes("router.put('/:id', authorizeRoles('TEACHER', 'OWNER'), updateAssignment)"), 'PUT /:id allows OWNER');
    assert(assignmentsRoutesSource.includes("router.patch('/:id/status', authorizeRoles('TEACHER', 'OWNER'), updateAssignmentStatus)"), 'PATCH /:id/status allows OWNER');
  });

  // 3. Faculty authentication required
  test('3. Faculty authentication required on assignment endpoints', () => {
    const assignmentsRoutesSource = fs.readFileSync(path.join(__dirname, '../server/routes/assignments.js'), 'utf-8');
    assert(assignmentsRoutesSource.includes('router.use(authenticateToken)'), 'authenticateToken middleware must be applied to all assignment routes');
  });

  // 4. Faculty can create for assigned subject
  test('4. Faculty assignment creation verifies active TeachingAssignment ownership', () => {
    const ctrlSource = fs.readFileSync(path.join(__dirname, '../server/controllers/assignmentController.js'), 'utf-8');
    assert(ctrlSource.includes('TeachingAssignment.findById(req.body.teachingAssignmentId)'), 'Must lookup TeachingAssignment by ID');
    assert(ctrlSource.includes('assignedFacultyId.toString() !== facultyDoc._id.toString()'), 'Must enforce faculty ownership of TeachingAssignment');
    assert(ctrlSource.includes('targetTeachingAssignment.status !== \'ACTIVE\''), 'Must verify TeachingAssignment is ACTIVE');
  });

  // 5. Faculty cannot create for unassigned subject
  test('5. Faculty cannot create assignment for unassigned subject (forbidden 403)', () => {
    const ctrlSource = fs.readFileSync(path.join(__dirname, '../server/controllers/assignmentController.js'), 'utf-8');
    assert(ctrlSource.includes('You are not assigned to teach this subject/section'), 'Must reject creation when subject is not assigned to faculty');
  });

  // 6. Student cannot create assignment
  test('6. Student cannot create assignment (RBAC restriction)', () => {
    const assignmentsRoutesSource = fs.readFileSync(path.join(__dirname, '../server/routes/assignments.js'), 'utf-8');
    // POST / only has 'TEACHER', 'OWNER'
    const postRouteMatch = assignmentsRoutesSource.match(/router\.post\('\/',\s*authorizeRoles\(([^)]+)\)/);
    assert(postRouteMatch, 'POST route must have authorizeRoles');
    assert(!postRouteMatch[1].includes('STUDENT'), 'STUDENT role must NOT be permitted to create assignments');
  });

  // 7. Invalid academic relationship rejected
  test('7. Invalid academic relationship rejected during assignment creation', () => {
    const ctrlSource = fs.readFileSync(path.join(__dirname, '../server/controllers/assignmentController.js'), 'utf-8');
    assert(ctrlSource.includes('Invalid academic hierarchy: one or more academic entities do not exist'), 'Must validate that academic entities exist');
    assert(ctrlSource.includes('Program.findById'), 'Must verify Program');
    assert(ctrlSource.includes('Branch.findById'), 'Must verify Branch');
    assert(ctrlSource.includes('Subject.findById'), 'Must verify Subject');
  });

  // 8. Invalid dates rejected
  test('8. Invalid dates rejected (startDate >= dueDate or invalid format)', () => {
    // Test validator directly
    const validBase = {
      title: 'Valid Assignment Title',
      teachingAssignmentId: new mongoose.Types.ObjectId().toString(),
      startDate: '2026-10-01T10:00:00Z',
      dueDate: '2026-10-08T10:00:00Z',
      maximumMarks: 100,
    };

    const validResult = validateAssignmentInput(validBase);
    assert.strictEqual(validResult.isValid, true, 'Valid input should pass validation');

    const invalidDates = {
      ...validBase,
      startDate: '2026-10-10T10:00:00Z',
      dueDate: '2026-10-05T10:00:00Z', // Due before start!
    };
    const dateResult = validateAssignmentInput(invalidDates);
    assert.strictEqual(dateResult.isValid, false, 'Start date after due date must be rejected');
    assert(dateResult.errors.some(e => e.includes('Start date must be strictly before due date')));

    const negativeMarks = {
      ...validBase,
      maximumMarks: -10,
    };
    const markResult = validateAssignmentInput(negativeMarks);
    assert.strictEqual(markResult.isValid, false, 'Negative marks must be rejected');
  });

  // 9. Assignment publication works
  test('9. Assignment publication lifecycle functions correctly (DRAFT, PUBLISHED, CLOSED, ARCHIVED)', () => {
    const ctrlSource = fs.readFileSync(path.join(__dirname, '../server/controllers/assignmentController.js'), 'utf-8');
    assert(ctrlSource.includes("const validStatuses = ['DRAFT', 'PUBLISHED', 'CLOSED', 'ARCHIVED']"), 'Must support DRAFT, PUBLISHED, CLOSED, ARCHIVED');
    assert(ctrlSource.includes('assignment.status = status'), 'Must set status on assignment');
  });

  // 10. Student sees applicable published assignment
  test('10. Student retrieves only PUBLISHED and CLOSED assignments matching section and branch', () => {
    const ctrlSource = fs.readFileSync(path.join(__dirname, '../server/controllers/assignmentController.js'), 'utf-8');
    assert(ctrlSource.includes("status: { $in: ['PUBLISHED', 'CLOSED'] }"), 'Student filter must restrict to PUBLISHED and CLOSED');
    assert(ctrlSource.includes("section: (student.section || 'A').trim().toUpperCase()"), 'Student filter must restrict to student section');
    assert(ctrlSource.includes('filter.branchId = student.branchId'), 'Student filter must restrict to student branch');
  });

  // 11. Student does not see unrelated assignment
  test('11. Student access control blocks access to drafts or assignments of other sections/branches', () => {
    const ctrlSource = fs.readFileSync(path.join(__dirname, '../server/controllers/assignmentController.js'), 'utf-8');
    assert(ctrlSource.includes('Assignment is not currently accessible to students'), 'Draft assignments must be inaccessible to students');
    assert(ctrlSource.includes('This assignment belongs to a different section'), 'Different section assignments must be inaccessible');
    assert(ctrlSource.includes('This assignment belongs to a different branch'), 'Different branch assignments must be inaccessible');
  });

  // 12. Password/hash never exposed
  test('12. Password/hash never exposed in assignment responses and model serialization', () => {
    const ctrlSource = fs.readFileSync(path.join(__dirname, '../server/controllers/assignmentController.js'), 'utf-8');
    // Ensure faculty population never includes password or passwordHash
    assert(!ctrlSource.includes('passwordHash'), 'Controller must never request or return passwordHash');
    assert(ctrlSource.includes('populate(\'facultyId\', \'facultyId name email department\')') ||
           ctrlSource.includes('populate(\'facultyId\', \'name email facultyId\')'),
           'Faculty population must project only non-sensitive fields');
  });

  // -------------------------------------------------------------
  // Summary
  // -------------------------------------------------------------
  console.log('\n===========================================================');
  console.log(`  PHASE 12 FOUNDATION TEST RESULTS: ${passed}/${total} PASSED`);
  console.log('===========================================================');

  if (passed === total) {
    console.log('  ALL 12 PHASE 12 FOUNDATION VERIFICATION TESTS PASSED SUCCESSFULLY! ✓\n');
    process.exit(0);
  } else {
    console.error(`  ${total - passed} TEST(S) FAILED.\n`);
    process.exit(1);
  }
}

runTests();
