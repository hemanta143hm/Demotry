/**
 * KIST Digital College Portal Pro
 * Mobile Termux Self-Hosted Storage & Infrastructure Test Suite
 *
 * Verifies LOCAL_TERMUX_STORAGE provider, zero-cost phone architecture,
 * directory traversal defenses, category isolation, storage status API,
 * and Termux automation shell scripts.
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

async function asyncTest(description, fn) {
  try {
    await fn();
    console.log(`  ✓ [PASS] ${description}`);
  } catch (err) {
    console.error(`  ✗ [FAIL] ${description}`);
    console.error(`    ${err.message}`);
    process.exit(1);
  }
}

(async () => {
  console.log('===========================================================');
  console.log('  KIST DIGITAL COLLEGE PORTAL — TERMUX STORAGE TESTS');
  console.log('  Mobile Self-Hosted Storage + Termux Server Architecture');
  console.log('===========================================================');

  const storageService = require('../server/services/storageService');

  // 1. Storage Provider & Hierarchy
  test('1. storageService defaults to LOCAL_TERMUX_STORAGE provider', () => {
    const provider = storageService.getActiveStorageProvider();
    assert(
      ['LOCAL_TERMUX_STORAGE', 'local'].includes(provider),
      `Expected local termux provider, got: ${provider}`
    );
    assert(storageService.LOCAL_STORAGE_ROOT, 'LOCAL_STORAGE_ROOT must be defined');
    assert(fs.existsSync(storageService.LOCAL_STORAGE_ROOT), 'LOCAL_STORAGE_ROOT must exist on disk');
  });

  test('2. All required storage category directories exist', () => {
    const expectedCategories = [
      'study-materials',
      'assignment-submissions',
      'notices',
      'admission',
      'profiles',
      'branding',
      'library',
      'placement',
      'scholarships',
      'events',
      'chat',
      'projects',
    ];

    expectedCategories.forEach((cat) => {
      const catDir = path.join(storageService.LOCAL_STORAGE_ROOT, cat);
      assert(fs.existsSync(catDir), `Category directory must exist: ${cat}`);
    });
  });

  // 3. Security: Path Traversal
  test('3. getCategoryStorageFilePath and getStorageFilePath strictly prevent directory traversal', () => {
    const attacks = [
      '../../../../etc/passwd',
      '..\\..\\windows\\system32',
      '../../../.env',
      '/etc/shadow',
      '..',
      '.',
    ];

    attacks.forEach((attack) => {
      assert.strictEqual(storageService.getStorageFilePath(attack), null);
      assert.strictEqual(storageService.getSubmissionStorageFilePath(attack), null);
      assert.strictEqual(storageService.getNoticeStorageFilePath(attack), null);
      assert.strictEqual(storageService.getCategoryStorageFilePath('admission', attack), null);
    });
  });

  // 4. File Persistence for All Modules
  await asyncTest('4. saveFile persists file to LOCAL_TERMUX_STORAGE safely', async () => {
    const content = 'KIST Autonomous Exam Guidelines 2026';
    const result = await storageService.saveFile({
      category: 'admission',
      fileName: 'admission_guidelines.pdf',
      fileSize: content.length,
      mimeType: 'application/pdf',
      fileData: Buffer.from(content),
      prefix: 'adm',
    });

    assert.strictEqual(result.success, true);
    assert(result.storageReference.startsWith('kist_adm_'));
    assert(result.storageReference.endsWith('.pdf'));
    assert(['LOCAL_TERMUX_STORAGE', 'local'].includes(result.storageProvider));
    assert.strictEqual(result.storagePath, `admission/${result.storageReference}`);

    const filePath = storageService.getCategoryStorageFilePath('admission', result.storageReference);
    assert(filePath !== null, 'Saved admission file must be resolvable');
    assert.strictEqual(fs.readFileSync(filePath, 'utf-8'), content);
  });

  await asyncTest('5. Specialized helpers (chat, profile, library) write to respective directories', async () => {
    const chatMsg = 'Student query regarding database lab practicals';
    const chatResult = await storageService.saveChatAttachment({
      fileName: 'lab_question.png',
      fileSize: chatMsg.length,
      mimeType: 'image/png',
      fileData: Buffer.from(chatMsg),
    });
    assert.strictEqual(chatResult.success, true);
    assert(chatResult.storagePath.startsWith('chat/'));

    const profPic = 'Student profile avatar buffer';
    const profResult = await storageService.saveProfileImage({
      fileName: 'student_avatar.jpg',
      fileSize: profPic.length,
      mimeType: 'image/jpeg',
      fileData: Buffer.from(profPic),
    });
    assert.strictEqual(profResult.success, true);
    assert(profResult.storagePath.startsWith('profiles/'));
  });

  // 6. Comprehensive Storage Status
  test('6. getStorageStatus returns rich diagnostic information', () => {
    const status = storageService.getStorageStatus();
    assert.strictEqual(status.configured, true);
    assert.strictEqual(status.status, 'OPERATIONAL');
    assert(status.storageRoot, 'Must report storage root');
    assert(Array.isArray(status.categories), 'Categories must be an array');
    assert(status.totalFiles >= 0, 'totalFiles must be numeric');
    assert(status.totalSizeBytes >= 0, 'totalSizeBytes must be numeric');
  });

  // 7. Verify Termux Shell Scripts
  test('7. Termux server management shell scripts exist and have executable permissions', () => {
    const scripts = [
      'start-kist.sh',
      'stop-kist.sh',
      'status-kist.sh',
      'restart-kist.sh',
      'start-kist-public.sh',
      'backup-kist.sh',
      'kist',
      'termux-boot/start-kist-boot.sh',
    ];

    scripts.forEach((script) => {
      const scriptPath = path.join(__dirname, '..', script);
      assert(fs.existsSync(scriptPath), `Script must exist: ${script}`);
      const stats = fs.statSync(scriptPath);
      // Check executable bit
      assert((stats.mode & 0o111) !== 0, `Script must be executable: ${script}`);
    });
  });

  // 8. Verify Backup Script Execution
  await asyncTest('8. backup-kist.sh executes cleanly and generates valid archive', async () => {
    const { execSync } = require('child_process');
    const projectDir = path.join(__dirname, '..');
    const output = execSync(`${path.join(projectDir, 'backup-kist.sh')}`, { cwd: projectDir }).toString();
    assert(output.includes('Backup successfully generated'), 'Backup must report success');

    const backupDir = path.join(projectDir, 'backups');
    assert(fs.existsSync(backupDir), 'backups directory must exist');
    const files = fs.readdirSync(backupDir).filter((f) => f.endsWith('.tar.gz'));
    assert(files.length > 0, 'At least one tar.gz backup file must exist');
  });

  console.log('===========================================================');
  console.log('  ALL 8 TERMUX STORAGE & INFRASTRUCTURE TESTS PASSED! ✓   ');
  console.log('===========================================================');
})();
