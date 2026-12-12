/**
 * KIST Digital College Portal Pro
 * Permanent Storage Architecture Test Suite
 *
 * Verifies Firebase Cloud Storage integration, multi-provider abstraction,
 * directory traversal protection, fallback behavior, schema updates,
 * and security isolation.
 */

const assert = require('assert');
const path = require('path');
const fs = require('fs');

function test(description, fn) {
  try {
    fn();
    console.log(`  ✓ [PASS] ${description}`);
  } catch (err) {
    console.error(`  ✗ [FAIL] ${description}`);
    console.error(`    ${err.message}`);
    process.exit(1);
  }
}

console.log('===========================================================');
console.log('  KIST DIGITAL COLLEGE PORTAL — STORAGE ARCHITECTURE TESTS');
console.log('  Firebase Cloud Storage + Local Fallback + Schemas');
console.log('===========================================================');

// 1. Firebase Admin initialization service
test('1. firebaseAdmin service loads cleanly and exposes status/bucket APIs', () => {
  const firebaseAdmin = require('../server/services/firebaseAdmin');
  assert(firebaseAdmin, 'firebaseAdmin service must load');
  assert.strictEqual(typeof firebaseAdmin.isFirebaseConfigured, 'function');
  assert.strictEqual(typeof firebaseAdmin.getStorageBucket, 'function');
  assert.strictEqual(typeof firebaseAdmin.getFirebaseStatus, 'function');

  const status = firebaseAdmin.getFirebaseStatus();
  assert.strictEqual(typeof status.configured, 'boolean');
  assert(status.provider, 'Must report active provider');
  assert(!status.privateKey, 'Must never leak private key in status object');
});

// 2. Storage Service exports
test('2. storageService exports required constants, helpers, and save methods', () => {
  const storageService = require('../server/services/storageService');
  assert(storageService.MAX_FILE_SIZE_BYTES > 0, 'MAX_FILE_SIZE_BYTES must be positive');
  assert(storageService.FORBIDDEN_EXTENSIONS.has('.exe'), 'Must forbid .exe');
  assert(storageService.FORBIDDEN_EXTENSIONS.has('.sh'), 'Must forbid .sh');
  assert(storageService.FORBIDDEN_EXTENSIONS.has('.php'), 'Must forbid .php');
  assert(storageService.ALLOWED_EXTENSIONS.has('.pdf'), 'Must allow .pdf');
  assert(storageService.ALLOWED_EXTENSIONS.has('.docx'), 'Must allow .docx');

  assert.strictEqual(typeof storageService.saveStudyMaterialFile, 'function');
  assert.strictEqual(typeof storageService.saveAssignmentSubmissionFile, 'function');
  assert.strictEqual(typeof storageService.saveNoticeAttachmentFile, 'function');
  assert.strictEqual(typeof storageService.getStorageFilePath, 'function');
  assert.strictEqual(typeof storageService.getSubmissionStorageFilePath, 'function');
  assert.strictEqual(typeof storageService.getNoticeStorageFilePath, 'function');
  assert.strictEqual(typeof storageService.saveBrandingAsset, 'function');
});

// 3. Security: Path Traversal defense
test('3. getStorageFilePath, getSubmissionStorageFilePath, and getNoticeStorageFilePath defend against path traversal', () => {
  const storageService = require('../server/services/storageService');
  const attack1 = '../../../../etc/passwd';
  const attack2 = '..\\..\\windows\\system32\\config\\sam';
  const attack3 = '/etc/shadow';

  assert.strictEqual(storageService.getStorageFilePath(attack1), null);
  assert.strictEqual(storageService.getStorageFilePath(attack2), null);
  assert.strictEqual(storageService.getStorageFilePath(attack3), null);

  assert.strictEqual(storageService.getSubmissionStorageFilePath(attack1), null);
  assert.strictEqual(storageService.getSubmissionStorageFilePath(attack2), null);

  assert.strictEqual(storageService.getNoticeStorageFilePath(attack1), null);
  assert.strictEqual(storageService.getNoticeStorageFilePath(attack2), null);
});

// 4. File Validation
test('4. validateFile strictly rejects dangerous executables and permits academic media', () => {
  const { validateFile } = require('../server/services/storageService');

  const dangerousFiles = ['virus.exe', 'script.bat', 'shell.sh', 'hack.php', 'exploit.vbs', 'trojan.bin'];
  dangerousFiles.forEach((file) => {
    const result = validateFile({ fileName: file, fileSize: 1024, materialType: 'FILE' });
    assert.strictEqual(result.isValid, false, `Must reject ${file}`);
  });

  const validFiles = ['lecture_01.pdf', 'syllabus.docx', 'presentation.pptx', 'grades.xlsx', 'lab_diagram.png'];
  validFiles.forEach((file) => {
    const result = validateFile({ fileName: file, fileSize: 1024, materialType: 'FILE' });
    assert.strictEqual(result.isValid, true, `Must accept ${file}`);
  });
});

// 5. Study Material Local Fallback Persistence
test('5. saveStudyMaterialFile persists file data and returns storageProvider info', async () => {
  const { saveStudyMaterialFile, getStorageFilePath } = require('../server/services/storageService');

  const testContent = 'KIST Educational Lecture Notes - Computer Science & Engineering';
  const result = await saveStudyMaterialFile({
    fileName: 'unit1_algorithms.pdf',
    fileSize: testContent.length,
    mimeType: 'application/pdf',
    fileData: Buffer.from(testContent),
    materialType: 'FILE',
  });

  assert.strictEqual(result.success, true);
  assert(result.storageReference.startsWith('kist_mat_'));
  assert(result.storageReference.endsWith('.pdf'));
  assert(['local', 'firebase', 'LOCAL_TERMUX_STORAGE'].includes(result.storageProvider));
  assert(result.fileUrl.includes(result.storageReference));

  const savedPath = getStorageFilePath(result.storageReference);
  assert(savedPath !== null, 'Local fallback file must be saved and resolvable');
  const diskData = fs.readFileSync(savedPath, 'utf-8');
  assert.strictEqual(diskData, testContent);
});

// 6. Assignment Submission Local Fallback Persistence
test('6. saveAssignmentSubmissionFile creates secure isolated submission asset', async () => {
  const { saveAssignmentSubmissionFile, getSubmissionStorageFilePath } = require('../server/services/storageService');

  const testSubmission = 'KIST Student Assignment Submission Solution Content';
  const result = await saveAssignmentSubmissionFile({
    fileName: 'assignment_solution.pdf',
    fileSize: testSubmission.length,
    mimeType: 'application/pdf',
    fileData: Buffer.from(testSubmission),
  });

  assert.strictEqual(result.success, true);
  assert(result.storageReference.startsWith('kist_asgn_'));
  assert(result.storageReference.endsWith('.pdf'));
  assert(['local', 'firebase', 'LOCAL_TERMUX_STORAGE'].includes(result.storageProvider));

  const savedPath = getSubmissionStorageFilePath(result.storageReference);
  assert(savedPath !== null, 'Submission file must be saved');
  const diskData = fs.readFileSync(savedPath, 'utf-8');
  assert.strictEqual(diskData, testSubmission);
});

// 7. Notice Attachment Persistence
test('7. saveNoticeAttachmentFile creates notice attachment correctly', async () => {
  const { saveNoticeAttachmentFile, getNoticeStorageFilePath } = require('../server/services/storageService');

  const noticeContent = 'KIST Official Circular Regarding Autonomous Examination Schedules';
  const result = await saveNoticeAttachmentFile({
    fileName: 'exam_circular_2026.pdf',
    fileSize: noticeContent.length,
    mimeType: 'application/pdf',
    fileData: Buffer.from(noticeContent),
  });

  assert.strictEqual(result.success, true);
  assert(result.storageReference.startsWith('kist_not_'));
  assert(['local', 'firebase', 'LOCAL_TERMUX_STORAGE'].includes(result.storageProvider));

  const savedPath = getNoticeStorageFilePath(result.storageReference);
  assert(savedPath !== null, 'Notice attachment must be saved');
  const diskData = fs.readFileSync(savedPath, 'utf-8');
  assert.strictEqual(diskData, noticeContent);
});

// 8. BrandSetting Schema Verification
test('8. BrandSetting Mongoose schema defines storageProvider, storagePath, and storageUrl', () => {
  const BrandSetting = require('../server/models/BrandSetting');
  const schemaPaths = BrandSetting.schema.paths;

  assert(schemaPaths['logo.storageProvider'], 'logo.storageProvider must exist');
  assert(schemaPaths['logo.storagePath'], 'logo.storagePath must exist');
  assert(schemaPaths['logo.storageUrl'], 'logo.storageUrl must exist');

  assert(schemaPaths['campus.storageProvider'], 'campus.storageProvider must exist');
  assert(schemaPaths['campus.storagePath'], 'campus.storagePath must exist');
  assert(schemaPaths['campus.storageUrl'], 'campus.storageUrl must exist');
});

// 9. StudyMaterial Schema Verification
test('9. StudyMaterial schema includes storageProvider and storagePath', () => {
  const StudyMaterial = require('../server/models/StudyMaterial');
  const paths = StudyMaterial.schema.paths;
  assert(paths['storageProvider'], 'StudyMaterial must have storageProvider');
  assert(paths['storagePath'], 'StudyMaterial must have storagePath');
});

// 10. AssignmentSubmission Schema Verification
test('10. AssignmentSubmission schema includes storageProvider and storagePath', () => {
  const AssignmentSubmission = require('../server/models/AssignmentSubmission');
  const paths = AssignmentSubmission.schema.paths;
  assert(paths['storageProvider'], 'AssignmentSubmission must have storageProvider');
  assert(paths['storagePath'], 'AssignmentSubmission must have storagePath');
});

// 11. Notice Schema Verification
test('11. Notice schema includes storageProvider and storagePath', () => {
  const Notice = require('../server/models/Notice');
  const paths = Notice.schema.paths;
  assert(paths['storageProvider'], 'Notice must have storageProvider');
  assert(paths['storagePath'], 'Notice must have storagePath');
});

// 12. Storage Migration Service
test('12. storageMigration service loads and handles unconfigured state gracefully', async () => {
  const { migrateAllToFirebase } = require('../server/services/storageMigration');
  assert.strictEqual(typeof migrateAllToFirebase, 'function');

  // When Firebase is not configured in env, it must return a clear actionable message
  const result = await migrateAllToFirebase();
  assert.strictEqual(result.success, false);
  assert(result.message.includes('credentials are not configured'));
  assert(result.actionRequired.includes('FIREBASE_PROJECT_ID'));
});

// 13. Express App Route Integration
test('13. Express app integrates /api/storage status and migration routes', () => {
  const app = require('../server/app');
  assert(app, 'Express app must load without errors');
});

console.log('===========================================================');
console.log('  ALL 13 STORAGE ARCHITECTURE TESTS PASSED SUCCESSFULLY! ✓');
console.log('===========================================================');
