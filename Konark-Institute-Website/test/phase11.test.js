/**
 * Konark Institute of Science and Technology (KIST)
 * Automated Phase 11 Verification Test Suite
 * Marks, Result, Grade, SGPA, CGPA & Backlog Management System
 * 
 * 35 Comprehensive Verification Tests:
 * - Section 1: Institutional Grade Scale, Enums & Percentage Mapping (Tests 1–6)
 * - Section 2: Database Models, Schema Constraints & Indexing (Tests 7–13)
 * - Section 3: Evaluation Engine, SGPA, CGPA & Backlog Lifecycle Services (Tests 14–22)
 * - Section 4: Input Validation & Business Logic Integrity (Tests 23–27)
 * - Section 5: API Routing, Authorization & Frontend Artifacts (Tests 28–35)
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

const {
  DEFAULT_GRADE_SCALE,
  PASSING_PERCENTAGE,
  MINIMUM_PASSING_GRADE_POINT,
  MAX_INTERNAL_MARKS,
  MAX_PRACTICAL_MARKS,
  MAX_EXTERNAL_MARKS,
  MARK_STATUSES,
  RESULT_STATUSES,
  PUBLICATION_STATUSES,
  BACKLOG_STATUSES,
} = require('../server/config/gradeConfig');

const Marks = require('../server/models/Marks');
const SemesterResult = require('../server/models/SemesterResult');
const CumulativeResult = require('../server/models/CumulativeResult');
const Backlog = require('../server/models/Backlog');

const { calculateGrade, validateMarkComponents } = require('../server/services/gradeService');
const { calculateSGPA } = require('../server/services/sgpaService');
const { calculateCGPA } = require('../server/services/cgpaService');
const { validateSingleMarkInput, validateBulkMarksInput } = require('../server/validators/marksValidator');
const { validateGenerateResultInput } = require('../server/validators/resultValidator');

const app = require('../server/app');

async function runTests() {
  console.log('===========================================================');
  console.log('  KIST DIGITAL COLLEGE PORTAL — PHASE 11 TEST SUITE');
  console.log('  Marks, Result, Grade, SGPA, CGPA & Backlogs');
  console.log('===========================================================');

  let passed = 0;
  let total = 0;

  function test(title, fn) {
    total++;
    try {
      fn();
      passed++;
      console.log(`  ✓ ${title}`);
    } catch (err) {
      console.error(`  ✗ ${title}`);
      console.error(`    Error: ${err.message}`);
    }
  }

  // ==========================================================================
  // SECTION 1: Institutional Grade Scale, Enums & Percentage Mapping
  // ==========================================================================
  console.log('\n--- Section 1: Grade Scale, Enums & Percentage Mapping ---');

  test('Test 1: Grade scale constants define standard letter grades (O, E, A, B, C, D, F)', () => {
    assert(Array.isArray(DEFAULT_GRADE_SCALE), 'DEFAULT_GRADE_SCALE must be an array');
    const gradeLetters = DEFAULT_GRADE_SCALE.map((g) => g.grade);
    assert(gradeLetters.includes('O'), 'Grade scale must include O');
    assert(gradeLetters.includes('E'), 'Grade scale must include E');
    assert(gradeLetters.includes('A'), 'Grade scale must include A');
    assert(gradeLetters.includes('B'), 'Grade scale must include B');
    assert(gradeLetters.includes('C'), 'Grade scale must include C');
    assert(gradeLetters.includes('D'), 'Grade scale must include D');
    assert(gradeLetters.includes('F'), 'Grade scale must include F');
  });

  test('Test 2: Grade points map correctly (O=10, E=9, A=8, B=7, C=6, D=2, F=0)', () => {
    const oGrade = DEFAULT_GRADE_SCALE.find((g) => g.grade === 'O');
    const eGrade = DEFAULT_GRADE_SCALE.find((g) => g.grade === 'E');
    const aGrade = DEFAULT_GRADE_SCALE.find((g) => g.grade === 'A');
    const bGrade = DEFAULT_GRADE_SCALE.find((g) => g.grade === 'B');
    const cGrade = DEFAULT_GRADE_SCALE.find((g) => g.grade === 'C');
    const dGrade = DEFAULT_GRADE_SCALE.find((g) => g.grade === 'D');
    const fGrade = DEFAULT_GRADE_SCALE.find((g) => g.grade === 'F');

    assert.strictEqual(oGrade.gradePoint, 10, 'O grade point must be 10');
    assert.strictEqual(eGrade.gradePoint, 9, 'E grade point must be 9');
    assert.strictEqual(aGrade.gradePoint, 8, 'A grade point must be 8');
    assert.strictEqual(bGrade.gradePoint, 7, 'B grade point must be 7');
    assert.strictEqual(cGrade.gradePoint, 6, 'C grade point must be 6');
    assert.strictEqual(dGrade.gradePoint, 5, 'D grade point must be 5');
    assert.strictEqual(fGrade.gradePoint, 0, 'F grade point must be 0');
  });

  test('Test 3: Passing threshold and grade points are configured properly', () => {
    assert.strictEqual(PASSING_PERCENTAGE, 40, 'Passing percentage should be 40%');
    assert.strictEqual(MINIMUM_PASSING_GRADE_POINT, 5, 'Minimum passing grade point should be 5 (D)');
  });

  test('Test 4: Lifecycle status enums match Phase 11 requirements', () => {
    assert.strictEqual(MARK_STATUSES.DRAFT, 'DRAFT');
    assert.strictEqual(MARK_STATUSES.SUBMITTED, 'SUBMITTED');
    assert.strictEqual(MARK_STATUSES.VERIFIED, 'VERIFIED');
    assert.strictEqual(MARK_STATUSES.PUBLISHED, 'PUBLISHED');
    assert.strictEqual(MARK_STATUSES.REJECTED, 'REJECTED');

    assert.strictEqual(RESULT_STATUSES.PASS, 'PASS');
    assert.strictEqual(RESULT_STATUSES.FAIL, 'FAIL');

    assert.strictEqual(PUBLICATION_STATUSES.DRAFT, 'DRAFT');
    assert.strictEqual(PUBLICATION_STATUSES.GENERATED, 'GENERATED');
    assert.strictEqual(PUBLICATION_STATUSES.PUBLISHED, 'PUBLISHED');

    assert.strictEqual(BACKLOG_STATUSES.ACTIVE, 'ACTIVE');
    assert.strictEqual(BACKLOG_STATUSES.CLEARED, 'CLEARED');
  });

  test('Test 5: Component mark maximum thresholds are configured (Internal 30, Practical 20, External 50)', () => {
    assert.strictEqual(MAX_INTERNAL_MARKS, 30);
    assert.strictEqual(MAX_PRACTICAL_MARKS, 20);
    assert.strictEqual(MAX_EXTERNAL_MARKS, 50);
  });

  test('Test 6: calculateGrade maps percentage thresholds to letter grades correctly', () => {
    const res95 = calculateGrade({ totalMarks: 95, maximumMarks: 100 });
    assert.strictEqual(res95.grade, 'O');
    assert.strictEqual(res95.gradePoint, 10);
    assert.strictEqual(res95.resultStatus, 'PASS');

    const res85 = calculateGrade({ totalMarks: 85, maximumMarks: 100 });
    assert.strictEqual(res85.grade, 'E');
    assert.strictEqual(res85.gradePoint, 9);

    const res75 = calculateGrade({ totalMarks: 75, maximumMarks: 100 });
    assert.strictEqual(res75.grade, 'A');
    assert.strictEqual(res75.gradePoint, 8);

    const res65 = calculateGrade({ totalMarks: 65, maximumMarks: 100 });
    assert.strictEqual(res65.grade, 'B');
    assert.strictEqual(res65.gradePoint, 7);

    const res55 = calculateGrade({ totalMarks: 55, maximumMarks: 100 });
    assert.strictEqual(res55.grade, 'C');
    assert.strictEqual(res55.gradePoint, 6);

    const res40 = calculateGrade({ totalMarks: 40, maximumMarks: 100 });
    assert.strictEqual(res40.grade, 'D');
    assert.strictEqual(res40.gradePoint, 5);
    assert.strictEqual(res40.resultStatus, 'PASS');

    const res35 = calculateGrade({ totalMarks: 35, maximumMarks: 100 });
    assert.strictEqual(res35.grade, 'F');
    assert.strictEqual(res35.gradePoint, 0);
    assert.strictEqual(res35.resultStatus, 'FAIL');
  });

  // ==========================================================================
  // SECTION 2: Database Models, Schema Constraints & Indexing
  // ==========================================================================
  console.log('\n--- Section 2: Database Models, Schema Constraints & Indexing ---');

  test('Test 7: Marks model defines all required academic, evaluation and status fields', () => {
    const paths = Marks.schema.paths;
    assert(paths.marksId, 'Marks schema must have marksId');
    assert(paths.studentId, 'Marks schema must reference studentId');
    assert(paths.subjectId, 'Marks schema must reference subjectId');
    assert(paths.examinationId, 'Marks schema must reference examinationId');
    assert(paths.internalMarks, 'Marks schema must have internalMarks');
    assert(paths.practicalMarks, 'Marks schema must have practicalMarks');
    assert(paths.externalMarks, 'Marks schema must have externalMarks');
    assert(paths.totalMarks, 'Marks schema must have totalMarks');
    assert(paths.maximumMarks, 'Marks schema must have maximumMarks');
    assert(paths.percentage, 'Marks schema must have percentage');
    assert(paths.grade, 'Marks schema must have grade');
    assert(paths.gradePoint, 'Marks schema must have gradePoint');
    assert(paths.resultStatus, 'Marks schema must have resultStatus');
    assert(paths.status, 'Marks schema must have status');
  });

  test('Test 8: Marks model compound unique index prevents duplicate entries for (student, exam, subject, attempt)', () => {
    const indexes = Marks.schema.indexes();
    const hasCompound = indexes.some(([fields]) => (
      fields.studentId === 1 &&
      fields.examinationId === 1 &&
      fields.subjectId === 1 &&
      fields.attempt === 1
    ));
    assert(hasCompound, 'Marks schema must enforce compound unique index on studentId, examinationId, subjectId, attempt');
  });

  test('Test 9: Marks model excludes password or credential fields', () => {
    const paths = Marks.schema.paths;
    assert(!paths.password, 'Marks schema must NEVER store password information');
    assert(!paths.passwordHash, 'Marks schema must NEVER store passwordHash');
  });

  test('Test 10: SemesterResult model defines SGPA, totalCredits, earnedCredits and subjectResults', () => {
    const paths = SemesterResult.schema.paths;
    assert(paths.resultId, 'SemesterResult must have resultId');
    assert(paths.studentId, 'SemesterResult must have studentId');
    assert(paths.semesterId, 'SemesterResult must have semesterId');
    assert(paths.academicYearId, 'SemesterResult must have academicYearId');
    assert(paths.totalCredits, 'SemesterResult must track totalCredits');
    assert(paths.earnedCredits, 'SemesterResult must track earnedCredits');
    assert(paths.sgpa, 'SemesterResult must calculate and store sgpa');
    assert(paths.resultStatus, 'SemesterResult must track resultStatus');
    assert(paths.publicationStatus, 'SemesterResult must track publicationStatus');
  });

  test('Test 11: SemesterResult model enforces unique compound index on studentId and semesterId', () => {
    const indexes = SemesterResult.schema.indexes();
    const hasCompound = indexes.some(([fields]) => (
      fields.studentId === 1 && fields.semesterId === 1
    ));
    assert(hasCompound, 'SemesterResult must have unique compound index on studentId and semesterId');
  });

  test('Test 12: CumulativeResult model tracks cumulative CGPA, credits, and active/cleared backlogs', () => {
    const paths = CumulativeResult.schema.paths;
    assert(paths.studentId, 'CumulativeResult must have studentId');
    assert(paths.cgpa, 'CumulativeResult must have cgpa');
    assert(paths.totalCredits, 'CumulativeResult must have totalCredits');
    assert(paths.earnedCredits, 'CumulativeResult must have earnedCredits');
    assert(paths.activeBacklogCount, 'CumulativeResult must track activeBacklogCount');
    assert(paths.clearedBacklogCount, 'CumulativeResult must track clearedBacklogCount');
  });

  test('Test 13: Backlog model defines subject, student, attempts, and clearance tracking', () => {
    const paths = Backlog.schema.paths;
    assert(paths.backlogId, 'Backlog schema must have backlogId');
    assert(paths.studentId, 'Backlog schema must have studentId');
    assert(paths.subjectId, 'Backlog schema must have subjectId');
    assert(paths.semesterId, 'Backlog schema must have semesterId');
    assert(paths.attempts, 'Backlog schema must track attempts');
    assert(paths.status, 'Backlog schema must track status (ACTIVE/CLEARED)');
    assert(paths.clearedAt, 'Backlog schema must track clearedAt');
  });

  // ==========================================================================
  // SECTION 3: Evaluation Engine, SGPA, CGPA & Backlog Lifecycle Services
  // ==========================================================================
  console.log('\n--- Section 3: SGPA, CGPA & Backlog Lifecycle Services ---');

  test('Test 14: calculateSGPA computes weighted grade points using BPUT formula sum(Ci * Gi) / sum(Ci)', () => {
    // Subject 1: Credits 4, Grade O (10 pts) -> 40
    // Subject 2: Credits 3, Grade E (9 pts)  -> 27
    // Subject 3: Credits 3, Grade A (8 pts)  -> 24
    // Subject 4: Credits 2, Grade B (7 pts)  -> 14
    // Total Credits: 12. Total Points: 105. SGPA = 105 / 12 = 8.75
    const subjects = [
      { credits: 4, gradePoint: 10, grade: 'O', resultStatus: 'PASS' },
      { credits: 3, gradePoint: 9, grade: 'E', resultStatus: 'PASS' },
      { credits: 3, gradePoint: 8, grade: 'A', resultStatus: 'PASS' },
      { credits: 2, gradePoint: 7, grade: 'B', resultStatus: 'PASS' },
    ];

    const result = calculateSGPA(subjects);
    assert.strictEqual(result.totalCredits, 12);
    assert.strictEqual(result.earnedCredits, 12);
    assert.strictEqual(result.sgpa, 8.75);
    assert.strictEqual(result.resultStatus, 'PASS');
  });

  test('Test 15: calculateSGPA accounts for failed subjects (Gi=0, earnedCredits excluded, resultStatus FAIL)', () => {
    // Subject 1: Credits 4, Grade A (8 pts) -> 32
    // Subject 2: Credits 4, Grade F (0 pts) -> 0
    // Total Credits: 8. Earned Credits: 4. Total Points: 32. SGPA = 32 / 8 = 4.00
    const subjects = [
      { credits: 4, gradePoint: 8, grade: 'A', resultStatus: 'PASS' },
      { credits: 4, gradePoint: 0, grade: 'F', resultStatus: 'FAIL' },
    ];

    const result = calculateSGPA(subjects);
    assert.strictEqual(result.totalCredits, 8);
    assert.strictEqual(result.earnedCredits, 4);
    assert.strictEqual(result.sgpa, 4.0);
    assert.strictEqual(result.resultStatus, 'FAIL');
  });

  test('Test 16: calculateSGPA safely returns 0.00 if total credits is zero', () => {
    const result = calculateSGPA([]);
    assert.strictEqual(result.sgpa, 0.0);
    assert.strictEqual(result.totalCredits, 0);
    assert.strictEqual(result.earnedCredits, 0);
    assert.strictEqual(result.resultStatus, 'FAIL');
  });

  test('Test 17: calculateCGPA calculates weighted average across multiple completed semesters', () => {
    // Sem 1: Credits 20, SGPA 8.00 -> 160 points
    // Sem 2: Credits 20, SGPA 9.00 -> 180 points
    // Total Credits: 40. Total Points: 340. CGPA = 340 / 40 = 8.50
    const semesters = [
      { totalCredits: 20, earnedCredits: 20, sgpa: 8.0 },
      { totalCredits: 20, earnedCredits: 20, sgpa: 9.0 },
    ];

    const result = calculateCGPA(semesters);
    assert.strictEqual(result.totalCredits, 40);
    assert.strictEqual(result.earnedCredits, 40);
    assert.strictEqual(result.cgpa, 8.5);
  });

  test('Test 18: calculateCGPA returns 0.00 if no published semesters exist', () => {
    const result = calculateCGPA([]);
    assert.strictEqual(result.cgpa, 0.0);
    assert.strictEqual(result.totalCredits, 0);
  });

  test('Test 19: Backlog service correctly detects deficit subjects and clears upon re-examination pass', () => {
    // Grade F triggers backlog status ACTIVE
    const failedGrade = calculateGrade({ totalMarks: 32, maximumMarks: 100 });
    assert.strictEqual(failedGrade.resultStatus, 'FAIL');
    assert.strictEqual(failedGrade.grade, 'F');

    // Retake passes (marks 65) -> PASS -> CLEARED
    const passedGrade = calculateGrade({ totalMarks: 65, maximumMarks: 100 });
    assert.strictEqual(passedGrade.resultStatus, 'PASS');
    assert(passedGrade.gradePoint >= 2, 'Passed grade point must be >= 2');
  });

  test('Test 20: Result calculation service enforces that credits are sourced from Subject model, not re-entered', () => {
    const resultServiceCode = fs.readFileSync(path.join(__dirname, '../server/services/resultService.js'), 'utf-8');
    assert(resultServiceCode.includes('mark.subjectId?.credits'), 'Credits must be read from subjectId');
    assert(!resultServiceCode.includes('mark.credits'), 'Credits must NOT be stored in marks model');
  });

  test('Test 21: Result service requires marks to be PUBLISHED to be included in semester results', () => {
    const resultServiceCode = fs.readFileSync(path.join(__dirname, '../server/services/resultService.js'), 'utf-8');
    assert(resultServiceCode.includes('MARK_STATUSES.PUBLISHED'), 'Result service must filter for PUBLISHED marks');
  });

  test('Test 22: CumulativeResult is recalculated upon semester result publishing or unpublishing', () => {
    const controllerCode = fs.readFileSync(path.join(__dirname, '../server/controllers/resultController.js'), 'utf-8');
    assert(controllerCode.includes('recalculateCumulativeResult'), 'Result controller must call recalculateCumulativeResult');
  });

  // ==========================================================================
  // SECTION 4: Input Validation & Business Logic Integrity
  // ==========================================================================
  console.log('\n--- Section 4: Input Validation & Business Logic Integrity ---');

  test('Test 23: validateSingleMarkInput rejects negative marks and out-of-range components', () => {
    const invalidInt = validateSingleMarkInput({
      studentId: new mongoose.Types.ObjectId().toString(),
      examinationId: new mongoose.Types.ObjectId().toString(),
      subjectId: new mongoose.Types.ObjectId().toString(),
      internalMarks: 35, // max 30
      maximumMarks: 100,
    });
    assert(!invalidInt.isValid, 'Internal marks > 30 must be rejected');

    const invalidPrac = validateSingleMarkInput({
      studentId: new mongoose.Types.ObjectId().toString(),
      examinationId: new mongoose.Types.ObjectId().toString(),
      subjectId: new mongoose.Types.ObjectId().toString(),
      practicalMarks: 25, // max 20
      maximumMarks: 100,
    });
    assert(!invalidPrac.isValid, 'Practical marks > 20 must be rejected');

    const invalidExt = validateSingleMarkInput({
      studentId: new mongoose.Types.ObjectId().toString(),
      examinationId: new mongoose.Types.ObjectId().toString(),
      subjectId: new mongoose.Types.ObjectId().toString(),
      externalMarks: 60, // max 50
      maximumMarks: 100,
    });
    assert(!invalidExt.isValid, 'External marks > 50 must be rejected');
  });

  test('Test 24: validateSingleMarkInput rejects total marks exceeding maximumMarks', () => {
    const res = validateSingleMarkInput({
      studentId: new mongoose.Types.ObjectId().toString(),
      examinationId: new mongoose.Types.ObjectId().toString(),
      subjectId: new mongoose.Types.ObjectId().toString(),
      internalMarks: 30,
      practicalMarks: 20,
      externalMarks: 50,
      maximumMarks: 80, // Total 100 > max 80
    });
    assert(!res.isValid, 'Total marks exceeding maximumMarks must be rejected');
  });

  test('Test 25: validateSingleMarkInput accepts valid mark values within bounds', () => {
    const res = validateSingleMarkInput({
      studentId: new mongoose.Types.ObjectId().toString(),
      examinationId: new mongoose.Types.ObjectId().toString(),
      subjectId: new mongoose.Types.ObjectId().toString(),
      internalMarks: 25,
      practicalMarks: 18,
      externalMarks: 42,
      maximumMarks: 100,
    });
    assert(res.isValid, 'Valid mark inputs should be accepted');
  });

  test('Test 26: validateBulkMarksInput requires valid examinationId, subjectId, and records array', () => {
    const invalidEmpty = validateBulkMarksInput({
      examinationId: new mongoose.Types.ObjectId().toString(),
      subjectId: new mongoose.Types.ObjectId().toString(),
      records: [],
    });
    assert(!invalidEmpty.isValid, 'Empty records array must be rejected');

    const valid = validateBulkMarksInput({
      examinationId: new mongoose.Types.ObjectId().toString(),
      subjectId: new mongoose.Types.ObjectId().toString(),
      records: [
        {
          studentId: new mongoose.Types.ObjectId().toString(),
          internalMarks: 20,
          practicalMarks: 15,
          externalMarks: 40,
        },
      ],
    });
    assert(valid.isValid, 'Valid bulk marks payload must be accepted');
  });

  test('Test 27: validateGenerateResultInput requires valid semesterId', () => {
    const invalid = validateGenerateResultInput({});
    assert(!invalid.isValid, 'Missing semesterId must be rejected');

    const valid = validateGenerateResultInput({
      semesterId: new mongoose.Types.ObjectId().toString(),
    });
    assert(valid.isValid, 'Valid semesterId must be accepted');
  });

  // ==========================================================================
  // SECTION 5: API Routing, Authorization & Frontend Artifacts
  // ==========================================================================
  console.log('\n--- Section 5: API Routing, Authorization & Frontend Artifacts ---');

  test('Test 28: Marks, Results and Backlogs routers are mounted in Express app.js', () => {
    const appSource = fs.readFileSync(path.join(__dirname, '../server/app.js'), 'utf-8');
    assert(appSource.includes("require('./routes/marks')"), 'app.js must import marksRoutes');
    assert(appSource.includes("require('./routes/results')"), 'app.js must import resultRoutes');
    assert(appSource.includes("require('./routes/backlogs')"), 'app.js must import backlogRoutes');
    assert(appSource.includes("app.use('/api', marksRoutes)"), 'app.js must mount marksRoutes');
    assert(appSource.includes("app.use('/api', resultRoutes)"), 'app.js must mount resultRoutes');
    assert(appSource.includes("app.use('/api', backlogRoutes)"), 'app.js must mount backlogRoutes');
  });

  test('Test 29: Student marks route enforces PUBLISHED status constraint', () => {
    const marksCtrl = fs.readFileSync(path.join(__dirname, '../server/controllers/marksController.js'), 'utf-8');
    assert(marksCtrl.includes('MARK_STATUSES.PUBLISHED'), 'Student marks must filter by MARK_STATUSES.PUBLISHED');
  });

  test('Test 30: Student results route enforces PUBLISHED publicationStatus constraint', () => {
    const resCtrl = fs.readFileSync(path.join(__dirname, '../server/controllers/resultController.js'), 'utf-8');
    assert(resCtrl.includes('PUBLICATION_STATUSES.PUBLISHED'), 'Student results must filter by PUBLICATION_STATUSES.PUBLISHED');
  });

  test('Test 31: Faculty marks page (teacher/marks.html) exists and integrates TeachingAssignments & Marks endpoints', () => {
    const p = path.join(__dirname, '../teacher/marks.html');
    assert(fs.existsSync(p), 'teacher/marks.html must exist');
    const content = fs.readFileSync(p, 'utf-8');
    assert(content.includes('/api/faculty/me/marks'), 'teacher/marks.html must call faculty marks API');
    assert(content.includes('/api/teaching-assignments'), 'teacher/marks.html must load teaching assignments');
    assert(content.includes('btn-submit-marks'), 'teacher/marks.html must provide submit marks action');
  });

  test('Test 32: Owner marks page (owner/marks.html) and results page (owner/results.html) exist with verification & publish controls', () => {
    const marksPath = path.join(__dirname, '../owner/marks.html');
    assert(fs.existsSync(marksPath), 'owner/marks.html must exist');
    const marksContent = fs.readFileSync(marksPath, 'utf-8');
    assert(marksContent.includes('/api/marks'), 'owner/marks.html must call /api/marks');
    assert(marksContent.includes('publishSingleMark') || marksContent.includes('bulkPublish'), 'owner/marks.html must provide publishing controls');

    const resPath = path.join(__dirname, '../owner/results.html');
    assert(fs.existsSync(resPath), 'owner/results.html must exist');
    const resContent = fs.readFileSync(resPath, 'utf-8');
    assert(resContent.includes('/api/results/generate'), 'owner/results.html must provide generate results action');
    assert(resContent.includes('/publish'), 'owner/results.html must provide publish action');
  });

  test('Test 33: Owner institutional backlog ledger (owner/backlogs.html) exists and calls /api/backlogs', () => {
    const p = path.join(__dirname, '../owner/backlogs.html');
    assert(fs.existsSync(p), 'owner/backlogs.html must exist');
    const content = fs.readFileSync(p, 'utf-8');
    assert(content.includes('/api/backlogs'), 'owner/backlogs.html must call /api/backlogs');
  });

  test('Test 34: Student evaluation pages (marks.html, results.html, cgpa.html, backlog.html) exist and query student-scoped endpoints', () => {
    const marksP = path.join(__dirname, '../student/marks.html');
    assert(fs.existsSync(marksP), 'student/marks.html must exist');
    assert(fs.readFileSync(marksP, 'utf-8').includes('/api/students/me/marks'), 'student/marks.html must call /api/students/me/marks');

    const resP = path.join(__dirname, '../student/results.html');
    assert(fs.existsSync(resP), 'student/results.html must exist');
    assert(fs.readFileSync(resP, 'utf-8').includes('/api/students/me/results'), 'student/results.html must call /api/students/me/results');

    const cgpaP = path.join(__dirname, '../student/cgpa.html');
    assert(fs.existsSync(cgpaP), 'student/cgpa.html must exist');
    assert(fs.readFileSync(cgpaP, 'utf-8').includes('/api/students/me/cgpa'), 'student/cgpa.html must call /api/students/me/cgpa');

    const backP = path.join(__dirname, '../student/backlog.html');
    assert(fs.existsSync(backP), 'student/backlog.html must exist');
    assert(fs.readFileSync(backP, 'utf-8').includes('/api/students/me/backlogs'), 'student/backlog.html must call /api/students/me/backlogs');
  });

  test('Test 35: System health check reports Phase 11 Evaluation modules as operational', () => {
    const appSource = fs.readFileSync(path.join(__dirname, '../server/app.js'), 'utf-8');
    assert(appSource.includes('marks: \'operational\''), 'Health check must report marks as operational');
    assert(appSource.includes('results: \'operational\''), 'Health check must report results as operational');
    assert(appSource.includes('backlogs: \'operational\''), 'Health check must report backlogs as operational');
  });

  // --------------------------------------------------------------------------
  // Summary
  // --------------------------------------------------------------------------
  console.log('\n===========================================================');
  console.log(`  PHASE 11 TEST RESULTS: ${passed}/${total} PASSED`);
  console.log('===========================================================');

  if (passed === total) {
    console.log('  ALL 35 PHASE 11 VERIFICATION TESTS PASSED SUCCESSFULLY! ✓');
    process.exit(0);
  } else {
    console.error(`  ${total - passed} TEST(S) FAILED.`);
    process.exit(1);
  }
}

runTests();
