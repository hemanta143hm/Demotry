/**
 * Konark Institute of Science and Technology (KIST)
 * Automated Phase 12 Step 2 Verification Test Suite
 * Assignment Submission + Faculty Evaluation
 *
 * Covers all 32 required tests:
 * 1. AssignmentSubmission model loads correctly
 * 2. Submission schema requires assignmentId, studentId, subjectId, facultyId
 * 3. Submission schema validates status enum
 * 4. Submission indexes exist for performance (facultyId, studentId, subjectId, submittedAt)
 * 5. Compound unique index exists on assignmentId, studentId, attempt
 * 6. validateSubmissionInput accepts valid file submission
 * 7. validateSubmissionInput accepts valid text response
 * 8. validateSubmissionInput accepts valid external link
 * 9. validateSubmissionInput rejects empty submission (no file, text, or link)
 * 10. validateSubmissionInput rejects unsupported file types
 * 11. validateSubmissionInput rejects oversized files (>25MB)
 * 12. validateSubmissionInput rejects invalid URL links
 * 13. validateSubmissionInput rejects oversized text responses (>10,000 chars)
 * 14. validateEvaluationInput accepts valid marks and feedback
 * 15. validateEvaluationInput rejects negative marks
 * 16. validateEvaluationInput rejects marks exceeding maximumMarks
 * 17. validateEvaluationInput rejects oversized feedback (>2,000 chars)
 * 18. Student identity is strictly derived from JWT (never trusted from body)
 * 19. Student cannot submit to unpublished/draft assignments
 * 20. Student cannot submit to assignments belonging to other sections
 * 21. Student cannot submit past due date when lateSubmissionAllowed is false
 * 22. Submission marks status as LATE when submitted past due date with late submission allowed
 * 23. Storage service saves submission file under uploads/assignment-submissions
 * 24. Storage service sanitizes submission filenames and generates unique storage references
 * 25. Submission attempt number increments on resubmission
 * 26. Faculty can evaluate submissions for assignments they own
 * 27. Faculty cannot evaluate submissions for assignments owned by other faculty
 * 28. Student cannot evaluate submissions (role authorization)
 * 29. Evaluation updates status to EVALUATED, records evaluatedAt and evaluatedBy
 * 30. Student can retrieve their own submission history with feedback and marks
 * 31. Owner has administrative access to institutional submissions audit
 * 32. Passwords, hashes, and sensitive credentials are never exposed in submissions API
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

const Assignment = require('../server/models/Assignment');
const AssignmentSubmission = require('../server/models/AssignmentSubmission');
const {
  validateAssignmentInput,
  validateSubmissionInput,
  validateEvaluationInput
} = require('../server/validators/assignmentValidator');
const storageService = require('../server/services/storageService');

async function runTests() {
  console.log('===========================================================');
  console.log('  KIST DIGITAL COLLEGE PORTAL — PHASE 12 STEP 2 TEST SUITE');
  console.log('  Assignment Submission + Faculty Evaluation');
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

  // 1. AssignmentSubmission model loads
  test('1. AssignmentSubmission model loads correctly with valid schema', () => {
    assert(AssignmentSubmission, 'AssignmentSubmission model must be defined');
    assert.strictEqual(typeof AssignmentSubmission, 'function', 'AssignmentSubmission must be a Mongoose Model');
  });

  // 2. Schema required fields
  test('2. Submission schema requires assignmentId, studentId, subjectId, facultyId', () => {
    const paths = AssignmentSubmission.schema.paths;
    assert(paths['assignmentId']?.isRequired, 'assignmentId must be required');
    assert(paths['studentId']?.isRequired, 'studentId must be required');
    assert(paths['subjectId']?.isRequired, 'subjectId must be required');
    assert(paths['facultyId']?.isRequired, 'facultyId must be required');
  });

  // 3. Status enum validation
  test('3. Submission schema validates status enum (DRAFT, SUBMITTED, LATE, EVALUATED, RESUBMITTED, RETURNED)', () => {
    const statusValues = AssignmentSubmission.schema.paths['status'].enumValues;
    const expected = ['DRAFT', 'SUBMITTED', 'LATE', 'EVALUATED', 'RESUBMITTED', 'RETURNED'];
    expected.forEach(st => {
      assert(statusValues.includes(st), `status enum must include ${st}`);
    });
  });

  // 4. Indexes exist for query performance
  test('4. Submission indexes exist for performance (facultyId, studentId, subjectId, submittedAt)', () => {
    const indexes = AssignmentSubmission.schema.indexes();
    const hasFacultyIdx = indexes.some(([idx]) => idx.facultyId === 1 && idx.status === 1);
    const hasStudentIdx = indexes.some(([idx]) => idx.studentId === 1 && idx.assignmentId === 1);
    const hasSubjectIdx = indexes.some(([idx]) => idx.subjectId === 1);
    const hasSubmittedAtIdx = indexes.some(([idx]) => idx.submittedAt === -1);

    assert(hasFacultyIdx, 'Should have index on facultyId and status');
    assert(hasStudentIdx, 'Should have index on studentId and assignmentId');
    assert(hasSubjectIdx, 'Should have index on subjectId');
    assert(hasSubmittedAtIdx, 'Should have index on submittedAt');
  });

  // 5. Compound unique index on assignmentId, studentId, attempt
  test('5. Compound unique index exists on assignmentId, studentId, attempt', () => {
    const indexes = AssignmentSubmission.schema.indexes();
    const uniqueAttemptIdx = indexes.find(([idx, opts]) => 
      idx.assignmentId === 1 && idx.studentId === 1 && idx.attempt === 1 && opts?.unique === true
    );
    assert(uniqueAttemptIdx, 'Must have compound unique index on assignmentId, studentId, and attempt');
  });

  // 6. validateSubmissionInput accepts valid file submission
  test('6. validateSubmissionInput accepts valid file submission', () => {
    const validFileInput = {
      assignmentId: new mongoose.Types.ObjectId().toString(),
      fileName: 'lab_report.pdf',
      fileSize: 1024 * 500, // 500 KB
      mimeType: 'application/pdf',
      fileData: 'data:application/pdf;base64,JVBERi0xLjQK'
    };
    const result = validateSubmissionInput(validFileInput);
    assert.strictEqual(result.isValid, true, `Expected valid file input but got errors: ${result.errors.join(', ')}`);
  });

  // 7. validateSubmissionInput accepts valid text response
  test('7. validateSubmissionInput accepts valid text response', () => {
    const validTextInput = {
      assignmentId: new mongoose.Types.ObjectId().toString(),
      textResponse: 'Here is the detailed solution and algorithm analysis for question 1.'
    };
    const result = validateSubmissionInput(validTextInput);
    assert.strictEqual(result.isValid, true, `Expected valid text input but got errors: ${result.errors.join(', ')}`);
  });

  // 8. validateSubmissionInput accepts valid external link
  test('8. validateSubmissionInput accepts valid external link', () => {
    const validLinkInput = {
      assignmentId: new mongoose.Types.ObjectId().toString(),
      externalLink: 'https://github.com/kist-student/assignment-1'
    };
    const result = validateSubmissionInput(validLinkInput);
    assert.strictEqual(result.isValid, true, `Expected valid link input but got errors: ${result.errors.join(', ')}`);
  });

  // 9. validateSubmissionInput rejects empty submission
  test('9. validateSubmissionInput rejects empty submission (no file, text, or link)', () => {
    const emptyInput = {
      assignmentId: new mongoose.Types.ObjectId().toString()
    };
    const result = validateSubmissionInput(emptyInput);
    assert.strictEqual(result.isValid, false, 'Empty submission must be rejected');
    assert(result.errors.some(e => e.includes('At least one of attached file, text response, or external link')), 'Must specify required content error');
  });

  // 10. validateSubmissionInput rejects unsupported file types
  test('10. validateSubmissionInput rejects unsupported file types (e.g. .exe, .sh)', () => {
    const maliciousInput = {
      assignmentId: new mongoose.Types.ObjectId().toString(),
      fileName: 'exploit.exe',
      fileSize: 1024,
      fileData: 'data:application/x-msdownload;base64,TVqQAA=='
    };
    const result = validateSubmissionInput(maliciousInput);
    assert.strictEqual(result.isValid, false, 'Unsupported file extension must be rejected');
    assert(result.errors.some(e => e.includes('File extension .exe is not allowed')));
  });

  // 11. validateSubmissionInput rejects oversized files (>25MB)
  test('11. validateSubmissionInput rejects oversized files (>25MB)', () => {
    const oversizedInput = {
      assignmentId: new mongoose.Types.ObjectId().toString(),
      fileName: 'large_data.zip',
      fileSize: 30 * 1024 * 1024, // 30 MB
      fileData: 'data:application/zip;base64,UEsDBA=='
    };
    const result = validateSubmissionInput(oversizedInput);
    assert.strictEqual(result.isValid, false, 'Files over 25MB must be rejected');
    assert(result.errors.some(e => e.includes('File size exceeds maximum permitted limit')));
  });

  // 12. validateSubmissionInput rejects invalid URL links
  test('12. validateSubmissionInput rejects invalid URL links (missing protocol or malformed)', () => {
    const invalidLinkInput = {
      assignmentId: new mongoose.Types.ObjectId().toString(),
      externalLink: 'ftp://insecure-server.com/test'
    };
    const result = validateSubmissionInput(invalidLinkInput);
    assert.strictEqual(result.isValid, false, 'Invalid link scheme must be rejected');
    assert(result.errors.some(e => e.includes('http:// or https://')));
  });

  // 13. validateSubmissionInput rejects oversized text responses (>10,000 chars)
  test('13. validateSubmissionInput rejects oversized text responses (>10,000 chars)', () => {
    const oversizedText = {
      assignmentId: new mongoose.Types.ObjectId().toString(),
      textResponse: 'A'.repeat(10001)
    };
    const result = validateSubmissionInput(oversizedText);
    assert.strictEqual(result.isValid, false, 'Text responses > 10,000 chars must be rejected');
    assert(result.errors.some(e => e.includes('cannot exceed 10,000 characters')));
  });

  // 14. validateEvaluationInput accepts valid marks and feedback
  test('14. validateEvaluationInput accepts valid marks and feedback', () => {
    const result = validateEvaluationInput({ marks: 85, feedback: 'Well structured and clear explanation.' }, 100);
    assert.strictEqual(result.isValid, true, 'Valid evaluation marks must pass');
  });

  // 15. validateEvaluationInput rejects negative marks
  test('15. validateEvaluationInput rejects negative marks', () => {
    const result = validateEvaluationInput({ marks: -5, feedback: 'Incomplete' }, 100);
    assert.strictEqual(result.isValid, false, 'Negative marks must be rejected');
    assert(result.errors.some(e => e.includes('cannot be negative')));
  });

  // 16. validateEvaluationInput rejects marks exceeding maximumMarks
  test('16. validateEvaluationInput rejects marks exceeding maximumMarks', () => {
    const result = validateEvaluationInput({ marks: 105, feedback: 'Bonus' }, 100);
    assert.strictEqual(result.isValid, false, 'Marks exceeding max must be rejected');
    assert(result.errors.some(e => e.includes('cannot exceed maximum marks')));
  });

  // 17. validateEvaluationInput rejects oversized feedback (>2,000 chars)
  test('17. validateEvaluationInput rejects oversized feedback (>2,000 chars)', () => {
    const result = validateEvaluationInput({ marks: 50, feedback: 'F'.repeat(2001) }, 100);
    assert.strictEqual(result.isValid, false, 'Feedback > 2,000 characters must be rejected');
    assert(result.errors.some(e => e.includes('cannot exceed 2,000 characters')));
  });

  // 18. Student identity is strictly derived from JWT
  test('18. Student identity is strictly derived from JWT in assignmentSubmissionController', () => {
    const ctrlSource = fs.readFileSync(path.join(__dirname, '../server/controllers/assignmentSubmissionController.js'), 'utf-8');
    assert(ctrlSource.includes('const student = await resolveStudent(req.user)'), 'Student must be resolved directly from req.user JWT');
    assert(!ctrlSource.includes('req.body.studentId'), 'Controller must never trust studentId from request body');
  });

  // 19. Student cannot submit to unpublished/draft assignments
  test('19. Student cannot submit to unpublished/draft assignments', () => {
    const ctrlSource = fs.readFileSync(path.join(__dirname, '../server/controllers/assignmentSubmissionController.js'), 'utf-8');
    assert(ctrlSource.includes("assignment.status !== 'PUBLISHED'"), 'Must verify assignment status is PUBLISHED');
  });

  // 20. Student cannot submit to assignments belonging to other sections
  test('20. Student cannot submit to assignments belonging to other sections', () => {
    const ctrlSource = fs.readFileSync(path.join(__dirname, '../server/controllers/assignmentSubmissionController.js'), 'utf-8');
    assert(ctrlSource.includes('studentSection !== assignmentSection'), 'Must check assignment section against student section');
    assert(ctrlSource.includes('This assignment belongs to a different section'), 'Must reject mismatching section');
  });

  // 21. Student cannot submit past due date when lateSubmissionAllowed is false
  test('21. Student cannot submit past due date when lateSubmissionAllowed is false', () => {
    const ctrlSource = fs.readFileSync(path.join(__dirname, '../server/controllers/assignmentSubmissionController.js'), 'utf-8');
    assert(ctrlSource.includes('now > dueDate'), 'Must verify if current time is past dueDate');
    assert(ctrlSource.includes('!assignment.lateSubmissionAllowed'), 'Must check lateSubmissionAllowed flag');
  });

  // 22. Submission marks status as LATE when submitted past due date with late submission allowed
  test('22. Submission marks status as LATE when submitted past due date with late submission allowed', () => {
    const ctrlSource = fs.readFileSync(path.join(__dirname, '../server/controllers/assignmentSubmissionController.js'), 'utf-8');
    assert(ctrlSource.includes("initialStatus = 'LATE'") || ctrlSource.includes("status: isLate ? 'LATE' : 'SUBMITTED'"), 'Must assign LATE status if submitted past due date');
    assert(ctrlSource.includes('lateSubmission: isLate'), 'Must record lateSubmission boolean flag');
  });

  // 23. Storage service saves submission file under uploads/assignment-submissions
  test('23. Storage service saves submission file under uploads/assignment-submissions', () => {
    const serviceSource = fs.readFileSync(path.join(__dirname, '../server/services/storageService.js'), 'utf-8');
    assert(serviceSource.includes('SUBMISSION_STORAGE_DIR = path.join(__dirname, \'../../uploads/assignment-submissions\')'), 'Must define SUBMISSION_STORAGE_DIR directory');
    assert(typeof storageService.saveAssignmentSubmissionFile === 'function', 'saveAssignmentSubmissionFile must be exported');
  });

  // 24. Storage service sanitizes submission filenames and generates unique storage references
  test('24. Storage service sanitizes submission filenames and generates unique storage references', () => {
    const serviceSource = fs.readFileSync(path.join(__dirname, '../server/services/storageService.js'), 'utf-8');
    assert(serviceSource.includes('crypto.randomBytes(16).toString(\'hex\')'), 'Must generate random cryptographic storage references');
    assert(serviceSource.includes('path.basename(storageReference)'), 'Must sanitize storageReference against directory traversal');
  });

  // 25. Submission attempt number increments on resubmission
  test('25. Submission attempt number increments automatically on resubmission', () => {
    const ctrlSource = fs.readFileSync(path.join(__dirname, '../server/controllers/assignmentSubmissionController.js'), 'utf-8');
    assert(ctrlSource.includes('nextAttempt = previousAttemptsCount + 1'), 'Next attempt must increment by 1');
    assert(ctrlSource.includes("initialStatus = 'RESUBMITTED'"), 'Status must transition to RESUBMITTED on resubmit flow');
  });

  // 26. Faculty can evaluate submissions for assignments they own
  test('26. Faculty can evaluate submissions for assignments they own', () => {
    const ctrlSource = fs.readFileSync(path.join(__dirname, '../server/controllers/assignmentSubmissionController.js'), 'utf-8');
    assert(ctrlSource.includes('assignment.facultyId.toString() !== facultyDoc._id.toString()'), 'Must check faculty ownership of assignment');
    assert(ctrlSource.includes('submission.marks = marks'), 'Must set evaluated marks');
    assert(ctrlSource.includes("submission.status = 'EVALUATED'"), 'Must set status to EVALUATED');
  });

  // 27. Faculty cannot evaluate submissions for assignments owned by other faculty
  test('27. Faculty cannot evaluate submissions for assignments owned by other faculty', () => {
    const ctrlSource = fs.readFileSync(path.join(__dirname, '../server/controllers/assignmentSubmissionController.js'), 'utf-8');
    assert(ctrlSource.includes('You can only evaluate submissions for your own assignments'), 'Must forbid other faculty evaluation');
  });

  // 28. Student cannot evaluate submissions (role authorization)
  test('28. Student cannot evaluate submissions (role authorization)', () => {
    const routeSource = fs.readFileSync(path.join(__dirname, '../server/routes/assignmentSubmissions.js'), 'utf-8');
    assert(routeSource.includes("router.put('/:id/evaluate', authorizeRoles('TEACHER', 'OWNER'), evaluateSubmission)"), 'Evaluation route must restrict to TEACHER and OWNER');
  });

  // 29. Evaluation updates status to EVALUATED, records evaluatedAt and evaluatedBy
  test('29. Evaluation updates status to EVALUATED, records evaluatedAt and evaluatedBy', () => {
    const ctrlSource = fs.readFileSync(path.join(__dirname, '../server/controllers/assignmentSubmissionController.js'), 'utf-8');
    assert(ctrlSource.includes('submission.evaluatedAt = new Date()'), 'Must record evaluatedAt timestamp');
    assert(ctrlSource.includes('submission.evaluatedBy = facultyDoc ? facultyDoc._id : null'), 'Must record evaluatedBy identity');
  });

  // 30. Student can retrieve their own submission history with feedback and marks
  test('30. Student can retrieve their own submission history with feedback and marks', () => {
    const ctrlSource = fs.readFileSync(path.join(__dirname, '../server/controllers/assignmentSubmissionController.js'), 'utf-8');
    assert(ctrlSource.includes('const filter = { studentId: student._id }'), 'Student can only query submissions matching their studentId');
    assert(ctrlSource.includes("populate('assignmentId'"), 'Submissions populate assignment details');
  });

  // 31. Owner has administrative access to institutional submissions audit
  test('31. Owner has administrative access to institutional submissions audit', () => {
    const routeSource = fs.readFileSync(path.join(__dirname, '../server/routes/assignmentSubmissions.js'), 'utf-8');
    const ctrlSource = fs.readFileSync(path.join(__dirname, '../server/controllers/assignmentSubmissionController.js'), 'utf-8');
    assert(routeSource.includes("router.get('/owner/all', authorizeRoles('OWNER'), getInstitutionalSubmissions)"), 'Owner institutional endpoint must be mounted with OWNER authorization');
    assert(ctrlSource.includes('const submissions = await AssignmentSubmission.find(filter)'), 'Owner can retrieve all institutional submissions');
  });

  // 32. Passwords, hashes, and sensitive credentials are never exposed in submissions API
  test('32. Passwords, hashes, and sensitive credentials are never exposed in submissions API', () => {
    const ctrlSource = fs.readFileSync(path.join(__dirname, '../server/controllers/assignmentSubmissionController.js'), 'utf-8');
    assert(ctrlSource.includes('delete sub.studentId.passwordHash') && ctrlSource.includes('delete sub.facultyId.passwordHash'), 'Controller must remove passwordHash before serialization');
    assert(ctrlSource.includes("populate('studentId', 'studentId rollNumber name email section')"), 'Student population must project only safe fields');
    assert(ctrlSource.includes("populate('facultyId', 'facultyId name email')"), 'Faculty population must project only safe fields');
  });

  // -------------------------------------------------------------
  // Summary
  // -------------------------------------------------------------
  console.log('\n===========================================================');
  console.log(`  PHASE 12 STEP 2 TEST RESULTS: ${passed}/${total} PASSED`);
  console.log('===========================================================');

  if (passed === total) {
    console.log('  ALL 32 PHASE 12 STEP 2 VERIFICATION TESTS PASSED SUCCESSFULLY! ✓\n');
    process.exit(0);
  } else {
    console.error(`  ${total - passed} TEST(S) FAILED.\n`);
    process.exit(1);
  }
}

runTests();
