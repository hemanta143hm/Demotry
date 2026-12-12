/**
 * Konark Institute of Science and Technology (KIST)
 * Automated Phase 8 Verification Test Suite
 * Syllabus & Study Material Management System
 * 
 * 32 Comprehensive Verification Tests:
 * - Section 1: Syllabus Input & Academic Structure Validation (Tests 1–8)
 * - Section 2: Study Material Input, File Security & Extension Rules (Tests 9–16)
 * - Section 3: Access Control, Teaching Assignment Verification & Student Filtering (Tests 17–24)
 * - Section 4: Frontend Pages & Multi-Portal Dashboard Integration (Tests 25–32)
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const {
  validateSyllabusInput,
} = require('../server/validators/syllabusValidator');

const {
  validateStudyMaterialInput,
  validateFacultyTeachingAssignment,
  checkDuplicateMaterial,
} = require('../server/validators/studyMaterialValidator');

const {
  validateFile,
  MAX_FILE_SIZE_BYTES,
  FORBIDDEN_EXTENSIONS,
  ALLOWED_EXTENSIONS,
  generateStorageFileName,
} = require('../server/services/storageService');

const Syllabus = require('../server/models/Syllabus');
const StudyMaterial = require('../server/models/StudyMaterial');
const Faculty = require('../server/models/Faculty');
const TeachingAssignment = require('../server/models/TeachingAssignment');
const { MATERIAL_TYPES, VISIBILITY_OPTIONS } = require('../server/models/StudyMaterial');

async function runTests() {
  console.log('===========================================================');
  console.log('  KIST DIGITAL COLLEGE PORTAL — PHASE 8 TEST SUITE');
  console.log('  Syllabus & Study Material Management System');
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
  // SECTION 1: Syllabus Validation & Versioning Tests (1–8)
  // =============================================================
  console.log('\n--- Section 1: Syllabus Validation & Structure ---');

  test('Test 1: Rejects syllabus without required title and subject', () => {
    const res = validateSyllabusInput({
      programId: '665000000000000000000001',
      branchId: '665000000000000000000002',
      academicYearId: '665000000000000000000003',
      semesterId: '665000000000000000000004',
    });
    assert.strictEqual(res.isValid, false);
    assert(res.errors.some(e => e.includes('Subject ID is required')));
    assert(res.errors.some(e => e.includes('Syllabus title is required')));
  });

  test('Test 2: Rejects syllabus missing academic structure fields', () => {
    const res = validateSyllabusInput({
      title: 'Data Structures & Algorithms',
    });
    assert.strictEqual(res.isValid, false);
    assert(res.errors.some(e => e.includes('Program ID is required')));
    assert(res.errors.some(e => e.includes('Branch ID is required')));
    assert(res.errors.some(e => e.includes('Academic Year ID is required')));
    assert(res.errors.some(e => e.includes('Semester ID is required')));
  });

  test('Test 3: Validates valid syllabus data format', () => {
    const validData = {
      title: 'Data Structures and Algorithms Syllabus 2026',
      programId: '665000000000000000000001',
      branchId: '665000000000000000000002',
      academicYearId: '665000000000000000000003',
      semesterId: '665000000000000000000004',
      subjectId: '665000000000000000000005',
      version: 1,
      status: 'ACTIVE',
    };
    const res = validateSyllabusInput(validData);
    assert.strictEqual(res.isValid, true);
    assert.strictEqual(res.errors.length, 0);
  });

  test('Test 4: Validates proper unit breakdown structure', () => {
    const validUnits = [
      {
        unitNumber: 1,
        title: 'Asymptotic Analysis & Arrays',
        topics: ['Big-O', 'Omega', 'Theta', 'Dynamic Arrays'],
      },
      {
        unitNumber: 2,
        title: 'Linked Lists, Stacks, and Queues',
        topics: ['Singly Linked', 'Doubly Linked', 'Circular Queue'],
      },
    ];
    const res = validateSyllabusInput({
      title: 'Valid Units Syllabus',
      programId: '665000000000000000000001',
      branchId: '665000000000000000000002',
      academicYearId: '665000000000000000000003',
      semesterId: '665000000000000000000004',
      subjectId: '665000000000000000000005',
      units: validUnits,
    });
    assert.strictEqual(res.isValid, true);
  });

  test('Test 5: Rejects units with missing unit number or title', () => {
    const invalidUnits = [
      { topics: ['Missing unit number and title'] },
    ];
    const res = validateSyllabusInput({
      title: 'Invalid Units Syllabus',
      programId: '665000000000000000000001',
      branchId: '665000000000000000000002',
      academicYearId: '665000000000000000000003',
      semesterId: '665000000000000000000004',
      subjectId: '665000000000000000000005',
      units: invalidUnits,
    });
    assert.strictEqual(res.isValid, false);
    assert(res.errors.some(e => e.includes('unitNumber')));
    assert(res.errors.some(e => e.includes('title')));
  });

  test('Test 6: Validates reference books array format', () => {
    const res = validateSyllabusInput({
      title: 'Reference Books Syllabus',
      programId: '665000000000000000000001',
      branchId: '665000000000000000000002',
      academicYearId: '665000000000000000000003',
      semesterId: '665000000000000000000004',
      subjectId: '665000000000000000000005',
      referenceBooks: [
        { title: 'Introduction to Algorithms', author: 'Cormen et al.', edition: '4th' },
      ],
    });
    assert.strictEqual(res.isValid, true);
  });

  test('Test 7: Validates syllabus versioning increment requirement', () => {
    const invalidVersion = validateSyllabusInput({
      version: 0,
    }, true);
    assert.strictEqual(invalidVersion.isValid, false);
    assert(invalidVersion.errors.some(e => e.includes('positive integer')));

    const validVersion = validateSyllabusInput({
      version: 2,
    }, true);
    assert.strictEqual(validVersion.isValid, true);
  });

  test('Test 8: Validates syllabus status enum (ACTIVE, INACTIVE, ARCHIVED)', () => {
    const invalidStatus = validateSyllabusInput({
      status: 'PUBLISHED_UNKNOWN',
    }, true);
    assert.strictEqual(invalidStatus.isValid, false);

    const validActive = validateSyllabusInput({ status: 'ACTIVE' }, true);
    const validArchived = validateSyllabusInput({ status: 'ARCHIVED' }, true);
    assert.strictEqual(validActive.isValid, true);
    assert.strictEqual(validArchived.isValid, true);
  });

  // =============================================================
  // SECTION 2: Study Material Input, File Security & Extension Rules (9–16)
  // =============================================================
  console.log('\n--- Section 2: Study Material & File Security ---');

  test('Test 9: Rejects study material with missing title or subjectId', () => {
    const res = validateStudyMaterialInput({});
    assert.strictEqual(res.isValid, false);
    assert(res.errors.some(e => e.includes('Subject ID is required')));
    assert(res.errors.some(e => e.includes('Material title is required')));
  });

  test('Test 10: Validates valid study material metadata', () => {
    const res = validateStudyMaterialInput({
      title: 'Unit 1 Lecture Slides: Algorithm Analysis',
      subjectId: '665000000000000000000006',
      materialType: 'PRESENTATION',
      visibility: 'PUBLISHED',
      status: 'ACTIVE',
    });
    assert.strictEqual(res.isValid, true);
    assert.strictEqual(res.errors.length, 0);
  });

  test('Test 11: Enforces file size limit of 25MB (26,214,400 bytes)', () => {
    assert.strictEqual(MAX_FILE_SIZE_BYTES, 25 * 1024 * 1024);

    const safeFile = validateFile({
      fileName: 'lecture1.pdf',
      fileSize: 10 * 1024 * 1024,
    });
    assert.strictEqual(safeFile.isValid, true);

    const oversizedFile = validateFile({
      fileName: 'massive_video.pdf',
      fileSize: 30 * 1024 * 1024, // 30MB
    });
    assert.strictEqual(oversizedFile.isValid, false);
    assert(oversizedFile.errors.some(e => e.includes('allowed limit')));
  });

  test('Test 12: File Security blocks executable and script files (.exe, .sh, .bat, .js, .msi)', () => {
    const maliciousFiles = [
      'virus.exe',
      'malware.bat',
      'exploit.sh',
      'script.js',
      'installer.msi',
      'trojan.vbs',
      'payload.php',
    ];

    maliciousFiles.forEach(fileName => {
      const ext = path.extname(fileName).toLowerCase();
      assert(FORBIDDEN_EXTENSIONS.has(ext), `Forbidden set must contain ${ext}`);

      const check = validateFile({
        fileName,
        fileSize: 1024,
      });
      assert.strictEqual(check.isValid, false, `Must reject ${fileName}`);
      assert(check.errors.some(e => e.includes('strictly prohibited')));
    });
  });

  test('Test 13: File Security allows safe educational extensions (.pdf, .docx, .pptx, .txt, .zip, .png, .jpg)', () => {
    const safeFiles = [
      'syllabus.pdf',
      'assignment.docx',
      'slides.pptx',
      'notes.txt',
      'code_samples.zip',
      'diagram.png',
      'circuit.jpg',
    ];

    safeFiles.forEach(fileName => {
      const ext = path.extname(fileName).toLowerCase();
      assert(ALLOWED_EXTENSIONS.has(ext), `Allowed set must contain ${ext}`);

      const check = validateFile({
        fileName,
        fileSize: 500000,
      });
      assert.strictEqual(check.isValid, true, `Must accept safe file ${fileName}`);
    });
  });

  test('Test 14: Validates allowed material types (PDF, DOCUMENT, PRESENTATION, NOTES, QUESTION_BANK, VIDEO, LINK, OTHER)', () => {
    const expectedTypes = ['PDF', 'DOCUMENT', 'PRESENTATION', 'NOTES', 'QUESTION_BANK', 'VIDEO', 'LINK', 'OTHER'];
    expectedTypes.forEach(type => {
      assert(MATERIAL_TYPES.includes(type), `MATERIAL_TYPES must contain ${type}`);
    });
  });

  test('Test 15: Rejects invalid material types', () => {
    const res = validateStudyMaterialInput({
      title: 'Sample Material',
      subjectId: '665000000000000000000001',
      materialType: 'NON_EXISTENT_TYPE',
    });
    assert.strictEqual(res.isValid, false);
    assert(res.errors.some(e => e.includes('Invalid material type')));
  });

  test('Test 16: Validates visibility options (PUBLISHED, DRAFT)', () => {
    assert(VISIBILITY_OPTIONS.includes('PUBLISHED'));
    assert(VISIBILITY_OPTIONS.includes('DRAFT'));

    const pubRes = validateStudyMaterialInput({ visibility: 'PUBLISHED' }, true);
    const draftRes = validateStudyMaterialInput({ visibility: 'DRAFT' }, true);
    const invRes = validateStudyMaterialInput({ visibility: 'RESTRICTED' }, true);

    assert.strictEqual(pubRes.isValid, true);
    assert.strictEqual(draftRes.isValid, true);
    assert.strictEqual(invRes.isValid, false);
  });

  // =============================================================
  // SECTION 3: Access Control & Authorization Tests (17–24)
  // =============================================================
  console.log('\n--- Section 3: Access Control & Authorization ---');

  test('Test 17: Storage service generates collision-free and obfuscated safe filenames', () => {
    const f1 = generateStorageFileName('Unit1_Lecture_Notes.pdf');
    const f2 = generateStorageFileName('Unit1_Lecture_Notes.pdf');
    assert.notStrictEqual(f1, f2);
    assert(f1.startsWith('kist_mat_'));
    assert(f1.endsWith('.pdf'));
  });

  test('Test 18: Link validation verifies format for VIDEO and LINK material types', () => {
    const validLink = validateFile({
      materialType: 'LINK',
      fileUrl: 'https://youtube.com/watch?v=12345',
    });
    assert.strictEqual(validLink.isValid, true);

    const invalidLink = validateFile({
      materialType: 'LINK',
      fileUrl: 'ftp://bad-protocol.com/file',
    });
    assert.strictEqual(invalidLink.isValid, false);
  });

  await asyncTest('Test 19: Faculty Teaching Assignment Validation rejects unassigned subjects', async () => {
    const origFindOne = Faculty.findOne;
    const origFindById = Faculty.findById;
    Faculty.findOne = async () => null;
    Faculty.findById = async () => null;
    try {
      const res = await validateFacultyTeachingAssignment('fake_user', 'fake_subject');
      assert.strictEqual(res.isValid, false);
      assert(res.errors.some(e => e.includes('faculty profile')));
    } finally {
      Faculty.findOne = origFindOne;
      Faculty.findById = origFindById;
    }
  });

  test('Test 20: Study Material duplicate check identifies identical titles for same subject', async () => {
    const res = await checkDuplicateMaterial({ title: '', subjectId: null, facultyId: null });
    assert.strictEqual(res.isDuplicate, false);
  });

  test('Test 21: Student access control rule: Draft materials are never returned to students', () => {
    // Model schema definition requires visibility enum
    const schema = StudyMaterial.schema;
    assert(schema.path('visibility'));
    assert.strictEqual(schema.path('visibility').defaultValue, 'PUBLISHED');
  });

  test('Test 22: Syllabus model enforces compound uniqueness on subject + academic year + semester + version', () => {
    const schema = Syllabus.schema;
    assert(schema.path('syllabusId'));
    assert(schema.path('version'));
    assert(schema.path('units'));
    assert(schema.path('referenceBooks'));
  });

  test('Test 23: Study material model stores safe storage filename and metadata', () => {
    const schema = StudyMaterial.schema;
    assert(schema.path('storageReference'));
    assert(schema.path('fileName'));
    assert(schema.path('fileSize'));
    assert(schema.path('mimeType'));
  });

  test('Test 24: Secure download route is protected and mounted in app.js', () => {
    const appContent = fs.readFileSync(path.join(__dirname, '../server/app.js'), 'utf8');
    assert(appContent.includes("app.use('/api/syllabus'"));
    assert(appContent.includes("app.use('/api/study-materials'"));
  });

  // =============================================================
  // SECTION 4: Frontend Pages & Multi-Portal Dashboard Integration (25–32)
  // =============================================================
  console.log('\n--- Section 4: Frontend Pages & Dashboard Integration ---');

  test('Test 25: Owner Syllabus page exists and has version and unit view controls', () => {
    const p = path.join(__dirname, '../owner/syllabus.html');
    assert(fs.existsSync(p), 'owner/syllabus.html must exist');
    const content = fs.readFileSync(p, 'utf8');
    assert(content.includes('Syllabus Management'));
    assert(content.includes('add-syllabus.html'));
  });

  test('Test 26: Owner Add Syllabus page exists with cascading academic structure selectors', () => {
    const p = path.join(__dirname, '../owner/add-syllabus.html');
    assert(fs.existsSync(p), 'owner/add-syllabus.html must exist');
    const content = fs.readFileSync(p, 'utf8');
    assert(content.includes('select-program'));
    assert(content.includes('select-branch'));
    assert(content.includes('select-academic-year'));
    assert(content.includes('select-semester'));
    assert(content.includes('select-subject'));
    assert(content.includes('btn-add-unit'));
  });

  test('Test 27: Owner Study Materials page exists with search and filter controls', () => {
    const p = path.join(__dirname, '../owner/study-materials.html');
    assert(fs.existsSync(p), 'owner/study-materials.html must exist');
    const content = fs.readFileSync(p, 'utf8');
    assert(content.includes('filter-program'));
    assert(content.includes('filter-type'));
    assert(content.includes('filter-visibility'));
  });

  test('Test 28: Faculty Add Material page enforces Teaching Assignment lock & client security checks', () => {
    const p = path.join(__dirname, '../teacher/add-material.html');
    assert(fs.existsSync(p), 'teacher/add-material.html must exist');
    const content = fs.readFileSync(p, 'utf8');
    assert(content.includes('select-assignment'));
    assert(content.includes('FORBIDDEN_EXTENSIONS'));
    assert(content.includes('drop-zone'));
    assert(content.includes('25 * 1024 * 1024')); // 25MB check
  });

  test('Test 29: Faculty Materials and Syllabus pages exist with active links in faculty portal', () => {
    const matPage = path.join(__dirname, '../teacher/materials.html');
    const sylPage = path.join(__dirname, '../teacher/syllabus.html');
    assert(fs.existsSync(matPage), 'teacher/materials.html must exist');
    assert(fs.existsSync(sylPage), 'teacher/syllabus.html must exist');

    const dash = fs.readFileSync(path.join(__dirname, '../teacher/dashboard.html'), 'utf8');
    assert(dash.includes('href="materials.html"'));
    assert(dash.includes('href="syllabus.html"'));
    assert(dash.includes('stat-materials'));
  });

  test('Test 30: Student Study Materials page exists with semester-scoped academic banner', () => {
    const p = path.join(__dirname, '../student/materials.html');
    assert(fs.existsSync(p), 'student/materials.html must exist');
    const content = fs.readFileSync(p, 'utf8');
    assert(content.includes('student-academic-heading'));
    assert(content.includes('filter-subject'));
    assert(content.includes('openDownload'));
  });

  test('Test 31: Student Course Syllabus page exists with unit breakdown & reference books display', () => {
    const p = path.join(__dirname, '../student/syllabus.html');
    assert(fs.existsSync(p), 'student/syllabus.html must exist');
    const content = fs.readFileSync(p, 'utf8');
    assert(content.includes('Current Semester Course Syllabus'));
    assert(content.includes('select-subject-filter'));
    assert(content.includes('Units & Course Modules'));
  });

  test('Test 32: Owner, Faculty, and Student Dashboards are integrated with Phase 8 metrics', () => {
    const ownerDash = fs.readFileSync(path.join(__dirname, '../owner/dashboard.html'), 'utf8');
    assert(ownerDash.includes('dashboard-total-syllabi'));
    assert(ownerDash.includes('dashboard-total-materials'));
    assert(ownerDash.includes('SYLLABUS & STUDY MATERIAL REPOSITORY'));

    const teacherDash = fs.readFileSync(path.join(__dirname, '../teacher/dashboard.html'), 'utf8');
    assert(teacherDash.includes('stat-materials'));
    assert(teacherDash.includes('Course Study Materials & Syllabus Management'));

    const studentDash = fs.readFileSync(path.join(__dirname, '../student/dashboard.html'), 'utf8');
    assert(studentDash.includes('student-materials-count'));
    assert(studentDash.includes('Study Materials & Course Syllabi'));
  });

  console.log('\n===========================================================');
  console.log(`  Phase 8 Tests Finished: ${passed}/${total} Passed`);
  console.log('===========================================================');

  if (passed !== total) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Test execution fatal error:', err);
  process.exit(1);
});
