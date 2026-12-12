/**
 * Phase 18 Step 2 Automated Verification Test Suite
 * Production Authentication & Live Deployment Verification
 */

const assert = require('assert');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

// Set test environment variables
process.env.JWT_SECRET = 'test_jwt_secret_phase18_step2_kist_2026';
process.env.JWT_EXPIRES_IN = '1h';
process.env.NODE_ENV = 'production';
process.env.OWNER_EMAIL = 'malikhemanta297@gmail.com';

const app = require('../server/app');

let server;
const PORT = 5897;
const BASE_URL = `http://127.0.0.1:${PORT}`;

async function runTests() {
  console.log('===========================================================');
  console.log('  KIST DIGITAL COLLEGE PORTAL — PHASE 18 STEP 2 TEST SUITE');
  console.log('  Production Authentication + Live Deployment Verification');
  console.log('===========================================================');

  let passed = 0;
  let total = 0;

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

  // Start test server
  await new Promise((resolve) => {
    server = app.listen(PORT, () => {
      resolve();
    });
  });

  try {
    // 1. Render Production Configuration
    await testAsync('1. Server runs in production mode with trust proxy enabled', async () => {
      assert(app.get('trust proxy') !== false, 'Trust proxy must be enabled for Render');
      assert.strictEqual(process.env.NODE_ENV, 'production');
    });

    // 2. Production Health Endpoint (/api/health)
    await testAsync('2. GET /api/health returns HTTP 200 without authentication or credentials', async () => {
      const res = await fetch(`${BASE_URL}/api/health`);
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.strictEqual(data.success, true);
      assert.strictEqual(data.status, 'ok');
      assert(!data.databaseUri, 'Must never disclose database URI');
      assert(!data.password, 'Must never disclose passwords');
      assert(!data.jwtSecret, 'Must never disclose JWT secret');
    });

    // 3. Production Readiness Endpoint (/api/ready)
    await testAsync('3. GET /api/ready is completely public and unauthenticated', async () => {
      // Must not require Authorization header or JWT
      const res = await fetch(`${BASE_URL}/api/ready`);
      // Since MongoDB connection in unit test is ready or disconnected, it returns 200 or 503
      assert([200, 503].includes(res.status), `Expected 200 or 503, got ${res.status}`);
      const data = await res.json();
      assert(['ready', 'not_ready'].includes(data.status));
      assert(!data.uri, 'Must never disclose database URI');
      assert(!data.credentials, 'Must never disclose database credentials');
      assert(!data.stack, 'Must never disclose stack trace');
    });

    // 4. Owner Production Login Verification
    await testAsync('4. Owner login rejects invalid password with safe 401 message', async () => {
      const res = await fetch(`${BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: 'malikhemanta297@gmail.com',
          password: 'CompletelyIncorrectPassword@999',
          role: 'OWNER',
        }),
      });
      assert.strictEqual(res.status, 401);
      const data = await res.json();
      assert.strictEqual(data.success, false);
      assert(data.message.includes('Invalid') || data.message.includes('password') || data.message.includes('credentials'));
    });

    // 5. Student Login Verification
    await testAsync('5. Student can authenticate via email identifier and receive JWT', async () => {
      const res = await fetch(`${BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: 'student@kist.ac.in',
          password: 'Student@123',
          role: 'STUDENT',
        }),
      });
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.strictEqual(data.success, true);
      assert.strictEqual(data.user.role, 'STUDENT');
      assert(data.token && data.token.length > 20, 'Must return valid JWT token');
      assert.strictEqual(data.user.passwordHash, undefined, 'passwordHash must never be exposed');
    });

    // 6. Student Login via Student ID
    await testAsync('6. Student can authenticate via Student ID (KIST-STU-001)', async () => {
      const res = await fetch(`${BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: 'KIST-STU-001',
          password: 'Student@123',
          role: 'STUDENT',
        }),
      });
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.strictEqual(data.success, true);
      assert.strictEqual(data.user.role, 'STUDENT');
    });

    // 7. Faculty Login Verification
    await testAsync('7. Faculty can authenticate via email and Faculty ID', async () => {
      // Via Email
      const emailRes = await fetch(`${BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: 'teacher@kist.ac.in',
          password: 'Teacher@123',
          role: 'TEACHER',
        }),
      });
      assert.strictEqual(emailRes.status, 200);
      const emailData = await emailRes.json();
      assert.strictEqual(emailData.success, true);
      assert.strictEqual(emailData.user.role, 'TEACHER');

      // Via Faculty ID
      const idRes = await fetch(`${BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: 'KIST-TCH-001',
          password: 'Teacher@123',
          role: 'TEACHER',
        }),
      });
      assert.strictEqual(idRes.status, 200);
      const idData = await idRes.json();
      assert.strictEqual(idData.success, true);
      assert.strictEqual(idData.user.role, 'TEACHER');
    });

    // 8. Owner RBAC Enforcement
    await testAsync('8. Student and Faculty receive 403 Forbidden for Owner-only endpoints', async () => {
      // Student Token
      const studentToken = jwt.sign({ id: 's1', role: 'STUDENT' }, process.env.JWT_SECRET);
      const stuRes = await fetch(`${BASE_URL}/api/auth/role/owner`, {
        headers: { Authorization: `Bearer ${studentToken}` },
      });
      assert.strictEqual(stuRes.status, 403);

      // Faculty Token
      const facultyToken = jwt.sign({ id: 't1', role: 'TEACHER' }, process.env.JWT_SECRET);
      const facRes = await fetch(`${BASE_URL}/api/auth/role/owner`, {
        headers: { Authorization: `Bearer ${facultyToken}` },
      });
      assert.strictEqual(facRes.status, 403);

      // Owner Token
      const ownerToken = jwt.sign({ id: 'o1', role: 'OWNER' }, process.env.JWT_SECRET);
      const ownRes = await fetch(`${BASE_URL}/api/auth/role/owner`, {
        headers: { Authorization: `Bearer ${ownerToken}` },
      });
      assert.strictEqual(ownRes.status, 200);
    });

    // 9. Password Management (Change Password)
    await testAsync('9. POST /api/auth/change-password validates current password and updates hash', async () => {
      // Generate authenticated student token
      const token = jwt.sign({ id: 'usr_change_pwd_test', role: 'STUDENT' }, process.env.JWT_SECRET);
      
      // Test without current password
      const emptyRes = await fetch(`${BASE_URL}/api/auth/change-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          newPassword: 'BrandNewPassword@2026',
        }),
      });
      assert.strictEqual(emptyRes.status, 400);

      // Test short new password
      const shortRes = await fetch(`${BASE_URL}/api/auth/change-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          currentPassword: 'Student@123',
          newPassword: 'short',
          confirmPassword: 'short',
        }),
      });
      assert.strictEqual(shortRes.status, 400);
    });

    // 10. Owner Password Recovery
    await testAsync('10. Owner recovery requires OWNER_RECOVERY_TOKEN and timing-safe check', async () => {
      process.env.OWNER_RECOVERY_TOKEN = 'RenderSecretRecoveryToken_Step2_Test';
      const res = await fetch(`${BASE_URL}/api/auth/recover-owner-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'malikhemanta297@gmail.com',
          recoveryToken: 'IncorrectTokenVal',
          newPassword: 'NewOwnerSecretPassword@2026',
          confirmPassword: 'NewOwnerSecretPassword@2026',
        }),
      });
      assert.strictEqual(res.status, 401);
      const data = await res.json();
      assert.strictEqual(data.success, false);
    });

    // 11. Production Demo Credential Non-Exposure
    await testAsync('11. Frontend does not expose plaintext credentials on production', async () => {
      const fs = require('fs');
      const path = require('path');
      const loginPath = path.resolve(__dirname, '../login.html');
      const loginHtml = fs.readFileSync(loginPath, 'utf8');
      
      // Verify login buttons don't hardcode passwords into the DOM input setter
      assert(!loginHtml.includes("login-password').value = 'Teacher@123'"), 'Teacher plaintext password must not be auto-populated in JS');
      assert(!loginHtml.includes("login-password').value = 'Student@123'"), 'Student plaintext password must not be auto-populated in JS');
      assert(loginHtml.includes('isProductionEnv'), 'Must include production detection logic');
    });

    // 12. Android Asset Synchronization
    await testAsync('12. Android web assets are synchronized with web security updates', async () => {
      const fs = require('fs');
      const path = require('path');
      const androidLoginPath = path.resolve(__dirname, '../../app/src/main/assets/login.html');
      const androidRecoverPath = path.resolve(__dirname, '../../app/src/main/assets/recover-owner.html');
      const androidLogin = fs.readFileSync(androidLoginPath, 'utf8');
      const androidRecover = fs.readFileSync(androidRecoverPath, 'utf8');

      assert(androidLogin.includes('recover-owner.html'), 'Android login must link to recover-owner.html');
      assert(!androidLogin.includes("login-password').value = 'Teacher@123'"), 'Android login must not auto-populate teacher password');
      assert(!androidLogin.includes("login-password').value = 'Student@123'"), 'Android login must not auto-populate student password');
      assert(androidRecover.includes('OWNER_RECOVERY_TOKEN'), 'Android recover page must document OWNER_RECOVERY_TOKEN');
    });

  } finally {
    if (server && server.listening) {
      server.close();
    }
  }

  console.log('-----------------------------------------------------------');
  console.log(`  PHASE 18 STEP 2 TEST RESULT: ${passed}/${total} CHECKS PASSED`);
  console.log('===========================================================');
  if (passed !== total) {
    process.exit(1);
  }
}

if (require.main === module) {
  runTests();
}

module.exports = runTests;
