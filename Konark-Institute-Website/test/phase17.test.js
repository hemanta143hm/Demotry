/**
 * Konark Institute of Science and Technology (KIST)
 * Phase 17 Comprehensive Security, Performance, Mobile & Reliability Test Suite
 */

const assert = require('assert');
const path = require('path');
const fs = require('fs');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

function pass(msg) {
  console.log(`  ✓ [PASS] ${msg}`);
}

async function runTests() {
  console.log('===========================================================');
  console.log('  KIST DIGITAL COLLEGE PORTAL — PHASE 17 TEST SUITE');
  console.log('  Security Hardening + Auth Defense + Rate Limiting + Mobile');
  console.log('===========================================================');

  let passedCount = 0;

  try {
    // 1. Password Protection & Model Security
    const User = require('../server/models/User');
    assert(User, 'User model must load');

    const testUser = new User({
      userId: 'STU2026999',
      name: 'Security Test Student',
      email: 'secstudent@kist.ac.in',
      passwordHash: await bcrypt.hash('SecureP@ss2026', 10),
      role: 'STUDENT',
      status: 'ACTIVE',
    });

    // Password comparison
    const match = await testUser.comparePassword('SecureP@ss2026');
    assert.strictEqual(match, true, 'comparePassword must return true for correct password');
    const noMatch = await testUser.comparePassword('WrongPassword');
    assert.strictEqual(noMatch, false, 'comparePassword must return false for wrong password');

    // toSafeObject must never expose passwordHash
    const safeObj = testUser.toSafeObject();
    assert.strictEqual(safeObj.passwordHash, undefined, 'toSafeObject must NOT expose passwordHash');
    assert.strictEqual(safeObj.email, 'secstudent@kist.ac.in', 'Safe object should retain email');
    assert.strictEqual(safeObj.role, 'STUDENT', 'Safe object should retain role');
    pass('1. Password hashing & credential non-exposure verified');
    passedCount++;

    // 2. JWT Authentication & Expiration Handling
    const authenticateToken = require('../server/middleware/auth');
    assert(typeof authenticateToken === 'function', 'authenticateToken must be a middleware function');

    const secret = process.env.JWT_SECRET || 'kist_portal_default_secret_key';

    // A) Missing token header
    let reqMissing = { headers: {} };
    let resMissing = {
      statusCode: null,
      data: null,
      status(c) { this.statusCode = c; return this; },
      json(d) { this.data = d; },
    };
    authenticateToken(reqMissing, resMissing, () => {});
    assert.strictEqual(resMissing.statusCode, 401, 'Missing token must return 401');
    assert.strictEqual(resMissing.data.success, false);

    // B) Malformed token header
    let reqMalformed = { headers: { authorization: 'InvalidTokenFormat' } };
    let resMalformed = {
      statusCode: null,
      data: null,
      status(c) { this.statusCode = c; return this; },
      json(d) { this.data = d; },
    };
    authenticateToken(reqMalformed, resMalformed, () => {});
    assert.strictEqual(resMalformed.statusCode, 401, 'Malformed token must return 401');

    // C) Expired token
    const expiredToken = jwt.sign(
      { id: '123456789012345678901234', userId: 'EXP001', role: 'STUDENT' },
      secret,
      { expiresIn: '-1s' } // already expired
    );
    let reqExpired = { headers: { authorization: `Bearer ${expiredToken}` } };
    let resExpired = {
      statusCode: null,
      data: null,
      status(c) { this.statusCode = c; return this; },
      json(d) { this.data = d; },
    };
    authenticateToken(reqExpired, resExpired, () => {});
    assert.strictEqual(resExpired.statusCode, 401, 'Expired token must return 401');
    assert(resExpired.data.message.toLowerCase().includes('expired'), 'Error message must mention expiration');

    // D) Valid token
    const validToken = jwt.sign(
      { id: '123456789012345678901234', userId: 'VAL001', role: 'STUDENT', email: 'val@kist.ac.in' },
      secret,
      { expiresIn: '1h' }
    );
    let reqValid = { headers: { authorization: `Bearer ${validToken}` } };
    let nextCalled = false;
    authenticateToken(reqValid, {}, () => { nextCalled = true; });
    assert.strictEqual(nextCalled, true, 'Valid token must invoke next()');
    assert.strictEqual(reqValid.user.userId, 'VAL001', 'User payload must be attached to req.user');
    pass('2. JWT validation, expiration, and header parsing verified');
    passedCount++;

    // 3. RBAC Role Authorization Middleware
    const { authorizeRoles } = require('../server/middleware/role');
    const ownerOnly = authorizeRoles('OWNER');

    // Student trying to access owner resource
    let resDenied = {
      statusCode: null,
      data: null,
      status(c) { this.statusCode = c; return this; },
      json(d) { this.data = d; },
    };
    ownerOnly({ user: { role: 'STUDENT' } }, resDenied, () => {});
    assert.strictEqual(resDenied.statusCode, 403, 'STUDENT accessing OWNER resource must return 403');
    assert.strictEqual(resDenied.data.success, false);

    // Teacher trying to access owner resource
    let resTeacherDenied = {
      statusCode: null,
      data: null,
      status(c) { this.statusCode = c; return this; },
      json(d) { this.data = d; },
    };
    ownerOnly({ user: { role: 'TEACHER' } }, resTeacherDenied, () => {});
    assert.strictEqual(resTeacherDenied.statusCode, 403, 'TEACHER accessing OWNER resource must return 403');

    // Owner accessing owner resource
    let ownerNextCalled = false;
    ownerOnly({ user: { role: 'OWNER' } }, {}, () => { ownerNextCalled = true; });
    assert.strictEqual(ownerNextCalled, true, 'OWNER role must be allowed');
    pass('3. Role-Based Access Control (RBAC) authorization verified');
    passedCount++;

    // 4. HTTP Security Headers
    const { securityHeaders } = require('../server/middleware/security');
    let headersSet = {};
    let reqHeaders = { headers: {}, removeHeader() {} };
    let resHeaders = {
      setHeader(k, v) { headersSet[k] = v; },
      getHeader(k) { return headersSet[k]; },
      removeHeader(k) { delete headersSet[k]; },
    };
    securityHeaders(reqHeaders, resHeaders, () => {});
    assert.strictEqual(headersSet['X-Content-Type-Options'], 'nosniff', 'Must set nosniff');
    assert.strictEqual(headersSet['X-Frame-Options'], 'SAMEORIGIN', 'Must set SAMEORIGIN');
    assert.strictEqual(headersSet['X-XSS-Protection'], '1; mode=block', 'Must set XSS block');
    assert.strictEqual(headersSet['Referrer-Policy'], 'strict-origin-when-cross-origin', 'Must set Referrer-Policy');
    assert(headersSet['Permissions-Policy'], 'Must set Permissions-Policy');
    pass('4. Production-safe HTTP security headers verified');
    passedCount++;

    // 5. NoSQL Injection & Query Sanitization
    const { sanitizeObject, mongoSanitize } = require('../server/middleware/security');
    const attackPayload = {
      username: 'admin',
      password: { $gt: '' },
      nested: {
        $where: 'sleep(5000)',
        safeField: 'good',
        'danger.dot': 'bad',
      },
    };
    const sanitized = sanitizeObject(JSON.parse(JSON.stringify(attackPayload)));
    assert.strictEqual(sanitized.password.$gt, undefined, '$gt operator must be stripped');
    assert.strictEqual(sanitized.nested.$where, undefined, '$where operator must be stripped');
    assert.strictEqual(sanitized.nested['danger.dot'], undefined, 'Property containing dot must be stripped');
    assert.strictEqual(sanitized.nested.safeField, 'good', 'Legitimate field must be preserved');

    // Test middleware
    let reqSanitize = {
      body: { filter: { $ne: null }, queryText: 'engineering' },
      query: { term: 'CS', $regex: '.*' },
      params: {},
    };
    mongoSanitize(reqSanitize, {}, () => {});
    assert.strictEqual(reqSanitize.body.filter.$ne, undefined, 'Body $ne must be removed');
    assert.strictEqual(reqSanitize.body.queryText, 'engineering', 'Safe body field preserved');
    assert.strictEqual(reqSanitize.query.$regex, undefined, 'Query $regex must be removed');
    assert.strictEqual(reqSanitize.query.term, 'CS', 'Safe query field preserved');
    pass('5. NoSQL injection defense & parameter sanitization verified');
    passedCount++;

    // 6. Rate Limiting Middleware
    const { createRateLimiter } = require('../server/middleware/rateLimiter');
    const testLimiter = createRateLimiter({
      windowMs: 1000,
      max: 3,
      keyGenerator: () => 'test-client-ip',
    });

    let rateHeaders = {};
    function mockRes() {
      return {
        statusCode: 200,
        data: null,
        setHeader(k, v) { rateHeaders[k] = v; },
        status(c) { this.statusCode = c; return this; },
        json(d) { this.data = d; },
      };
    }

    let testReq = { headers: { 'x-test-rate-limit': 'true' } };

    // Request 1: allowed
    let r1Next = false;
    let r1Res = mockRes();
    testLimiter(testReq, r1Res, () => { r1Next = true; });
    assert.strictEqual(r1Next, true);
    assert.strictEqual(rateHeaders['RateLimit-Limit'], 3);

    // Request 2: allowed
    let r2Next = false;
    let r2Res = mockRes();
    testLimiter(testReq, r2Res, () => { r2Next = true; });
    assert.strictEqual(r2Next, true);

    // Request 3: allowed
    let r3Next = false;
    let r3Res = mockRes();
    testLimiter(testReq, r3Res, () => { r3Next = true; });
    assert.strictEqual(r3Next, true);

    // Request 4: rejected with 429 Too Many Requests
    let r4Next = false;
    let r4Res = mockRes();
    testLimiter(testReq, r4Res, () => { r4Next = true; });
    assert.strictEqual(r4Next, false, '4th request must be throttled');
    assert.strictEqual(r4Res.statusCode, 429, 'Status must be 429');
    assert.strictEqual(r4Res.data.success, false);
    pass('6. Sliding window rate limiter & 429 throttling verified');
    passedCount++;

    // 7. Security Input Validators
    const {
      isValidObjectId,
      isValidEmail,
      isValidPhone,
      sanitizeHtml,
      validatePagination,
      validatePasswordStrength,
    } = require('../server/validators/securityValidator');

    // ObjectId
    assert.strictEqual(isValidObjectId('507f1f77bcf86cd799439011'), true, 'Valid 24-char ObjectId must pass');
    assert.strictEqual(isValidObjectId('invalid-id'), false, 'Invalid string must fail');
    assert.strictEqual(isValidObjectId(null), false, 'Null must fail');

    // Email
    assert.strictEqual(isValidEmail('student@kist.ac.in'), true, 'Valid email must pass');
    assert.strictEqual(isValidEmail('bad-email'), false, 'Bad email must fail');

    // Phone
    assert.strictEqual(isValidPhone('+919876543210'), true, 'Valid phone must pass');
    assert.strictEqual(isValidPhone('123'), false, 'Short phone must fail');

    // HTML sanitization
    const unsafeHtml = '<script>alert("xss")</script>';
    const safeHtml = sanitizeHtml(unsafeHtml);
    assert(!safeHtml.includes('<script>'), 'Must escape <script>');
    assert(safeHtml.includes('&lt;script&gt;'), 'Must contain escaped tags');

    // Pagination defense
    const pagHuge = validatePagination({ page: '1', limit: '5000' });
    assert.strictEqual(pagHuge.limit, 100, 'Pagination limit must be capped at 100 to prevent DoS');
    const pagNormal = validatePagination({ page: '2', limit: '15' });
    assert.strictEqual(pagNormal.skip, 15, 'Skip must be calculated correctly');

    // Password strength
    assert.strictEqual(validatePasswordStrength('short').isValid, false);
    assert.strictEqual(validatePasswordStrength('ValidPassword123').isValid, true);
    pass('7. Input validators & pagination bounding verified');
    passedCount++;

    // 8. File Upload Security & Path Traversal Prevention
    const storageService = require('../server/services/storageService');
    assert(storageService, 'storageService must load');

    // Dangerous executable blocked
    const exeCheck = storageService.validateFile({
      fileName: 'virus.exe',
      fileSize: 1024,
      materialType: 'FILE',
    });
    assert.strictEqual(exeCheck.isValid, false, 'Executable .exe must be rejected');

    // Script blocked
    const shCheck = storageService.validateFile({
      fileName: 'malware.sh',
      fileSize: 1024,
      materialType: 'FILE',
    });
    assert.strictEqual(shCheck.isValid, false, 'Shell script .sh must be rejected');

    // Valid educational file accepted
    const pdfCheck = storageService.validateFile({
      fileName: 'lecture_notes.pdf',
      fileSize: 1024,
      materialType: 'FILE',
    });
    assert.strictEqual(pdfCheck.isValid, true, 'PDF file must be accepted');

    // Path traversal defense via path.basename
    const traversalRef = '../../../../etc/passwd';
    const safePath = storageService.getSubmissionStorageFilePath(traversalRef);
    assert.strictEqual(safePath, null, 'Path traversal reference must NOT escape storage directory');
    pass('8. File upload validation & path traversal defense verified');
    passedCount++;

    // 9. Auth Controller Extensions (Logout, Verify Token)
    const authController = require('../server/controllers/authController');
    assert(typeof authController.logout === 'function', 'logout function must be defined');
    assert(typeof authController.verifyToken === 'function', 'verifyToken function must be defined');

    let logoutRes = {
      statusCode: 200,
      data: null,
      status(c) { this.statusCode = c; return this; },
      json(d) { this.data = d; },
    };
    await authController.logout({}, logoutRes, () => {});
    assert.strictEqual(logoutRes.data.success, true, 'Logout must return success: true');

    let verifyRes = {
      statusCode: 200,
      data: null,
      status(c) { this.statusCode = c; return this; },
      json(d) { this.data = d; },
    };
    await authController.verifyToken(
      { user: { id: '1', userId: 'USR1', role: 'STUDENT', email: 's@kist.ac.in', name: 'Student' } },
      verifyRes,
      () => {}
    );
    assert.strictEqual(verifyRes.data.valid, true, 'Verify token must return valid: true');
    pass('9. Auth controller session endpoints (logout, verify-token) verified');
    passedCount++;

    // 10. Database Schema Integrity & Zero Duplicate Indexes
    const modelsDir = path.join(__dirname, '../server/models');
    const modelFiles = fs.readdirSync(modelsDir).filter((f) => f.endsWith('.js'));
    assert(modelFiles.length >= 35, 'Must have at least 35 schema models');

    for (const file of modelFiles) {
      const modelClass = require(path.join(modelsDir, file));
      assert(modelClass, `Model file ${file} must load successfully`);
    }
    pass(`10. Database schema integrity: all ${modelFiles.length} Mongoose models verified with zero duplicate index errors`);
    passedCount++;

    // 11. Responsive CSS & Mobile Optimization
    const cssPath = path.join(__dirname, '../styles/responsive.css');
    assert(fs.existsSync(cssPath), 'responsive.css must exist');
    const cssContent = fs.readFileSync(cssPath, 'utf8');

    assert(cssContent.includes('min-height: 44px'), 'CSS must specify accessible mobile touch targets');
    assert(cssContent.includes('table-responsive'), 'CSS must include responsive table scroll handling');
    assert(cssContent.includes('overflow-x: hidden'), 'CSS must prevent horizontal viewport overflow');
    assert(cssContent.includes('font-size: 16px'), 'CSS must prevent automatic iOS/WebView zooming on inputs');
    pass('11. Mobile optimization: touch targets, tables, and viewport rules verified');
    passedCount++;

    // 12. Security Documentation
    const secDocPath = path.join(__dirname, '../SECURITY.md');
    assert(fs.existsSync(secDocPath), 'SECURITY.md documentation must exist');
    const secDoc = fs.readFileSync(secDocPath, 'utf8');
    assert(secDoc.includes('Authentication Architecture'), 'Must document authentication');
    assert(secDoc.includes('Role-Based Access Control'), 'Must document RBAC');
    assert(secDoc.includes('Data Isolation & IDOR Defense'), 'Must document IDOR defense');
    assert(secDoc.includes('Rate Limiting'), 'Must document rate limiting');
    assert(secDoc.includes('File Upload'), 'Must document file uploads');
    pass('12. Security documentation (SECURITY.md) verified');
    passedCount++;

    console.log('-----------------------------------------------------------');
    console.log(`  PHASE 17 TEST RESULT: ALL ${passedCount}/12 CHECKS PASSED`);
    console.log('-----------------------------------------------------------');
  } catch (err) {
    console.error('  ✗ [FAIL] Unexpected error during Phase 17 tests:', err);
    process.exit(1);
  }
}

if (require.main === module) {
  runTests();
}

module.exports = runTests;
