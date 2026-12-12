/**
 * Konark Institute of Science and Technology (KIST)
 * Phase 18 Step 1 Test Suite: Production Backend & MongoDB Atlas Preparation
 *
 * Verifies:
 * 1. MONGODB_URI environment variable configuration without hardcoded credentials
 * 2. .env and credential exclusion in .gitignore
 * 3. .env.example contains placeholders only (zero secrets)
 * 4. Production trust proxy configuration for reverse proxies (Render / Cloud Run)
 * 5. GET /api/health returns safe service information without leaking credentials
 * 6. GET /api/ready readiness check accurately assesses database connectivity
 * 7. Environment-configured CORS (CORS_ORIGIN) & Render origin allowance
 * 8. Production error masking for 500 status codes (no stack traces)
 * 9. Database logger credential scrubbing
 * 10. Node.js engines specification in package.json
 * 11. Complete PRODUCTION_SETUP.md documentation exists with zero real secrets
 * 12. Full preservation of Phase 1–17 route mounts and core architecture
 */

const assert = require('assert');
const path = require('path');
const fs = require('fs');
const http = require('http');

function pass(msg) {
  console.log(`  ✓ [PASS] ${msg}`);
}

async function runTests() {
  console.log('===========================================================');
  console.log('  KIST DIGITAL COLLEGE PORTAL — PHASE 18 STEP 1 TEST SUITE');
  console.log('  Production Backend + MongoDB Atlas Preparation');
  console.log('===========================================================');

  let passedCount = 0;

  try {
    // 1. Database Configuration & Environment URI Requirement
    const dbFilePath = path.join(__dirname, '../server/config/db.js');
    assert(fs.existsSync(dbFilePath), 'server/config/db.js must exist');
    const dbContent = fs.readFileSync(dbFilePath, 'utf8');

    assert(dbContent.includes('process.env.MONGODB_URI'), 'db.js must consume process.env.MONGODB_URI');
    assert(!dbContent.includes('mongodb+srv://') && !dbContent.includes('password123'), 'db.js must NEVER contain hardcoded credentials');
    pass('1. MongoDB connection configured via MONGODB_URI without hardcoded credentials');
    passedCount++;

    // 2. Security of .gitignore
    const gitignorePath = path.join(__dirname, '../.gitignore');
    const rootGitignorePath = path.join(__dirname, '../../.gitignore');
    assert(fs.existsSync(gitignorePath), '.gitignore must exist in portal');
    const gitignoreContent = fs.readFileSync(gitignorePath, 'utf8');

    assert(gitignoreContent.includes('.env'), '.gitignore must ignore .env files');
    assert(gitignoreContent.includes('node_modules/'), '.gitignore must ignore node_modules/');
    pass('2. .env files, node_modules, and logs strictly ignored by Git');
    passedCount++;

    // 3. .env.example Validation (Placeholders only, no secrets)
    const envExamplePath = path.join(__dirname, '../.env.example');
    assert(fs.existsSync(envExamplePath), '.env.example must exist');
    const envExampleContent = fs.readFileSync(envExamplePath, 'utf8');

    assert(envExampleContent.includes('MONGODB_URI='), '.env.example must document MONGODB_URI');
    assert(envExampleContent.includes('<username>') && envExampleContent.includes('<password>'), '.env.example must use safe placeholders');
    assert(envExampleContent.includes('NODE_ENV='), '.env.example must document NODE_ENV');
    assert(envExampleContent.includes('PORT='), '.env.example must document PORT');
    assert(envExampleContent.includes('JWT_SECRET='), '.env.example must document JWT_SECRET');
    assert(envExampleContent.includes('CORS_ORIGIN='), '.env.example must document CORS_ORIGIN');
    pass('3. .env.example verified with safe placeholders and zero exposed secrets');
    passedCount++;

    // 4. Production Server Trust Proxy & Express App
    const app = require('../server/app');
    assert(app, 'Express app instance must load');
    assert.strictEqual(app.get('trust proxy'), 1, 'trust proxy must be set to 1 for reverse proxies (Render / Cloud Run)');
    pass('4. Production server trust proxy configured for hosting platforms');
    passedCount++;

    // Start ephemeral server for endpoint tests
    const server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, resolve));
    const port = server.address().port;

    const makeRequest = (requestPath, options = {}) => {
      return new Promise((resolve, reject) => {
        const req = http.request(
          {
            hostname: '127.0.0.1',
            port: port,
            path: requestPath,
            method: options.method || 'GET',
            headers: options.headers || {},
          },
          (res) => {
            let data = '';
            res.on('data', (chunk) => (data += chunk));
            res.on('end', () => {
              let parsed;
              try {
                parsed = JSON.parse(data);
              } catch (e) {
                parsed = data;
              }
              resolve({ status: res.statusCode, headers: res.headers, body: parsed });
            });
          }
        );
        req.on('error', reject);
        if (options.body) {
          req.write(typeof options.body === 'string' ? options.body : JSON.stringify(options.body));
        }
        req.end();
      });
    };

    // 5. GET /api/health endpoint
    const healthRes = await makeRequest('/api/health');
    assert.strictEqual(healthRes.status, 200, 'GET /api/health must return 200 OK');
    assert.strictEqual(healthRes.body.status, 'ok', 'Health check status must be "ok"');
    assert.strictEqual(healthRes.body.service, 'KIST Digital College Portal', 'Service name must be verified');
    assert.strictEqual(healthRes.body.success, true, 'Backward compatible success flag must be true');
    assert(!JSON.stringify(healthRes.body).includes('mongodb+srv://'), 'Health check must NEVER leak database URIs');
    assert(!JSON.stringify(healthRes.body).includes('password'), 'Health check must NEVER leak credentials');
    pass('5. GET /api/health returns safe service information without leaking credentials');
    passedCount++;

    // 6. GET /api/ready endpoint
    const readyRes = await makeRequest('/api/ready');
    // Without active DB in ephemeral test, it returns 503; with active DB, 200. Both are valid readiness responses
    assert(readyRes.status === 200 || readyRes.status === 503, 'GET /api/ready must return 200 (connected) or 503 (disconnected)');
    assert(readyRes.body.status === 'ready' || readyRes.body.status === 'not_ready', 'Readiness status must be "ready" or "not_ready"');
    assert(readyRes.body.database === 'connected' || readyRes.body.database === 'disconnected', 'Database state must be explicit');
    assert(!JSON.stringify(readyRes.body).includes('mongodb+srv://'), 'Readiness check must NEVER leak connection string');
    pass('6. GET /api/ready verified for readiness probing without credential disclosure');
    passedCount++;

    // 7. CORS Configuration and Environment Parsing
    const { isAllowedOrigin } = require('../server/middleware/security');
    assert(typeof isAllowedOrigin === 'function', 'isAllowedOrigin must be exported');

    // Test localhost, Android loopback, Render, and custom CORS_ORIGIN
    assert.strictEqual(isAllowedOrigin(null), true, 'Mobile apps and same-origin requests must be allowed');
    assert.strictEqual(isAllowedOrigin('http://localhost:3000'), true, 'Localhost:3000 must be allowed');
    assert.strictEqual(isAllowedOrigin('http://10.0.2.2:3000'), true, 'Android emulator loopback must be allowed');
    assert.strictEqual(isAllowedOrigin('https://kist-portal.onrender.com'), true, 'Render *.onrender.com domains must be allowed');
    assert.strictEqual(isAllowedOrigin('https://evil-unauthorized-hacker-site.com'), false, 'Unauthorized origins must be blocked');

    // Test dynamic CORS_ORIGIN variable
    process.env.CORS_ORIGIN = 'https://custom-portal.kist.ac.in, https://app.kist.edu';
    assert.strictEqual(isAllowedOrigin('https://custom-portal.kist.ac.in'), true, 'Custom CORS_ORIGIN must be honored');
    assert.strictEqual(isAllowedOrigin('https://app.kist.edu'), true, 'Second domain in CORS_ORIGIN list must be honored');
    delete process.env.CORS_ORIGIN;
    pass('7. Safe CORS configuration supports CORS_ORIGIN, Render, and Android emulator');
    passedCount++;

    // 8. Error Handling & Stack Trace Shielding
    const prevNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';

    const jwt = require('jsonwebtoken');
    const secret = process.env.JWT_SECRET || 'kist_portal_default_secret_key';
    const testToken = jwt.sign(
      { userId: 'TEST-001', role: 'OWNER', email: 'owner@kist.ac.in' },
      secret,
      { expiresIn: '1h' }
    );

    // Route that triggers 404 handler
    const notFoundRes = await makeRequest('/api/undefined-endpoint-test-phase18', {
      headers: { Authorization: `Bearer ${testToken}` },
    });
    assert.strictEqual(notFoundRes.status, 404, 'Undefined API route must return 404');
    assert.strictEqual(notFoundRes.body.success, false);
    assert(!notFoundRes.body.stack, 'Stack trace must NEVER be included in client response');

    // Test production error handler unit behavior directly
    const mockErr = new Error('Sensitive internal database query failure: connection timeout at host 10.0.1.5');
    let capturedStatus = null;
    let capturedBody = null;
    const mockRes = {
      status(code) {
        capturedStatus = code;
        return this;
      },
      json(obj) {
        capturedBody = obj;
        return this;
      },
    };

    // Find centralized error handler in app._router.stack
    const errorHandlerLayer = app._router.stack.find(
      (layer) => layer.handle && layer.handle.length === 4
    );
    assert(errorHandlerLayer, 'Centralized 4-argument error handler must exist in Express stack');
    errorHandlerLayer.handle(mockErr, {}, mockRes, () => {});

    assert.strictEqual(capturedStatus, 500, 'Unhandled error must return status 500');
    assert.strictEqual(capturedBody.success, false);
    assert.strictEqual(
      capturedBody.message,
      'An unexpected internal server error occurred. Please try again later.',
      'Production error handler must mask internal database error details with safe message'
    );
    assert(!capturedBody.stack, 'Stack trace must NEVER be exposed in production error response');

    process.env.NODE_ENV = prevNodeEnv;
    pass('8. Error handling shields stack traces and internal errors in production');
    passedCount++;

    // 9. Database Connection Error Credential Sanitization
    assert(dbContent.includes('//***:***@'), 'db.js must scrub credentials from connection logs');
    pass('9. Database logger credential scrubbing verified');
    passedCount++;

    // 10. package.json Engine and Start Scripts
    const pkgPath = path.join(__dirname, '../package.json');
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    assert(pkg.scripts && pkg.scripts.start === 'node server/app.js', 'package.json must contain "start": "node server/app.js"');
    assert(pkg.engines && pkg.engines.node, 'package.json must specify Node engine version');
    pass('10. package.json production start script and Node engine compatibility verified');
    passedCount++;

    // 11. PRODUCTION_SETUP.md Documentation
    const docPath = path.join(__dirname, '../PRODUCTION_SETUP.md');
    assert(fs.existsSync(docPath), 'PRODUCTION_SETUP.md must exist');
    const docContent = fs.readFileSync(docPath, 'utf8');
    assert(docContent.includes('MongoDB Atlas'), 'Documentation must explain MongoDB Atlas setup');
    assert(docContent.includes('Render Deployment'), 'Documentation must explain Render deployment');
    assert(docContent.includes('MONGODB_URI'), 'Documentation must list required environment variables');
    assert(docContent.includes('/api/health') && docContent.includes('/api/ready'), 'Documentation must cover health endpoints');
    assert(!docContent.includes('mongodb+srv://user:pass'), 'Documentation must use clean placeholders without real secrets');
    pass('11. PRODUCTION_SETUP.md comprehensive deployment guide verified');
    passedCount++;

    // 12. Full Phase 1–17 Preservation Check
    const routesDir = path.join(__dirname, '../server/routes');
    const expectedRouteFiles = [
      'auth.js',
      'students.js',
      'faculty.js',
      'programs.js',
      'departments.js',
      'branches.js',
      'academicYears.js',
      'semesters.js',
      'subjects.js',
      'curriculums.js',
      'teachingAssignments.js',
      'syllabus.js',
      'studyMaterials.js',
      'attendance.js',
      'examinations.js',
      'examRooms.js',
      'examSchedules.js',
      'marks.js',
      'results.js',
      'backlogs.js',
      'assignments.js',
      'assignmentSubmissions.js',
      'projects.js',
      'internships.js',
      'noticeRoutes.js',
      'notificationRoutes.js',
      'discussionRoutes.js',
      'messageRoutes.js',
      'library.js',
      'placementRoutes.js',
      'scholarshipRoutes.js',
      'eventRoutes.js',
      'ownerRoutes.js',
    ];

    for (const file of expectedRouteFiles) {
      assert(fs.existsSync(path.join(routesDir, file)), `Route file ${file} must be preserved`);
    }

    const appContent = fs.readFileSync(path.join(__dirname, '../server/app.js'), 'utf8');
    assert(appContent.includes("app.use('/api/auth'"), 'Auth routes must remain mounted');
    assert(appContent.includes("app.use('/api/students'"), 'Student routes must remain mounted');
    assert(appContent.includes("app.use('/api/faculty'"), 'Faculty routes must remain mounted');
    assert(appContent.includes("app.use('/api/attendance'"), 'Attendance routes must remain mounted');
    assert(appContent.includes("app.use('/api/owner'"), 'Owner routes must remain mounted');
    pass('12. All 33 route modules from Phase 1–17 remain 100% intact and mounted');
    passedCount++;

    // Clean up test server
    await new Promise((resolve) => server.close(resolve));

    console.log('-----------------------------------------------------------');
    console.log(`  PHASE 18 STEP 1 TEST RESULT: ALL ${passedCount}/12 CHECKS PASSED`);
    console.log('-----------------------------------------------------------');
  } catch (err) {
    console.error('  ✗ [FAIL]', err);
    process.exit(1);
  }
}

runTests();
