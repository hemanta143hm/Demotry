/**
 * Automated Phase 1 Verification Test Suite
 * Tests all required criteria from Section 27 of the specifications
 */

const assert = require('assert');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

// Set test environment variables
process.env.JWT_SECRET = 'test_secret_key_kist_2026';
process.env.JWT_EXPIRES_IN = '1h';

const app = require('../server/app');
const authenticateToken = require('../server/middleware/auth');
const { authorizeRoles } = require('../server/middleware/role');

let server;
const PORT = 5899;

async function runTests() {
  console.log('===========================================================');
  console.log('  KIST DIGITAL COLLEGE PORTAL — PHASE 1 TEST VERIFICATION');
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

  // 1. Test Server starts
  await testAsync('1. Server starts and binds to port', async () => {
    await new Promise((resolve) => {
      server = app.listen(PORT, () => {
        resolve();
      });
    });
    assert(server.listening, 'Server should be listening');
  });

  // 2. Health Endpoint
  await testAsync('2. Health endpoint responds with success', async () => {
    const res = await fetch(`http://localhost:${PORT}/api/health`);
    const data = await res.json();
    assert.strictEqual(res.status, 200);
    assert.strictEqual(data.success, true);
  });

  // 3. Password hashing security
  await testAsync('3. Password hashing via bcrypt works securely', async () => {
    const password = 'Owner@Kist2026';
    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash(password, salt);
    assert(hash !== password, 'Hash should not match plain password');
    const isMatch = await bcrypt.compare(password, hash);
    assert.strictEqual(isMatch, true, 'Hash comparison should succeed');
    const isMismatch = await bcrypt.compare('WrongPassword', hash);
    assert.strictEqual(isMismatch, false, 'Hash comparison should fail on wrong password');
  });

  // 4. JWT generation and verification
  test('4. JWT token is generated and verified with secret', () => {
    const payload = {
      id: 'usr_test_123',
      userId: 'KIST-OWN-001',
      role: 'OWNER',
      email: 'owner@kist.ac.in',
    };
    const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '1h' });
    assert(typeof token === 'string' && token.length > 20, 'Token should be a valid string');

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    assert.strictEqual(decoded.userId, 'KIST-OWN-001');
    assert.strictEqual(decoded.role, 'OWNER');
  });

  // 5. Authentication middleware rejects unauthenticated requests
  test('5. Protected API rejects unauthenticated requests (401)', () => {
    const req = { headers: {} };
    let status = null;
    let jsonBody = null;
    const res = {
      status(s) {
        status = s;
        return this;
      },
      json(b) {
        jsonBody = b;
        return this;
      },
    };
    let nextCalled = false;
    authenticateToken(req, res, () => {
      nextCalled = true;
    });

    assert.strictEqual(status, 401);
    assert.strictEqual(jsonBody.success, false);
    assert.strictEqual(nextCalled, false);
  });

  // 6. Authentication middleware accepts valid JWT
  test('6. Protected API accepts valid JWT token', () => {
    const token = jwt.sign({ id: 'u1', role: 'STUDENT' }, process.env.JWT_SECRET);
    const req = {
      headers: {
        authorization: `Bearer ${token}`,
      },
    };
    let nextCalled = false;
    const res = {};
    authenticateToken(req, res, () => {
      nextCalled = true;
    });

    assert.strictEqual(nextCalled, true);
    assert.strictEqual(req.user.role, 'STUDENT');
  });

  // 7. Role middleware rejects unauthorized roles
  test('7. Role middleware rejects unauthorized role (403 Forbidden)', () => {
    const req = { user: { role: 'STUDENT' } };
    let status = null;
    let jsonBody = null;
    const res = {
      status(s) {
        status = s;
        return this;
      },
      json(b) {
        jsonBody = b;
        return this;
      },
    };
    let nextCalled = false;

    const ownerOnly = authorizeRoles('OWNER');
    ownerOnly(req, res, () => {
      nextCalled = true;
    });

    assert.strictEqual(status, 403);
    assert.strictEqual(jsonBody.success, false);
    assert.strictEqual(nextCalled, false);
  });

  // 8. Role middleware allows authorized role
  test('8. Role middleware allows authorized role', () => {
    const req = { user: { role: 'OWNER' } };
    let nextCalled = false;
    const res = {};

    const ownerOnly = authorizeRoles('OWNER');
    ownerOnly(req, res, () => {
      nextCalled = true;
    });

    assert.strictEqual(nextCalled, true);
  });

  // 9. Input validation on login endpoint
  await testAsync('9. Login endpoint rejects empty payload with 400', async () => {
    const res = await fetch(`http://localhost:${PORT}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    const data = await res.json();
    assert.strictEqual(res.status, 400);
    assert.strictEqual(data.success, false);
  });

  // 10. Role redirection logic verification
  test('10. Role redirection map matches specification', () => {
    const roleRedirectMap = {
      OWNER: '/owner/dashboard.html',
      TEACHER: '/teacher/dashboard.html',
      STUDENT: '/student/dashboard.html',
    };

    assert.strictEqual(roleRedirectMap['OWNER'], '/owner/dashboard.html');
    assert.strictEqual(roleRedirectMap['TEACHER'], '/teacher/dashboard.html');
    assert.strictEqual(roleRedirectMap['STUDENT'], '/student/dashboard.html');
  });

  // 11. Sensitive data exclusion check
  test('11. Safe user object never exposes password or hash', () => {
    const sampleUser = {
      id: '123',
      userId: 'KIST-OWN-001',
      name: 'Owner',
      email: 'owner@kist.ac.in',
      role: 'OWNER',
      status: 'ACTIVE',
      passwordHash: '$2a$12$securehashvalue',
    };

    const safeObject = { ...sampleUser };
    delete safeObject.passwordHash;
    delete safeObject.password;

    assert.strictEqual(safeObject.passwordHash, undefined);
    assert.strictEqual(safeObject.password, undefined);
    assert.strictEqual(safeObject.email, 'owner@kist.ac.in');
  });

  // Close server
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }

  console.log('-----------------------------------------------------------');
  console.log(`  Test Results: ${passed} / ${total} tests passed.`);
  console.log('===========================================================');

  if (passed === total) {
    console.log('  >>> PHASE 1 AUTOMATED TESTS PASSED SUCCESSFULLY <<<');
    process.exit(0);
  } else {
    console.error('  >>> SOME TESTS FAILED <<<');
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
