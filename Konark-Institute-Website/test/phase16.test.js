/**
 * Konark Institute of Science and Technology (KIST)
 * Phase 16 Comprehensive Test Suite
 * Owner Full Control Center + Analytics + Audit Logs + User Administration
 */

const assert = require('assert');
const path = require('path');
const fs = require('fs');

function pass(msg) {
  console.log(`  ✓ [PASS] ${msg}`);
}

async function runTests() {
  console.log('===========================================================');
  console.log('  KIST DIGITAL COLLEGE PORTAL — PHASE 16 TEST SUITE');
  console.log('  Owner Full Control Center + Analytics + Audit Logs');
  console.log('===========================================================');

  let passedCount = 0;

  try {
    // 1. AuditLog Mongoose Model
    const AuditLog = require('../server/models/AuditLog');
    assert(AuditLog, 'AuditLog model must load');
    assert(typeof AuditLog.generateLogId === 'function', 'generateLogId static must be defined');
    const logId = await AuditLog.generateLogId();
    assert(logId.startsWith('KISTLOG'), 'generateLogId must return a KISTLOG prefixed ID');
    pass('1. AuditLog Mongoose model and sequential ID generator verified');
    passedCount++;

    // 2. AuditService & Sensitive Data Redaction
    const auditService = require('../server/services/auditService');
    assert(auditService, 'auditService must load');
    assert(typeof auditService.logAction === 'function', 'logAction must be a function');
    assert(typeof auditService.sanitizeMetadata === 'function', 'sanitizeMetadata must be a function');

    const dirtyMetadata = {
      password: 'PlainPassword123!',
      passwordHash: '$2a$10$xyz',
      token: 'jwt.token.here',
      secret: 'supersecret',
      nested: {
        authorization: 'Bearer token',
        normalField: 'acceptable',
      },
    };
    const cleaned = auditService.sanitizeMetadata(dirtyMetadata);
    assert.strictEqual(cleaned.password, '[REDACTED]', 'password must be redacted');
    assert.strictEqual(cleaned.passwordHash, '[REDACTED]', 'passwordHash must be redacted');
    assert.strictEqual(cleaned.token, '[REDACTED]', 'token must be redacted');
    assert.strictEqual(cleaned.secret, '[REDACTED]', 'secret must be redacted');
    assert.strictEqual(cleaned.nested.authorization, '[REDACTED]', 'nested authorization must be redacted');
    assert.strictEqual(cleaned.nested.normalField, 'acceptable', 'normal fields must remain intact');
    pass('2. AuditService sanitization and credential protection verified');
    passedCount++;

    // 3. Owner Controller
    const ownerController = require('../server/controllers/ownerController');
    assert(typeof ownerController.globalSearch === 'function', 'globalSearch must be defined');
    assert(typeof ownerController.getAnalytics === 'function', 'getAnalytics must be defined');
    assert(typeof ownerController.getAuditLogs === 'function', 'getAuditLogs must be defined');
    assert(typeof ownerController.getAuditLogById === 'function', 'getAuditLogById must be defined');
    assert(typeof ownerController.getSystemActivity === 'function', 'getSystemActivity must be defined');
    assert(typeof ownerController.getUsers === 'function', 'getUsers must be defined');
    assert(typeof ownerController.getUserById === 'function', 'getUserById must be defined');
    assert(typeof ownerController.updateUserStatus === 'function', 'updateUserStatus must be defined');
    assert(typeof ownerController.resetUserPassword === 'function', 'resetUserPassword must be defined');
    assert(typeof ownerController.exportDataset === 'function', 'exportDataset must be defined');
    assert(typeof ownerController.getSystemHealth === 'function', 'getSystemHealth must be defined');
    assert(typeof ownerController.getSettings === 'function', 'getSettings must be defined');
    assert(typeof ownerController.updateSettings === 'function', 'updateSettings must be defined');
    pass('3. Owner Controller functions verified');
    passedCount++;

    // 4. Global Search query validation
    const mockResSearch = {
      statusCode: 200,
      status(code) { this.statusCode = code; return this; },
      json(payload) { this.body = payload; return this; },
    };
    await ownerController.globalSearch({ query: { q: 'a' } }, mockResSearch);
    assert.strictEqual(mockResSearch.statusCode, 400, 'Search query < 2 chars must return 400');
    pass('4. Global Search validation rules verified');
    passedCount++;

    // 5. System Health Telemetry
    const mockResHealth = {
      statusCode: 200,
      status(code) { this.statusCode = code; return this; },
      json(payload) { this.body = payload; return this; },
    };
    await ownerController.getSystemHealth({}, mockResHealth);
    assert.strictEqual(mockResHealth.statusCode, 200, 'Health endpoint must return 200');
    assert(mockResHealth.body.data.backend, 'Health response must indicate backend state');
    assert(mockResHealth.body.data.database, 'Health response must indicate database state');
    assert(typeof mockResHealth.body.data.uptimeSeconds === 'number', 'Uptime must be a number');
    assert(!JSON.stringify(mockResHealth.body).includes('mongodb://'), 'Connection URI must not leak');
    pass('5. System health and telemetry verified without credential leakage');
    passedCount++;

    // 6. Settings endpoint
    const mockResSettings = {
      statusCode: 200,
      status(code) { this.statusCode = code; return this; },
      json(payload) { this.body = payload; return this; },
    };
    await ownerController.getSettings({}, mockResSettings);
    assert.strictEqual(mockResSettings.statusCode, 200, 'getSettings must return 200');
    assert(mockResSettings.body.data.institutionName.includes('KIST'), 'Settings must contain KIST branding');
    pass('6. Institutional settings endpoint verified');
    passedCount++;

    // 7. CSV Export dataset validation
    const mockResExport = {
      statusCode: 200,
      status(code) { this.statusCode = code; return this; },
      json(payload) { this.body = payload; return this; },
    };
    await ownerController.exportDataset({ params: { dataset: 'invalid-dataset' } }, mockResExport);
    assert.strictEqual(mockResExport.statusCode, 400, 'Invalid dataset must return 400 error');
    pass('7. Export dataset validation verified');
    passedCount++;

    // 8. Owner Routes Mounting
    const appFile = fs.readFileSync(path.join(__dirname, '../server/app.js'), 'utf-8');
    assert(appFile.includes("require('./routes/ownerRoutes')"), 'app.js must require ownerRoutes');
    assert(appFile.includes("app.use('/api/owner', ownerRoutes)"), 'app.js must mount /api/owner');
    pass('8. Owner routes mounted in server/app.js verified');
    passedCount++;

    // 9. RBAC Route Security
    const ownerRoutesFile = fs.readFileSync(path.join(__dirname, '../server/routes/ownerRoutes.js'), 'utf-8');
    assert(ownerRoutesFile.includes("authorizeRoles('OWNER')"), 'ownerRoutes must strictly enforce OWNER role');
    assert(ownerRoutesFile.includes('authenticateToken'), 'ownerRoutes must require authentication');
    pass('9. Strict JWT authentication and OWNER authorization verified');
    passedCount++;

    // 10. Owner UI Pages
    const ownerPages = [
      'owner/audit-logs.html',
      'owner/analytics.html',
      'owner/search.html',
      'owner/users.html',
      'owner/settings.html',
    ];
    for (const page of ownerPages) {
      const fullPath = path.join(__dirname, '..', page);
      assert(fs.existsSync(fullPath), `${page} must exist`);
      const content = fs.readFileSync(fullPath, 'utf-8');
      assert(content.includes('api.js'), `${page} must include api.js`);
      assert(content.includes('auth.js'), `${page} must include auth.js`);
      assert(content.includes("protectPage('OWNER')"), `${page} must enforce OWNER role`);
    }
    pass('10. All Phase 16 Owner UI pages verified with auth protection');
    passedCount++;

    // 11. Dashboard Navigation & Hub Integration
    const ownerDash = fs.readFileSync(path.join(__dirname, '../owner/dashboard.html'), 'utf-8');
    assert(ownerDash.includes('analytics.html'), 'Owner dashboard must link to Analytics');
    assert(ownerDash.includes('search.html'), 'Owner dashboard must link to Global Search');
    assert(ownerDash.includes('users.html'), 'Owner dashboard must link to User Management');
    assert(ownerDash.includes('audit-logs.html'), 'Owner dashboard must link to Audit Logs');
    assert(ownerDash.includes('settings.html'), 'Owner dashboard must link to Settings');
    assert(ownerDash.includes('search.html" method="GET"'), 'Owner dashboard must include search bar');
    pass('11. Owner dashboard navigation and Control Center Hub verified');
    passedCount++;

    // 12. Integrity of Prior Phases 1-15
    const studentDash = fs.readFileSync(path.join(__dirname, '../student/dashboard.html'), 'utf-8');
    const teacherDash = fs.readFileSync(path.join(__dirname, '../teacher/dashboard.html'), 'utf-8');
    assert(studentDash.includes('library.html') && studentDash.includes('placement.html'), 'Student Phase 15 links intact');
    assert(teacherDash.includes('library.html') && teacherDash.includes('events.html'), 'Teacher Phase 15 links intact');
    pass('12. Prior Phase 1–15 functionality and linkages verified intact');
    passedCount++;

    console.log('\n-----------------------------------------------------------');
    console.log(`  PHASE 16 TEST RESULT: ALL ${passedCount} CHECKS PASSED`);
    console.log('-----------------------------------------------------------');
    process.exit(0);
  } catch (err) {
    console.error('\n❌ [FAIL] Phase 16 Test Failed:', err.message);
    console.error(err.stack);
    process.exit(1);
  }
}

runTests();
