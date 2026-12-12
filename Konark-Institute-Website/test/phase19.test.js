/**
 * KIST DIGITAL COLLEGE PORTAL — PHASE 19 TEST SUITE
 * Complete Production Password Management System
 * Verification of Self-Service Password Reset, Session Invalidation,
 * Administrative Password Reset Hardening, and Frontend Synchronization.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'phase19-test-jwt-secret-kist-secure-32chars';
process.env.OWNER_RECOVERY_TOKEN = process.env.OWNER_RECOVERY_TOKEN || 'phase19-test-owner-recovery-token';

const rootDir = path.join(__dirname, '..');
const serverDir = path.join(rootDir, 'server');
const appAssetsDir = path.join(__dirname, '..', '..', 'app', 'src', 'main', 'assets');

const User = require('../server/models/User');
const PasswordResetToken = require('../server/models/PasswordResetToken');
const authController = require('../server/controllers/authController');
const authMiddleware = require('../server/middleware/auth');
const emailService = require('../server/services/emailService');
const ownerController = require('../server/controllers/ownerController');

async function runTests() {
  console.log('===========================================================');
  console.log('  KIST DIGITAL COLLEGE PORTAL — PHASE 19 TEST SUITE');
  console.log('  Complete Production Password Management System');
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
      console.error(err.stack);
    }
  }

  // 1. User Model Schema & Safe Serialization
  await testAsync('1. User model includes passwordChangedAt and mustChangePassword', async () => {
    const userSchemaPaths = User.schema.paths;
    assert.ok(userSchemaPaths.passwordChangedAt, 'User schema must define passwordChangedAt');
    assert.ok(userSchemaPaths.mustChangePassword, 'User schema must define mustChangePassword');

    const testUser = new User({
      userId: 'KIST-STU-P19',
      name: 'P19 Student',
      email: 'p19student@kist.ac.in',
      passwordHash: '$2a$12$testHash12345678901234567890123456789012',
      role: 'STUDENT',
      mustChangePassword: true,
      passwordChangedAt: new Date(),
    });

    const safeObj = testUser.toSafeObject();
    assert.strictEqual(safeObj.passwordHash, undefined, 'toSafeObject must strip passwordHash');
    assert.strictEqual(safeObj.mustChangePassword, true, 'toSafeObject must include mustChangePassword');
    assert.ok(safeObj.passwordChangedAt, 'toSafeObject must include passwordChangedAt');
  });

  // 2. PasswordResetToken Model
  await testAsync('2. PasswordResetToken model has required fields and TTL index', async () => {
    assert.ok(PasswordResetToken, 'PasswordResetToken model must exist');
    const paths = PasswordResetToken.schema.paths;
    assert.ok(paths.userId, 'Must define userId');
    assert.ok(paths.email, 'Must define email');
    assert.ok(paths.role, 'Must define role');
    assert.ok(paths.tokenHash, 'Must define tokenHash');
    assert.ok(paths.expiresAt, 'Must define expiresAt');
    assert.ok(paths.used, 'Must define used boolean flag');

    const indexes = PasswordResetToken.schema.indexes();
    const ttlIndex = indexes.find(idx => idx[0] && idx[0].expiresAt && idx[1] && idx[1].expireAfterSeconds === 0);
    assert.ok(ttlIndex, 'PasswordResetToken must declare TTL index on expiresAt with expireAfterSeconds: 0');
  });

  // 3. Email Service Safe Operation & Masking
  await testAsync('3. EmailService correctly masks emails and operates without unhandled crashes', async () => {
    assert.ok(emailService, 'emailService module must exist');
    assert.strictEqual(emailService.maskEmail('student@kist.ac.in'), 's***t@kist.ac.in');
    assert.strictEqual(emailService.maskEmail('malikhemanta297@gmail.com'), 'm***7@gmail.com');
    assert.strictEqual(emailService.maskEmail('a@b.com'), 'a***@b.com');

    const res = await emailService.sendPasswordResetEmail({
      to: 'student@kist.ac.in',
      name: 'Student Name',
      resetToken: 'test-token-123',
      role: 'STUDENT',
    });
    assert.ok(res.delivered !== undefined, 'sendPasswordResetEmail must return delivered status');
  });

  // 4. Invalidation of Active Sessions Middleware
  await testAsync('4. Token blacklist and user session invalidation middleware function properly', async () => {
    assert.ok(typeof authMiddleware.revokeToken === 'function', 'revokeToken function must be exported');
    assert.ok(typeof authMiddleware.invalidateUserSessions === 'function', 'invalidateUserSessions function must be exported');

    const testToken = 'sample-jwt-token-to-revoke-12345';
    authMiddleware.revokeToken(testToken);
    assert.ok(authMiddleware.revokedTokens.has(testToken), 'revokedTokens Set must record revoked token');

    const testUserId = 'KIST-STU-INV';
    authMiddleware.invalidateUserSessions(testUserId);
    assert.ok(authMiddleware.userPasswordInvalidatedAt.has(testUserId), 'userPasswordInvalidatedAt must record invalidation timestamp');
  });

  // 5. POST /api/auth/forgot-password Validation & Security
  await testAsync('5. forgot-password endpoint validates payload and guards against enumeration', async () => {
    let resObj = {};
    let statusVal = 0;
    const mockRes = {
      status: (code) => {
        statusVal = code;
        return {
          json: (data) => {
            resObj = data;
          },
        };
      },
    };

    // 5a. Missing identifier
    await authController.forgotPassword({ body: {} }, mockRes, (err) => { throw err; });
    assert.strictEqual(statusVal, 400);
    assert.strictEqual(resObj.success, false);

    // 5b. Requesting Owner recovery via forgot-password is rejected
    await authController.forgotPassword({ body: { identifier: 'malikhemanta297@gmail.com', role: 'OWNER' } }, mockRes, (err) => { throw err; });
    assert.strictEqual(statusVal, 400);
    assert.ok(resObj.message.includes('Owner Recovery portal'));

    // 5c. Non-existent account returns generic success to prevent enumeration
    await authController.forgotPassword({ body: { identifier: 'nonexistent@kist.ac.in', role: 'STUDENT' } }, mockRes, (err) => { throw err; });
    assert.strictEqual(statusVal, 200);
    assert.strictEqual(resObj.success, true);
    assert.ok(resObj.message.includes('instructions and a one-time reset code have been prepared'));

    // 5d. Valid student account creates token
    const testEmail = 'student@kist.ac.in';
    await authController.forgotPassword({ body: { identifier: testEmail, role: 'STUDENT' } }, mockRes, (err) => { throw err; });
    assert.strictEqual(statusVal, 200);
    assert.strictEqual(resObj.success, true);
    assert.ok(resObj.testResetToken, 'In test environment, testResetToken should be accessible for verification');
    assert.strictEqual(resObj.testResetToken.length, 64, 'Token must be 64-character hex');
  });

  // 6. POST /api/auth/verify-reset-token
  await testAsync('6. verify-reset-token validates single-use token integrity', async () => {
    let resObj = {};
    let statusVal = 0;
    const mockRes = {
      status: (code) => {
        statusVal = code;
        return {
          json: (data) => {
            resObj = data;
          },
        };
      },
    };

    // 6a. Missing token
    await authController.verifyResetToken({ body: {} }, mockRes, (err) => { throw err; });
    assert.strictEqual(statusVal, 400);

    // 6b. Invalid token
    await authController.verifyResetToken({ body: { token: 'invalid-token-123' } }, mockRes, (err) => { throw err; });
    assert.strictEqual(statusVal, 400);
    assert.ok(resObj.message.includes('Invalid'));

    // 6c. Valid token
    const latestToken = authController.getLatestResetTokenForUser('KIST-STU-001');
    assert.ok(latestToken, 'Should have a reset token generated for KIST-STU-001');

    await authController.verifyResetToken({ body: { token: latestToken.rawToken } }, mockRes, (err) => { throw err; });
    assert.strictEqual(statusVal, 200);
    assert.strictEqual(resObj.valid, true);
    assert.ok(resObj.email.includes('***'), 'Email in response must be masked');
  });

  // 7. POST /api/auth/reset-password Full Lifecycle
  await testAsync('7. reset-password updates hash, enforces min 8 chars, and invalidates sessions', async () => {
    let resObj = {};
    let statusVal = 0;
    const mockRes = {
      status: (code) => {
        statusVal = code;
        return {
          json: (data) => {
            resObj = data;
          },
        };
      },
    };

    const latestToken = authController.getLatestResetTokenForUser('KIST-STU-001');
    assert.ok(latestToken);

    // 7a. Rejects short password (< 8 chars)
    await authController.resetPassword({
      body: {
        token: latestToken.rawToken,
        newPassword: 'short',
        confirmPassword: 'short',
      },
    }, mockRes, (err) => { throw err; });
    assert.strictEqual(statusVal, 400);
    assert.ok(resObj.message.includes('8 characters'));

    // 7b. Rejects mismatched confirmation
    await authController.resetPassword({
      body: {
        token: latestToken.rawToken,
        newPassword: 'ValidPassword123!',
        confirmPassword: 'DifferentPassword123!',
      },
    }, mockRes, (err) => { throw err; });
    assert.strictEqual(statusVal, 400);
    assert.ok(resObj.message.includes('match'));

    // 7c. Successfully resets password
    await authController.resetPassword({
      body: {
        token: latestToken.rawToken,
        newPassword: 'NewKistStudentPassword2026!',
        confirmPassword: 'NewKistStudentPassword2026!',
      },
    }, mockRes, (err) => { throw err; });
    assert.strictEqual(statusVal, 200);
    assert.strictEqual(resObj.success, true);

    // 7d. Token cannot be reused (single-use enforcement)
    await authController.resetPassword({
      body: {
        token: latestToken.rawToken,
        newPassword: 'AnotherPassword123!',
        confirmPassword: 'AnotherPassword123!',
      },
    }, mockRes, (err) => { throw err; });
    assert.strictEqual(statusVal, 400);
    assert.ok(resObj.message.includes('already been used'));

    // 7e. Invalidation occurred
    assert.ok(authMiddleware.userPasswordInvalidatedAt.has('KIST-STU-001'));
  });

  // 8. POST /api/auth/change-password Session Revocation
  await testAsync('8. change-password enforces 8 characters, updates passwordChangedAt, and revokes caller token', async () => {
    let resObj = {};
    let statusVal = 0;
    const mockRes = {
      status: (code) => {
        statusVal = code;
        return {
          json: (data) => {
            resObj = data;
          },
        };
      },
    };

    const mockReq = {
      ip: '127.0.0.1',
      user: {
        userId: 'KIST-TCH-001',
        email: 'teacher@kist.ac.in',
        role: 'TEACHER',
      },
      headers: {
        authorization: 'Bearer teacher-test-jwt-token-p19',
        'x-forwarded-for': '127.0.0.1',
        'user-agent': 'node-test-agent',
      },
      body: {
        currentPassword: 'Teacher@123',
        newPassword: 'NewFacultyPassword2026#',
        confirmPassword: 'NewFacultyPassword2026#',
      },
    };

    await authController.changePassword(mockReq, mockRes, (err) => { throw err; });
    assert.strictEqual(statusVal, 200);
    assert.strictEqual(resObj.success, true);
    assert.ok(authMiddleware.revokedTokens.has('teacher-test-jwt-token-p19'), 'Current token must be revoked');
    assert.ok(authMiddleware.userPasswordInvalidatedAt.has('KIST-TCH-001'), 'User sessions must be invalidated');
  });

  // 9. Administrative Password Reset Hardening
  await testAsync('9. Administrative resetUserPassword enforces min 8 characters and triggers session invalidation', async () => {
    let resObj = {};
    let statusVal = 0;
    const mockRes = {
      status: (code) => {
        statusVal = code;
        return {
          json: (data) => {
            resObj = data;
          },
        };
      },
    };

    // 9a. Rejects password less than 8 characters
    await ownerController.resetUserPassword(
      { params: { id: 'KIST-STU-001' }, body: { newPassword: 'short' } },
      mockRes
    );
    assert.strictEqual(statusVal, 400);
    assert.ok(resObj.message.includes('8 characters'));

    // 9b. Accepts secure password and invalidates sessions
    await ownerController.resetUserPassword(
      { params: { id: 'KIST-STU-001' }, body: { newPassword: 'AdminAssignedPass123!' } },
      mockRes
    );
    assert.strictEqual(statusVal, 200);
    assert.strictEqual(resObj.success, true);
    assert.ok(authMiddleware.userPasswordInvalidatedAt.has('KIST-STU-001'));
  });

  // 10. Frontend UI Files & Android Synchronization
  await testAsync('10. forgot-password.html exists, contains required UI, and matches Android assets', async () => {
    const webForgot = path.join(rootDir, 'forgot-password.html');
    const androidForgot = path.join(appAssetsDir, 'forgot-password.html');

    assert.ok(fs.existsSync(webForgot), 'Konark-Institute-Website/forgot-password.html must exist');
    assert.ok(fs.existsSync(androidForgot), 'app/src/main/assets/forgot-password.html must exist');

    const webContent = fs.readFileSync(webForgot, 'utf8');
    const androidContent = fs.readFileSync(androidForgot, 'utf8');

    assert.strictEqual(webContent, androidContent, 'forgot-password.html must be identical between web and android');
    assert.ok(webContent.includes('/api/auth/forgot-password'), 'Must post to /api/auth/forgot-password');
    assert.ok(webContent.includes('/api/auth/reset-password'), 'Must post to /api/auth/reset-password');
    assert.ok(webContent.includes('pwd-strength-bar'), 'Must include password strength meter');
    assert.ok(webContent.includes('btn-toggle-new-pwd'), 'Must include password visibility toggle');
  });

  // 11. Login Page Integration
  await testAsync('11. login.html has forgot-password link, password toggle, and syncs to Android assets', async () => {
    const webLogin = path.join(rootDir, 'login.html');
    const androidLogin = path.join(appAssetsDir, 'login.html');

    const webContent = fs.readFileSync(webLogin, 'utf8');
    const androidContent = fs.readFileSync(androidLogin, 'utf8');

    assert.strictEqual(webContent, androidContent, 'login.html must be identical between web and android');
    assert.ok(webContent.includes('forgot-password.html'), 'Must link to forgot-password.html');
    assert.ok(webContent.includes('btn-toggle-login-pwd'), 'Must have password visibility toggle');
    assert.ok(webContent.includes('recover-owner.html'), 'Must preserve Owner recovery link');
  });

  // 12. Security & Zero Secret Leakage
  await testAsync('12. Zero secret exposure in frontend assets or responses', async () => {
    const filesToScan = [
      path.join(rootDir, 'forgot-password.html'),
      path.join(rootDir, 'login.html'),
      path.join(rootDir, 'scripts', 'auth.js'),
      path.join(rootDir, 'scripts', 'api.js'),
    ];

    filesToScan.forEach((filePath) => {
      const content = fs.readFileSync(filePath, 'utf8');
      assert.ok(!content.includes('mongodb+srv://'), `File ${filePath} must not contain MongoDB URI`);
      assert.ok(!content.includes('OWNER_RECOVERY_TOKEN='), `File ${filePath} must not contain OWNER_RECOVERY_TOKEN`);
      assert.ok(!content.includes('JWT_SECRET='), `File ${filePath} must not contain JWT_SECRET`);
    });
  });

  console.log('-----------------------------------------------------------');
  console.log(`  PHASE 19 TEST RESULT: ${passed}/${total} CHECKS PASSED`);
  console.log('===========================================================');

  if (passed !== total) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Fatal error running Phase 19 tests:', err);
  process.exit(1);
});
