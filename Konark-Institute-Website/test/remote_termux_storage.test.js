/**
 * ==============================================================================
 * KIST DIGITAL COLLEGE PORTAL PRO — REMOTE TERMUX STORAGE TESTS
 * ==============================================================================
 * Validates the corrected ZIP-6 architecture:
 *   Render         = Main Application Server (Website + REST APIs + WebSockets)
 *   MongoDB Atlas  = Primary Database
 *   Termux Phone   = Remote File Storage Node (Port 10001 / Microservice)
 * ==============================================================================
 */

const assert = require('assert');
const http = require('http');
const path = require('path');
const fs = require('fs');

const storageService = require('../server/services/storageService');
const StudyMaterial = require('../server/models/StudyMaterial');
const Notice = require('../server/models/Notice');
const AssignmentSubmission = require('../server/models/AssignmentSubmission');
const BrandSetting = require('../server/models/BrandSetting');

console.log('===========================================================');
console.log('  KIST DIGITAL COLLEGE PORTAL — REMOTE STORAGE TESTS       ');
console.log('  Render = Main Server | Termux = Remote File Storage Node ');
console.log('===========================================================');

let passedTests = 0;
const totalTests = 8;

async function runTests() {
  // Test 1: storageService exports all remote node methods
  try {
    assert.strictEqual(typeof storageService.isRemoteTermuxConfigured, 'function', 'isRemoteTermuxConfigured must be exported');
    assert.strictEqual(typeof storageService.uploadToTermuxNode, 'function', 'uploadToTermuxNode must be exported');
    assert.strictEqual(typeof storageService.streamFromTermuxNode, 'function', 'streamFromTermuxNode must be exported');
    assert.strictEqual(typeof storageService.deleteFromTermuxNode, 'function', 'deleteFromTermuxNode must be exported');
    assert.strictEqual(typeof storageService.checkTermuxHealth, 'function', 'checkTermuxHealth must be exported');
    assert.strictEqual(typeof storageService.getActiveStorageProvider, 'function', 'getActiveStorageProvider must be exported');

    console.log('  ✓ [PASS] 1. storageService exports all Remote Termux storage methods');
    passedTests++;
  } catch (err) {
    console.error('  ✗ [FAIL] 1. Missing remote storage exports:', err.message);
  }

  // Test 2: Mongoose schemas include REMOTE_TERMUX_STORAGE in enum
  try {
    const studyMaterialEnum = StudyMaterial.schema.path('storageProvider').enumValues;
    assert(studyMaterialEnum.includes('REMOTE_TERMUX_STORAGE'), 'StudyMaterial must include REMOTE_TERMUX_STORAGE');

    const noticeEnum = Notice.schema.path('storageProvider').enumValues;
    assert(noticeEnum.includes('REMOTE_TERMUX_STORAGE'), 'Notice must include REMOTE_TERMUX_STORAGE');

    const submissionEnum = AssignmentSubmission.schema.path('storageProvider').enumValues;
    assert(submissionEnum.includes('REMOTE_TERMUX_STORAGE'), 'AssignmentSubmission must include REMOTE_TERMUX_STORAGE');

    const brandLogoEnum = BrandSetting.schema.path('logo.storageProvider').enumValues;
    assert(brandLogoEnum.includes('REMOTE_TERMUX_STORAGE'), 'BrandSetting logo must include REMOTE_TERMUX_STORAGE');

    console.log('  ✓ [PASS] 2. All Mongoose schemas include REMOTE_TERMUX_STORAGE in storageProvider enum');
    passedTests++;
  } catch (err) {
    console.error('  ✗ [FAIL] 2. Schema enum validation error:', err.message);
  }

  // Test 3: Stand up test storage node and test authentication and health endpoint
  const testPort = 19999;
  const testToken = 'test_secret_token_12345';
  process.env.STORAGE_PORT = String(testPort);
  process.env.TERMUX_STORAGE_TOKEN = testToken;
  process.env.STORAGE_ROOT = path.join(__dirname, '../test-storage-temp');

  let server;
  try {
    const app = require('../storage-node/server');
    server = await new Promise((resolve) => {
      const s = app.listen(testPort, () => resolve(s));
    });

    // Query health endpoint
    const healthRes = await fetch(`http://127.0.0.1:${testPort}/storage/health`);
    assert.strictEqual(healthRes.status, 200, 'Health endpoint must return 200');
    const healthData = await healthRes.json();
    assert.strictEqual(healthData.success, true, 'Health must indicate success');
    assert(healthData.service.includes('Storage Node'), 'Service name must mention Storage Node');

    console.log('  ✓ [PASS] 3. Storage Node starts independently and serves /storage/health');
    passedTests++;
  } catch (err) {
    console.error('  ✗ [FAIL] 3. Storage node health test error:', err.message);
  }

  // Test 4: Auth protection on Storage Node
  try {
    // Attempt upload without token
    const unauthRes = await fetch(`http://127.0.0.1:${testPort}/storage/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fileName: 'test.pdf', category: 'general', fileData: 'aGVsbG8=' }),
    });
    assert.strictEqual(unauthRes.status, 401, 'Upload without token must return 401 Unauthorized');

    console.log('  ✓ [PASS] 4. Storage Node enforces token-based authentication on upload');
    passedTests++;
  } catch (err) {
    console.error('  ✗ [FAIL] 4. Auth protection error:', err.message);
  }

  // Test 5: Authorized upload and stream from Storage Node via storageService client
  try {
    process.env.TERMUX_STORAGE_BASE_URL = `http://127.0.0.1:${testPort}`;
    process.env.STORAGE_PROVIDER = 'REMOTE_TERMUX_STORAGE';

    const testContent = 'KIST Digital College Portal - Engineering Lecture Note';
    const base64Content = Buffer.from(testContent).toString('base64');

    const uploadRes = await storageService.uploadToTermuxNode({
      fileName: 'lecture_math.txt',
      category: 'study-materials',
      fileData: base64Content,
      mimeType: 'text/plain',
      prefix: 'mat',
    });

    assert.strictEqual(uploadRes.success, true, 'Upload to storage node must succeed');
    assert(uploadRes.storageReference.startsWith('kist_mat_'), 'Storage reference must have kist_mat_ prefix');
    assert.strictEqual(uploadRes.provider, 'REMOTE_TERMUX_STORAGE', 'Provider must be REMOTE_TERMUX_STORAGE');

    // Stream file back
    const streamRes = await storageService.streamFromTermuxNode('study-materials', uploadRes.storageReference);
    assert(streamRes !== null, 'Stream must not be null');
    assert(streamRes.stream, 'Must return readable stream');

    const chunks = [];
    for await (const chunk of streamRes.stream) {
      chunks.push(chunk);
    }
    const downloadedText = Buffer.concat(chunks).toString('utf8');
    assert.strictEqual(downloadedText, testContent, 'Streamed content must match original uploaded content');

    console.log('  ✓ [PASS] 5. Full upload and streaming roundtrip through Storage Node succeeds');
    passedTests++;
  } catch (err) {
    console.error('  ✗ [FAIL] 5. Roundtrip upload/stream error:', err.message);
  }

  // Test 6: Path traversal defense on storage node
  try {
    const evilDownloadRes = await fetch(`http://127.0.0.1:${testPort}/storage/file/study-materials/..%2f..%2fpackage.json`, {
      headers: {
        'Authorization': `Bearer ${testToken}`,
        'x-termux-storage-token': testToken,
      },
    });
    assert(evilDownloadRes.status === 400 || evilDownloadRes.status === 404, `Path traversal attempt must be blocked (got ${evilDownloadRes.status})`);

    console.log('  ✓ [PASS] 6. Storage Node prevents path traversal attacks');
    passedTests++;
  } catch (err) {
    console.error('  ✗ [FAIL] 6. Path traversal security error:', err.message);
  } finally {
    if (server) {
      server.close();
    }
    // Clean temp dir
    try {
      fs.rmSync(path.join(__dirname, '../test-storage-temp'), { recursive: true, force: true });
    } catch (e) {}
  }

  // Test 7: Diagnostics and Architecture status in storageService
  try {
    process.env.TERMUX_STORAGE_BASE_URL = 'https://storage.kist.ac.in';
    process.env.STORAGE_PROVIDER = 'REMOTE_TERMUX_STORAGE';

    const status = storageService.getStorageStatus();
    assert.strictEqual(status.mode, 'REMOTE_TERMUX_STORAGE_NODE', 'Status mode must indicate REMOTE_TERMUX_STORAGE_NODE');
    assert.strictEqual(status.architecture.render, 'MAIN_APPLICATION_SERVER', 'Architecture must mark Render as MAIN_APPLICATION_SERVER');
    assert.strictEqual(status.architecture.database, 'MONGODB_ATLAS', 'Architecture must mark MongoDB Atlas as database');
    assert.strictEqual(status.architecture.storageNode, 'REMOTE_TERMUX_STORAGE', 'Architecture must mark storageNode as REMOTE_TERMUX_STORAGE');
    assert.strictEqual(status.remoteConfigured, true, 'remoteConfigured must be true');

    console.log('  ✓ [PASS] 7. getStorageStatus reflects Render + Atlas + Termux Node architecture');
    passedTests++;
  } catch (err) {
    console.error('  ✗ [FAIL] 7. Architecture status error:', err.message);
  } finally {
    delete process.env.TERMUX_STORAGE_BASE_URL;
    delete process.env.STORAGE_PROVIDER;
  }

  // Test 8: Dedicated storage scripts exist and are executable
  try {
    const scripts = [
      'start-kist-storage.sh',
      'stop-kist-storage.sh',
      'restart-kist-storage.sh',
      'status-kist-storage.sh',
      'start-kist-storage-public.sh',
      'backup-kist-storage.sh',
      'kist-storage',
      'termux-boot/start-kist-storage-boot.sh',
    ];

    for (const script of scripts) {
      const scriptPath = path.join(__dirname, '..', script);
      assert(fs.existsSync(scriptPath), `Script must exist: ${script}`);
      const stat = fs.statSync(scriptPath);
      // Check execute permission
      assert((stat.mode & 0o111) !== 0, `Script must be executable: ${script}`);
    }

    console.log('  ✓ [PASS] 8. All dedicated storage-node shell scripts and CLI exist and are executable');
    passedTests++;
  } catch (err) {
    console.error('  ✗ [FAIL] 8. Script verification error:', err.message);
  }

  console.log('===========================================================');
  if (passedTests === totalTests) {
    console.log(`  ALL ${passedTests}/${totalTests} REMOTE STORAGE NODE TESTS PASSED! ✓`);
  } else {
    console.log(`  ${passedTests}/${totalTests} tests passed.`);
  }
  console.log('===========================================================');

  if (passedTests !== totalTests) {
    process.exit(1);
  }
}

runTests();
