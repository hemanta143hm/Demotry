/**
 * Phase 20.3 Verification Test Suite
 * Access Control Correction, Public Admissions System, and Role-Gated Campus Live Chat
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const http = require('http');
const jwt = require('jsonwebtoken');

const rootDir = path.resolve(__dirname, '..');
const appAssetsDir = path.resolve(rootDir, '..', 'app', 'src', 'main', 'assets');
const JWT_SECRET = process.env.JWT_SECRET || 'kist_portal_default_secret_key';

let passed = 0;
let failed = 0;

async function check(desc, fn) {
  try {
    await fn();
    console.log(`  ✓ ${desc}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ ${desc}`);
    console.error(`    -> ${err.message}`);
    failed++;
  }
}

// Generate test JWT helper
function makeToken(payload, secret = JWT_SECRET, options = { expiresIn: '1h' }) {
  return jwt.sign(payload, secret, options);
}

// Test request helper for Express app
function doRequest(app, method, url, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      const reqHeaders = {
        'x-test-suite': 'phase20_3',
        ...headers,
      };
      if (body && typeof body === 'object') {
        reqHeaders['Content-Type'] = 'application/json';
      }

      const req = http.request(
        {
          hostname: '127.0.0.1',
          port,
          path: url,
          method,
          headers: reqHeaders,
        },
        (res) => {
          let rawData = '';
          res.on('data', (chunk) => {
            rawData += chunk;
          });
          res.on('end', () => {
            server.close();
            let json = null;
            try {
              json = JSON.parse(rawData);
            } catch (e) {
              json = rawData;
            }
            resolve({ statusCode: res.statusCode, headers: res.headers, body: json });
          });
        }
      );

      req.on('error', (e) => {
        server.close();
        reject(e);
      });

      if (body) {
        req.write(typeof body === 'object' ? JSON.stringify(body) : body);
      }
      req.end();
    });
  });
}

async function runPhase20_3Tests() {
  console.log('\n======================================================');
  console.log('  KIST DIGITAL COLLEGE PORTAL — PHASE 20.3 VERIFICATION');
  console.log('  Access Control & Admissions System Test Suite');
  console.log('======================================================\n');

  // Load Express application
  let app;
  try {
    app = require('../server/app');
  } catch (e) {
    console.error('Failed to load server/app.js:', e);
    process.exit(1);
  }

  // --- SECTION 1: PUBLIC HOME ARCHITECTURE ---
  console.log('--- Section 1: Public Home Architecture (index.html) ---');

  await check('Public Home contains "Explore Programs" CTA', async () => {
    const homeHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
    assert.ok(homeHtml.includes('Explore Programs'), 'Must contain Explore Programs CTA');
    assert.ok(homeHtml.includes('href="#programs"'), 'Must link to programs section');
  });

  await check('Public Home contains "Apply for Admission" CTA linking to admission.html', async () => {
    const homeHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
    assert.ok(homeHtml.includes('Apply for Admission'), 'Must have Apply for Admission CTA');
    assert.ok(homeHtml.includes('href="admission.html"'), 'Must link to admission.html');
  });

  await check('Public Home contains Student, Faculty, and Admin Login buttons', async () => {
    const homeHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
    assert.ok(homeHtml.includes('btn-login-student'), 'Must have Student Login CTA');
    assert.ok(homeHtml.includes('btn-login-faculty'), 'Must have Faculty Login CTA');
    assert.ok(homeHtml.includes('btn-login-admin'), 'Must have Admin Login CTA');
  });

  await check('Public Home has NO Campus Live Chat button or link', async () => {
    const homeHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
    assert.ok(
      !homeHtml.includes('student/live-chat.html'),
      'Public home page must NOT have a link to student/live-chat.html'
    );
    assert.ok(
      !homeHtml.includes('⚡ Campus Live Chat'),
      'Public home page must NOT display Campus Live Chat button'
    );
  });

  await check('Public Home navigation menu and footer include Admission links', async () => {
    const homeHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
    assert.ok(homeHtml.includes('admission.html'), 'Nav menu or footer must link to admission.html');
  });

  // --- SECTION 2: PUBLIC ADMISSIONS WEB PAGE & API ---
  console.log('\n--- Section 2: Public Admissions System ---');

  await check('Public admission.html page exists and contains application form', async () => {
    const admPath = path.join(rootDir, 'admission.html');
    assert.ok(fs.existsSync(admPath), 'admission.html must exist');
    const html = fs.readFileSync(admPath, 'utf8');
    assert.ok(html.includes('admission-form'), 'Must contain admission-form');
    assert.ok(html.includes('fullName'), 'Must have fullName field');
    assert.ok(html.includes('email'), 'Must have email field');
    assert.ok(html.includes('phone'), 'Must have phone field');
    assert.ok(html.includes('program'), 'Must have program selector');
    assert.ok(html.includes('branch'), 'Must have branch selector');
    assert.ok(html.includes('/api/admission/apply'), 'Must call /api/admission/apply endpoint');
  });

  await check('POST /api/admission/apply allows anonymous submission without login (HTTP 201)', async () => {
    const payload = {
      fullName: 'Ananya Mohapatra',
      email: 'ananya.test2026@example.com',
      phone: '+91 9876543210',
      program: 'B.Tech',
      branch: 'Computer Science & Engineering (CSE)',
      tenthPercentage: 88.5,
      twelfthPercentage: 86.2,
      entranceExam: 'JEE Main',
      entranceScore: 'Rank 12040',
      guardianName: 'Dr. S. Mohapatra',
      guardianPhone: '+91 9437012345',
      city: 'Bhubaneswar',
      state: 'Odisha',
      pincode: '751024',
    };

    const res = await doRequest(app, 'POST', '/api/admission/apply', payload);
    assert.strictEqual(res.statusCode, 201, `Expected HTTP 201, got ${res.statusCode}`);
    assert.strictEqual(res.body.success, true);
    assert.ok(res.body.applicationId.startsWith('ADM-'), 'Should return formatted Application ID');
    assert.strictEqual(res.body.data.fullName, 'Ananya Mohapatra');
    assert.strictEqual(res.body.data.status, 'SUBMITTED');
  });

  await check('POST /api/admission/apply validates required fields and rejects empty payloads (HTTP 400)', async () => {
    const invalidPayload = {
      fullName: '',
      email: 'invalid-email',
    };

    const res = await doRequest(app, 'POST', '/api/admission/apply', invalidPayload);
    assert.strictEqual(res.statusCode, 400, `Expected HTTP 400, got ${res.statusCode}`);
    assert.strictEqual(res.body.success, false);
  });

  await check('Submitting admission application does NOT create a student/user account', async () => {
    // Check that User collection does not have an account for the applicant
    const User = require('../server/models/User');
    const mongoose = require('mongoose');
    if (mongoose.connection && mongoose.connection.readyState === 1) {
      const user = await User.findOne({ email: 'ananya.test2026@example.com' });
      assert.strictEqual(user, null, 'Applicant email must not be registered as a user');
    }
  });

  // --- SECTION 3: ADMISSION ACCESS CONTROL ---
  console.log('\n--- Section 3: Admission Management Access Control ---');

  await check('Anonymous request to GET /api/admission/applications is denied (HTTP 401)', async () => {
    const res = await doRequest(app, 'GET', '/api/admission/applications');
    assert.strictEqual(res.statusCode, 401, 'Anonymous request must return 401');
  });

  await check('Student role request to GET /api/admission/applications is denied (HTTP 403)', async () => {
    const studentToken = makeToken({ userId: 'STU-001', role: 'STUDENT', name: 'Student One' });
    const res = await doRequest(app, 'GET', '/api/admission/applications', null, {
      Authorization: `Bearer ${studentToken}`,
    });
    assert.strictEqual(res.statusCode, 403, 'Student must be denied access to applications');
  });

  await check('Teacher/Faculty role request to GET /api/admission/applications is denied (HTTP 403)', async () => {
    const facultyToken = makeToken({ userId: 'FAC-001', role: 'TEACHER', name: 'Faculty One' });
    const res = await doRequest(app, 'GET', '/api/admission/applications', null, {
      Authorization: `Bearer ${facultyToken}`,
    });
    assert.strictEqual(res.statusCode, 403, 'Faculty must be denied access to applications');
  });

  let savedAppId = null;
  await check('Owner role request to GET /api/admission/applications is allowed (HTTP 200)', async () => {
    const ownerToken = makeToken({ userId: 'OWNER-001', role: 'OWNER', name: 'Dr. Owner' });
    const res = await doRequest(app, 'GET', '/api/admission/applications', null, {
      Authorization: `Bearer ${ownerToken}`,
    });
    assert.strictEqual(res.statusCode, 200, 'Owner must have access to admission applications');
    assert.strictEqual(res.body.success, true);
    assert.ok(Array.isArray(res.body.applications), 'Should return list of applications');
    if (res.body.applications.length > 0) {
      savedAppId = res.body.applications[0].applicationId;
    }
  });

  await check('Admin role request to GET /api/admission/applications is allowed (HTTP 200)', async () => {
    const adminToken = makeToken({ userId: 'ADMIN-001', role: 'ADMIN', name: 'Admin One' });
    const res = await doRequest(app, 'GET', '/api/admission/applications', null, {
      Authorization: `Bearer ${adminToken}`,
    });
    assert.strictEqual(res.statusCode, 200, 'Admin must have access to admission applications');
    assert.strictEqual(res.body.success, true);
  });

  await check('Owner can update application review status via PATCH (HTTP 200)', async () => {
    if (!savedAppId) {
      // Create an application to update
      const createRes = await doRequest(app, 'POST', '/api/admission/apply', {
        fullName: 'Bikash Rout',
        email: 'bikash.test@example.com',
        phone: '+91 9999888877',
        program: 'B.Tech',
        branch: 'Mechanical Engineering (ME)',
      });
      savedAppId = createRes.body.applicationId;
    }

    const ownerToken = makeToken({ userId: 'OWNER-001', role: 'OWNER', name: 'Dr. Owner' });
    const res = await doRequest(
      app,
      'PATCH',
      `/api/admission/applications/${savedAppId}/status`,
      { status: 'UNDER_REVIEW', adminNotes: 'Verified 10th and 12th certificates.' },
      { Authorization: `Bearer ${ownerToken}` }
    );
    assert.strictEqual(res.statusCode, 200, `Expected 200, got ${res.statusCode}`);
    assert.strictEqual(res.body.success, true);
    assert.strictEqual(res.body.application.status, 'UNDER_REVIEW');
  });

  await check('Owner can retrieve admission stats (HTTP 200)', async () => {
    const ownerToken = makeToken({ userId: 'OWNER-001', role: 'OWNER', name: 'Dr. Owner' });
    const res = await doRequest(app, 'GET', '/api/admission/stats', null, {
      Authorization: `Bearer ${ownerToken}`,
    });
    assert.strictEqual(res.statusCode, 200);
    assert.strictEqual(res.body.success, true);
    assert.ok(res.body.stats !== undefined);
  });

  // --- SECTION 4: AUTHENTICATED LIVE CHAT ACCESS CONTROL ---
  console.log('\n--- Section 4: Campus Live Chat Access Control ---');

  await check('Anonymous request to GET /api/chat/messages is denied (HTTP 401)', async () => {
    const res = await doRequest(app, 'GET', '/api/chat/messages');
    assert.strictEqual(res.statusCode, 401, 'Anonymous chat access must return 401');
    assert.strictEqual(res.body.success, false);
  });

  await check('Anonymous request to POST /api/chat/messages is denied (HTTP 401)', async () => {
    const res = await doRequest(app, 'POST', '/api/chat/messages', { message: 'Hello from unauthorized' });
    assert.strictEqual(res.statusCode, 401, 'Posting without auth must return 401');
  });

  await check('Request with invalid JWT token is denied (HTTP 401)', async () => {
    const res = await doRequest(app, 'GET', '/api/chat/messages', null, {
      Authorization: 'Bearer invalid.bogus.jwt.token',
    });
    assert.strictEqual(res.statusCode, 401, 'Invalid token must return 401');
  });

  await check('Request with expired JWT token is denied (HTTP 401)', async () => {
    const expiredToken = makeToken({ userId: 'STU-001', role: 'STUDENT' }, JWT_SECRET, { expiresIn: '-1s' });
    const res = await doRequest(app, 'GET', '/api/chat/messages', null, {
      Authorization: `Bearer ${expiredToken}`,
    });
    assert.strictEqual(res.statusCode, 401, 'Expired token must return 401');
  });

  await check('Request with revoked JWT token is denied (HTTP 401)', async () => {
    const validToken = makeToken({ userId: 'STU-002', role: 'STUDENT' });
    const authenticateToken = require('../server/middleware/auth');
    authenticateToken.revokeToken(validToken);

    const res = await doRequest(app, 'GET', '/api/chat/messages', null, {
      Authorization: `Bearer ${validToken}`,
    });
    assert.strictEqual(res.statusCode, 401, 'Revoked token must return 401');
  });

  await check('Authenticated STUDENT role can access GET /api/chat/messages (HTTP 200)', async () => {
    const studentToken = makeToken({ userId: 'STU-001', role: 'STUDENT', name: 'Rahul Student' });
    const res = await doRequest(app, 'GET', '/api/chat/messages', null, {
      Authorization: `Bearer ${studentToken}`,
    });
    assert.strictEqual(res.statusCode, 200, 'Student must have access to chat messages');
    assert.strictEqual(res.body.success, true);
    assert.ok(Array.isArray(res.body.messages));
  });

  await check('Authenticated FACULTY/TEACHER role can access GET /api/chat/messages (HTTP 200)', async () => {
    const teacherToken = makeToken({ userId: 'FAC-001', role: 'TEACHER', name: 'Prof. Das' });
    const res = await doRequest(app, 'GET', '/api/chat/messages', null, {
      Authorization: `Bearer ${teacherToken}`,
    });
    assert.strictEqual(res.statusCode, 200, 'Faculty must have access to chat messages');
    assert.strictEqual(res.body.success, true);
  });

  await check('Authenticated OWNER/ADMIN role can access GET /api/chat/messages (HTTP 200)', async () => {
    const ownerToken = makeToken({ userId: 'OWNER-001', role: 'OWNER', name: 'Director KIST' });
    const res = await doRequest(app, 'GET', '/api/chat/messages', null, {
      Authorization: `Bearer ${ownerToken}`,
    });
    assert.strictEqual(res.statusCode, 200, 'Owner must have access to chat messages');
    assert.strictEqual(res.body.success, true);
  });

  await check('Authenticated STUDENT can post a message to the common campus chat (HTTP 201)', async () => {
    const studentToken = makeToken({ userId: 'STU-001', role: 'STUDENT', name: 'Rahul Student', department: 'CSE' });
    const res = await doRequest(
      app,
      'POST',
      '/api/chat/messages',
      { message: 'Hello KIST campus! Good luck with upcoming mid-terms.', roomId: 'campus-general' },
      { Authorization: `Bearer ${studentToken}` }
    );
    assert.strictEqual(res.statusCode, 201, `Expected 201, got ${res.statusCode}`);
    assert.strictEqual(res.body.success, true);
    assert.strictEqual(res.body.data.senderRole, 'STUDENT');
    assert.strictEqual(res.body.data.senderUserId, 'STU-001');
  });

  await check('Unauthorized role (e.g. GUEST/ANONYMOUS) is denied access to chat (HTTP 403)', async () => {
    const guestToken = makeToken({ userId: 'GUEST-999', role: 'GUEST', name: 'Guest Visitor' });
    const res = await doRequest(app, 'GET', '/api/chat/messages', null, {
      Authorization: `Bearer ${guestToken}`,
    });
    assert.strictEqual(res.statusCode, 403, 'Unauthorized roles must be denied with 403');
  });

  // --- SECTION 5: OWNER ADMISSIONS PORTAL UI & ANDROID ASSETS ---
  console.log('\n--- Section 5: Owner Admissions UI & Android Assets ---');

  await check('owner/admissions.html exists with metrics cards, filter, table, and review modal', async () => {
    const admHtmlPath = path.join(rootDir, 'owner', 'admissions.html');
    assert.ok(fs.existsSync(admHtmlPath), 'owner/admissions.html must exist');
    const html = fs.readFileSync(admHtmlPath, 'utf8');
    assert.ok(html.includes('stats-grid-5'), 'Must have 5-metric cards');
    assert.ok(html.includes('status-filter'), 'Must have status filter');
    assert.ok(html.includes('applications-tbody'), 'Must have table body');
    assert.ok(html.includes('review-modal'), 'Must have review modal');
  });

  await check('Owner Dashboard links to Admissions Management', async () => {
    const dashHtml = fs.readFileSync(path.join(rootDir, 'owner', 'dashboard.html'), 'utf8');
    assert.ok(dashHtml.includes('admissions.html'), 'Owner dashboard must link to admissions.html');
  });

  console.log('\n======================================================');
  console.log(`Phase 20.3 Results: ${passed} passed, ${failed} failed`);
  console.log('======================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runPhase20_3Tests().catch((e) => {
  console.error('Test execution error:', e);
  process.exit(1);
});
