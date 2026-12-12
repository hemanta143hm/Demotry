/**
 * Owner Password Setup & Recovery Verification Test Suite
 * Validates requirements for secure Owner password recovery and preservation of existing credentials
 */

const assert = require('assert');
const bcrypt = require('bcryptjs');

// Set test environment variables
process.env.JWT_SECRET = 'test_jwt_secret_key_kist_2026_secure';
process.env.JWT_EXPIRES_IN = '1h';
process.env.NODE_ENV = 'test';
process.env.OWNER_EMAIL = 'malikhemanta297@gmail.com';

const app = require('../server/app');
const authController = require('../server/controllers/authController');

let server;
const PORT = 5898;
const BASE_URL = `http://127.0.0.1:${PORT}`;

async function runTests() {
  console.log('===========================================================');
  console.log('  KIST PORTAL — OWNER PASSWORD SETUP & RECOVERY TESTS');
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
    // 1. Test recovery endpoint disabled when OWNER_RECOVERY_TOKEN is not configured
    await testAsync('1. Recovery endpoint returns 503 when OWNER_RECOVERY_TOKEN is not set', async () => {
      delete process.env.OWNER_RECOVERY_TOKEN;
      const res = await fetch(`${BASE_URL}/api/auth/recover-owner-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'malikhemanta297@gmail.com',
          recoveryToken: 'sample_token_xyz',
          newPassword: 'MyNewSecretPassword@2026',
          confirmPassword: 'MyNewSecretPassword@2026',
        }),
      });
      const data = await res.json();
      assert.strictEqual(res.status, 503);
      assert.strictEqual(data.success, false);
      assert(data.message.includes('disabled'), 'Message should indicate endpoint is disabled');
    });

    // 2. Test missing required fields
    await testAsync('2. Recovery endpoint rejects missing required fields with 400', async () => {
      process.env.OWNER_RECOVERY_TOKEN = 'RenderSecretRecoveryToken_2026_XYZ';
      const res = await fetch(`${BASE_URL}/api/auth/recover-owner-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'malikhemanta297@gmail.com',
          // missing recoveryToken and newPassword
        }),
      });
      const data = await res.json();
      assert.strictEqual(res.status, 400);
      assert.strictEqual(data.success, false);
    });

    // 3. Test short password policy rejection (< 8 characters)
    await testAsync('3. Recovery endpoint enforces minimum 8 character password length', async () => {
      process.env.OWNER_RECOVERY_TOKEN = 'RenderSecretRecoveryToken_2026_XYZ';
      const res = await fetch(`${BASE_URL}/api/auth/recover-owner-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'malikhemanta297@gmail.com',
          recoveryToken: 'RenderSecretRecoveryToken_2026_XYZ',
          newPassword: 'short',
          confirmPassword: 'short',
        }),
      });
      const data = await res.json();
      assert.strictEqual(res.status, 400);
      assert.strictEqual(data.success, false);
      assert(data.message.includes('8 characters'), 'Should enforce 8 character minimum');
    });

    // 4. Test password confirmation mismatch
    await testAsync('4. Recovery endpoint rejects mismatched confirmPassword', async () => {
      process.env.OWNER_RECOVERY_TOKEN = 'RenderSecretRecoveryToken_2026_XYZ';
      const res = await fetch(`${BASE_URL}/api/auth/recover-owner-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'malikhemanta297@gmail.com',
          recoveryToken: 'RenderSecretRecoveryToken_2026_XYZ',
          newPassword: 'SecureOwnerPassword#1',
          confirmPassword: 'DifferentPassword#2',
        }),
      });
      const data = await res.json();
      assert.strictEqual(res.status, 400);
      assert.strictEqual(data.success, false);
      assert(data.message.includes('match'), 'Should require passwords to match');
    });

    // 5. Test invalid recovery token rejection (401)
    await testAsync('5. Recovery endpoint rejects invalid recovery token (timing-safe)', async () => {
      process.env.OWNER_RECOVERY_TOKEN = 'RenderSecretRecoveryToken_2026_XYZ';
      const res = await fetch(`${BASE_URL}/api/auth/recover-owner-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'malikhemanta297@gmail.com',
          recoveryToken: 'WrongIncorrectToken_12345',
          newPassword: 'MyNewSecretPassword@2026',
          confirmPassword: 'MyNewSecretPassword@2026',
        }),
      });
      const data = await res.json();
      assert.strictEqual(res.status, 401);
      assert.strictEqual(data.success, false);
    });

    // 6. Test non-owner email rejection (no account enumeration)
    await testAsync('6. Recovery endpoint rejects non-owner email addresses', async () => {
      process.env.OWNER_RECOVERY_TOKEN = 'RenderSecretRecoveryToken_2026_XYZ';
      const res = await fetch(`${BASE_URL}/api/auth/recover-owner-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'student@kist.ac.in',
          recoveryToken: 'RenderSecretRecoveryToken_2026_XYZ',
          newPassword: 'MyNewSecretPassword@2026',
          confirmPassword: 'MyNewSecretPassword@2026',
        }),
      });
      const data = await res.json();
      assert.strictEqual(res.status, 401);
      assert.strictEqual(data.success, false);
    });

    // 7. Test successful Owner password reset and verification
    const testSecretNewPassword = 'CustomResetPassword@2026#Secure';
    await testAsync('7. Recovery endpoint successfully updates Owner password with bcrypt hash', async () => {
      process.env.OWNER_RECOVERY_TOKEN = 'RenderSecretRecoveryToken_2026_XYZ';
      const res = await fetch(`${BASE_URL}/api/auth/recover-owner-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'malikhemanta297@gmail.com',
          recoveryToken: 'RenderSecretRecoveryToken_2026_XYZ',
          newPassword: testSecretNewPassword,
          confirmPassword: testSecretNewPassword,
        }),
      });
      const data = await res.json();
      assert.strictEqual(res.status, 200);
      assert.strictEqual(data.success, true);
      assert(!data.passwordHash, 'passwordHash must NEVER be returned');
      assert(!data.password, 'Plaintext password must NEVER be returned');
    });

    // 8. Test one-time consumption: token cannot be immediately reused
    await testAsync('8. One-time token protection prevents immediate reuse of consumed token', async () => {
      const res = await fetch(`${BASE_URL}/api/auth/recover-owner-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'malikhemanta297@gmail.com',
          recoveryToken: 'RenderSecretRecoveryToken_2026_XYZ',
          newPassword: 'AnotherPassword@2026#Secure',
          confirmPassword: 'AnotherPassword@2026#Secure',
        }),
      });
      const data = await res.json();
      assert.strictEqual(res.status, 403);
      assert.strictEqual(data.success, false);
      assert(data.message.includes('already been used'), 'Should indicate token already used');
    });

    // 9. Test Owner login with the newly set password
    await testAsync('9. Owner can log in successfully with the newly configured password', async () => {
      const res = await fetch(`${BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: 'malikhemanta297@gmail.com',
          password: testSecretNewPassword,
          role: 'OWNER',
        }),
      });
      const data = await res.json();
      assert.strictEqual(res.status, 200);
      assert.strictEqual(data.success, true);
      assert.strictEqual(data.user.role, 'OWNER');
      assert.strictEqual(data.user.email, 'malikhemanta297@gmail.com');
      assert.strictEqual(data.user.status, 'ACTIVE');
      assert(!data.user.passwordHash, 'passwordHash must never be exposed');
    });

    // 10. Test Student and Faculty logins remain functional and completely unchanged
    await testAsync('10. Student and Faculty credentials remain functional and unchanged', async () => {
      // Student login
      const stuRes = await fetch(`${BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: 'student@kist.ac.in',
          password: 'Student@123',
          role: 'STUDENT',
        }),
      });
      const stuData = await stuRes.json();
      assert.strictEqual(stuRes.status, 200);
      assert.strictEqual(stuData.success, true);
      assert.strictEqual(stuData.user.role, 'STUDENT');

      // Faculty login
      const facRes = await fetch(`${BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: 'teacher@kist.ac.in',
          password: 'Teacher@123',
          role: 'TEACHER',
        }),
      });
      const facData = await facRes.json();
      assert.strictEqual(facRes.status, 200);
      assert.strictEqual(facData.success, true);
      assert.strictEqual(facData.user.role, 'TEACHER');
    });

    // 11. Test missing OWNER bootstrap: initializes exactly one OWNER account when none exists
    await testAsync('11. Missing OWNER bootstrap initializes exactly one OWNER account when none exists', async () => {
      const memoryUsers = await authController.getInMemoryUsers();
      const ownerIdx = memoryUsers.findIndex((u) => u.role === 'OWNER');
      if (ownerIdx !== -1) {
        memoryUsers.splice(ownerIdx, 1);
      }
      assert.strictEqual(memoryUsers.some((u) => u.role === 'OWNER'), false, 'Owner must be absent before bootstrap');

      const bootstrapToken = 'RenderSecretRecoveryToken_2026_Bootstrap';
      process.env.OWNER_RECOVERY_TOKEN = bootstrapToken;

      const res = await fetch(`${BASE_URL}/api/auth/recover-owner-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'malikhemanta297@gmail.com',
          recoveryToken: bootstrapToken,
          newPassword: 'BootstrappedOwner@2026#Secure',
          confirmPassword: 'BootstrappedOwner@2026#Secure',
        }),
      });

      const data = await res.json();
      assert.strictEqual(res.status, 200);
      assert.strictEqual(data.success, true);
      assert.strictEqual(data.action, 'BOOTSTRAP');
      assert(!data.passwordHash, 'passwordHash must never be exposed');
      assert(!data.recoveryToken, 'recoveryToken must never be exposed');

      const updatedMemoryUsers = await authController.getInMemoryUsers();
      const newOwner = updatedMemoryUsers.find((u) => u.email === 'malikhemanta297@gmail.com');
      assert(newOwner, 'Bootstrapped owner must exist');
      assert.strictEqual(newOwner.role, 'OWNER');
      assert.strictEqual(newOwner.status, 'ACTIVE');
      assert.strictEqual(newOwner.name, 'Hemanta Malik');

      // Verify newly bootstrapped owner can log in successfully
      const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: 'malikhemanta297@gmail.com',
          password: 'BootstrappedOwner@2026#Secure',
          role: 'OWNER',
        }),
      });
      const loginData = await loginRes.json();
      assert.strictEqual(loginRes.status, 200);
      assert.strictEqual(loginData.success, true);
      assert.strictEqual(loginData.user.role, 'OWNER');
    });

    // 12. Test duplicate owner prevention: reject creation when another OWNER has different email
    await testAsync('12. Duplicate owner prevention rejects creation when another OWNER has different email', async () => {
      const dupToken = 'RenderSecretRecoveryToken_2026_DuplicateTest';
      process.env.OWNER_RECOVERY_TOKEN = dupToken;

      const memoryUsers = await authController.getInMemoryUsers();
      const currentOwner = memoryUsers.find((u) => u.role === 'OWNER');
      assert(currentOwner, 'Current owner must exist');

      const originalEmail = currentOwner.email;
      currentOwner.email = 'other_owner@kist.ac.in';

      try {
        const res = await fetch(`${BASE_URL}/api/auth/recover-owner-password`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: 'malikhemanta297@gmail.com',
            recoveryToken: dupToken,
            newPassword: 'AnotherPassword@2026#Secure',
            confirmPassword: 'AnotherPassword@2026#Secure',
          }),
        });

        const data = await res.json();
        assert.strictEqual(res.status, 409);
        assert.strictEqual(data.success, false);
        assert(data.message.includes('already registered with a different email'), 'Must require owner reconciliation');
      } finally {
        currentOwner.email = originalEmail;
      }
    });

    // 13. Test non-owner account role collision: non-owner accounts cannot be recovered via Owner recovery
    await testAsync('13. Non-owner account role collision prevents recovering non-owner role', async () => {
      const collisionToken = 'RenderSecretRecoveryToken_2026_Collision';
      process.env.OWNER_RECOVERY_TOKEN = collisionToken;

      const memoryUsers = await authController.getInMemoryUsers();
      const currentOwner = memoryUsers.find((u) => u.role === 'OWNER');
      const originalRole = currentOwner.role;
      currentOwner.role = 'STUDENT';

      try {
        const res = await fetch(`${BASE_URL}/api/auth/recover-owner-password`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: 'malikhemanta297@gmail.com',
            recoveryToken: collisionToken,
            newPassword: 'CollisionPassword@2026#Secure',
            confirmPassword: 'CollisionPassword@2026#Secure',
          }),
        });

        const data = await res.json();
        assert.strictEqual(res.status, 400);
        assert.strictEqual(data.success, false);
        assert(data.message.includes('cannot be recovered via Owner recovery'), 'Must protect non-owner roles');
      } finally {
        currentOwner.role = originalRole;
      }
    });

    // 14. Test secrets protection: recovery endpoint never exposes sensitive data
    await testAsync('14. Recovery endpoint never exposes secrets (passwordHash, recoveryToken, JWT secrets)', async () => {
      const secretToken = 'RenderSecretRecoveryToken_2026_SecretsCheck';
      process.env.OWNER_RECOVERY_TOKEN = secretToken;

      const res = await fetch(`${BASE_URL}/api/auth/recover-owner-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'malikhemanta297@gmail.com',
          recoveryToken: secretToken,
          newPassword: 'SafeSecretPassword@2026#OK',
          confirmPassword: 'SafeSecretPassword@2026#OK',
        }),
      });

      const bodyText = await res.text();
      assert(!bodyText.includes('passwordHash'), 'Must not include passwordHash');
      assert(!bodyText.includes(secretToken), 'Must not reflect recoveryToken');
      assert(!bodyText.includes('mongodb'), 'Must not include mongodb URI');
      assert(!bodyText.includes(process.env.JWT_SECRET), 'Must not include JWT secret');
    });

    // 15. Test data preservation: Student and Faculty data remains untouched
    await testAsync('15. All existing Student and Faculty data remains intact and unchanged', async () => {
      const memoryUsers = await authController.getInMemoryUsers();
      const student = memoryUsers.find((u) => u.email === 'student@kist.ac.in');
      const teacher = memoryUsers.find((u) => u.email === 'teacher@kist.ac.in');

      assert(student, 'Student user must exist');
      assert.strictEqual(student.role, 'STUDENT');
      assert.strictEqual(student.userId, 'KIST-STU-001');

      assert(teacher, 'Faculty user must exist');
      assert.strictEqual(teacher.role, 'TEACHER');
      assert.strictEqual(teacher.userId, 'KIST-TCH-001');
    });

  } finally {
    if (server && server.listening) {
      server.close();
    }
  }

  console.log('-----------------------------------------------------------');
  console.log(`  OWNER RECOVERY TEST RESULT: ${passed}/${total} CHECKS PASSED`);
  console.log('===========================================================');
  if (passed !== total) {
    process.exit(1);
  }
}

if (require.main === module) {
  runTests();
}

module.exports = runTests;
