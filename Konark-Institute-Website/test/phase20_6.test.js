/**
 * KIST Phase 20.6 / Parts 20-30 Verification Suite
 * Owner-Controlled Branding System & Layered Animation Verification
 */

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const http = require('http');
const jwt = require('jsonwebtoken');

const ROOT_DIR = path.resolve(__dirname, '..');
const ANDROID_ASSETS_DIR = path.resolve(__dirname, '../../app/src/main/assets');
const app = require('../server/app');

console.log('===========================================================');
console.log('  KIST DIGITAL COLLEGE PORTAL — PHASE 20.6 / PARTS 20-30');
console.log('  Owner-Controlled Branding & Layered Animation Test Suite');
console.log('===========================================================');

let passed = 0;
let failed = 0;

function syncTest(name, fn) {
  try {
    fn();
    console.log(`  ✓ [PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ [FAIL] ${name}`);
    console.error(`    Error: ${err.message}`);
    failed++;
  }
}

async function asyncTest(name, fn) {
  try {
    await fn();
    console.log(`  ✓ [PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ [FAIL] ${name}`);
    console.error(`    Error: ${err.message}`);
    failed++;
  }
}

const JWT_SECRET = process.env.JWT_SECRET || 'kist_portal_default_secret_key';

function createTestToken(role, id = 'test-id') {
  return jwt.sign(
    {
      userId: id,
      username: `user_${role.toLowerCase()}`,
      role: role.toUpperCase(),
    },
    JWT_SECRET,
    { expiresIn: '1h' }
  );
}

const ownerToken = createTestToken('OWNER');
const adminToken = createTestToken('ADMIN');
const studentToken = createTestToken('STUDENT');
const facultyToken = createTestToken('TEACHER');

const validPngBase64 =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

const validJpegBase64 =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';

const fakeExecutableBase64 = 'data:image/png;base64,TVoAAAAAAAEAAQAAAAMAAAAAAAAAAAAAAAAAAAAAAAAA';

async function makeRequest(server, method, path, headers = {}, body = null) {
  return new Promise((resolve, reject) => {
    const addr = server.address();
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: addr.port,
        path,
        method,
        headers: {
          'Content-Type': 'application/json',
          ...headers,
        },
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
    if (body) {
      req.write(typeof body === 'string' ? body : JSON.stringify(body));
    }
    req.end();
  });
}

(async () => {
  const server = http.createServer(app);
  await new Promise((res) => server.listen(0, '127.0.0.1', res));

  try {
    // 1. Public Endpoint & Legitimate Default Assets
    await asyncTest('GET /api/brand returns 200 with institution name, paths, and versioning', async () => {
      const res = await makeRequest(server, 'GET', '/api/brand');
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
      assert.strictEqual(res.body.institution.shortName, 'KIST');
      assert.ok(res.body.institution.fullName.includes('Konark Institute'));
      assert.ok(res.body.paths.KIST_LOGO.includes('kist-logo.png'));
      assert.ok(res.body.logoUrl.includes('/api/brand/logo?v='));
      assert.ok(res.body.campusUrl.includes('/api/brand/campus?v='));
    });

    await asyncTest('GET /api/brand/logo serves logo image with public caching', async () => {
      const res = await makeRequest(server, 'GET', '/api/brand/logo');
      assert.ok([200, 304].includes(res.status));
      assert.ok(res.headers['cache-control'].includes('public'));
    });

    await asyncTest('GET /api/brand/campus serves campus image with public caching', async () => {
      const res = await makeRequest(server, 'GET', '/api/brand/campus');
      assert.ok([200, 304].includes(res.status));
      assert.ok(res.headers['cache-control'].includes('public'));
    });

    // 2. Access Control Security (Part 26)
    await asyncTest('POST /api/brand/upload rejects anonymous requests (401)', async () => {
      const res = await makeRequest(server, 'POST', '/api/brand/upload', {}, {
        assetType: 'logo',
        imageBase64: validPngBase64,
      });
      assert.strictEqual(res.status, 401);
    });

    await asyncTest('POST /api/brand/upload rejects STUDENT role (403 Forbidden)', async () => {
      const res = await makeRequest(
        server,
        'POST',
        '/api/brand/upload',
        { Authorization: `Bearer ${studentToken}` },
        { assetType: 'logo', imageBase64: validPngBase64 }
      );
      assert.strictEqual(res.status, 403);
    });

    await asyncTest('POST /api/brand/upload rejects FACULTY/TEACHER role (403 Forbidden)', async () => {
      const res = await makeRequest(
        server,
        'POST',
        '/api/brand/upload',
        { Authorization: `Bearer ${facultyToken}` },
        { assetType: 'campus', imageBase64: validJpegBase64 }
      );
      assert.strictEqual(res.status, 403);
    });

    // 3. Validation & Binary Security (Part 24)
    await asyncTest('POST /api/brand/upload rejects fake executables / binary malware (400)', async () => {
      const res = await makeRequest(
        server,
        'POST',
        '/api/brand/upload',
        { Authorization: `Bearer ${ownerToken}` },
        { assetType: 'logo', imageBase64: fakeExecutableBase64 }
      );
      assert.strictEqual(res.status, 400);
      assert.ok(res.body.message.includes('Invalid image data'));
    });

    await asyncTest('POST /api/brand/upload rejects invalid MIME / HTML types (400)', async () => {
      const htmlBase64 = 'data:text/html;base64,PGgxPkhlbGxvPC9oMT4=';
      const res = await makeRequest(
        server,
        'POST',
        '/api/brand/upload',
        { Authorization: `Bearer ${ownerToken}` },
        { assetType: 'campus', imageBase64: htmlBase64 }
      );
      assert.strictEqual(res.status, 400);
      assert.ok(res.body.message.includes('Unsupported MIME type'));
    });

    // 4. Owner Upload, Save & Persistence (Parts 21, 22, 23, 27)
    let newLogoVersion;
    await asyncTest('Owner can successfully upload and save college logo', async () => {
      const res = await makeRequest(
        server,
        'POST',
        '/api/brand/upload',
        { Authorization: `Bearer ${ownerToken}` },
        { assetType: 'logo', imageBase64: validPngBase64 }
      );
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
      assert.strictEqual(res.body.filename, 'kist-logo.png');
      assert.ok(res.body.path.includes('assets/images/branding/kist-logo.png?v='));
      newLogoVersion = res.body.version;
    });

    await asyncTest('Owner can successfully upload and save campus background', async () => {
      const res = await makeRequest(
        server,
        'POST',
        '/api/brand/upload',
        { Authorization: `Bearer ${ownerToken}` },
        { assetType: 'campus', imageBase64: validJpegBase64 }
      );
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
      assert.strictEqual(res.body.filename, 'kist-campus.jpg');
      assert.ok(res.body.path.includes('assets/images/branding/kist-campus.jpg?v='));
    });

    await asyncTest('Owner can call POST /api/brand/save for overall confirmation', async () => {
      const res = await makeRequest(
        server,
        'POST',
        '/api/brand/save',
        { Authorization: `Bearer ${ownerToken}` },
        { logoUpdated: true, campusUpdated: true }
      );
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
      assert.ok(res.body.message.includes('successfully saved'));
    });

    // 5. Persistent State on Disk Verification
    syncTest('Persistent state file exists on disk and preserves custom branding', () => {
      const persistPath = path.resolve(ROOT_DIR, 'config/brand-persistence.json');
      assert.ok(fs.existsSync(persistPath), 'Persistence file must exist');
      const data = JSON.parse(fs.readFileSync(persistPath, 'utf8'));
      assert.ok(data.version, 'Must contain version');
      assert.ok(data.logo, 'Must record logo metadata');
      assert.ok(data.campus, 'Must record campus metadata');
    });

    // 6. UI Structure Verification (Parts 20, 23, 28)
    syncTest('owner/settings.html matches Part 20, 23, 28 specifications and text', () => {
      const html = fs.readFileSync(path.resolve(ROOT_DIR, 'owner/settings.html'), 'utf8');
      assert.ok(html.includes('KIST INSTITUTIONAL BRANDING'), 'Must have title');
      assert.ok(html.includes('1. COLLEGE LOGO'), 'Must have College Logo section');
      assert.ok(html.includes('[Current Logo Preview]'), 'Must have current preview');
      assert.ok(html.includes('[Change Logo]'), 'Must have change logo action');
      assert.ok(html.includes('Supported:'), 'Must list supported formats');
      assert.ok(html.includes('PNG'), 'Supported PNG');
      assert.ok(html.includes('JPG/JPEG'), 'Supported JPEG');
      assert.ok(html.includes('WebP'), 'Supported WebP');
      assert.ok(html.includes('SVG only if safely supported'), 'Supported SVG safely');
      assert.ok(html.includes('[Preview New Logo]'), 'Must have preview new logo');
      assert.ok(html.includes('[Save Logo]'), 'Must have save logo button');
      assert.ok(html.includes('[Cancel]'), 'Must have cancel button');

      assert.ok(html.includes('2. CAMPUS BACKGROUND IMAGE'), 'Must have Campus Background section');
      assert.ok(html.includes('[Current Campus Image Preview]'), 'Must have current campus preview');
      assert.ok(html.includes('[Change Campus Image]'), 'Must have change campus image action');
      assert.ok(html.includes('[Preview New Background]'), 'Must have preview new background');
      assert.ok(html.includes('[Save Background]'), 'Must have save background button');

      assert.ok(html.includes('[Save All Branding]'), 'Must have master save button');

      // Part 28 explanation text
      assert.ok(html.includes('"Change College Logo"'), 'Must have logo guide title');
      assert.ok(html.includes('Upload your current official KIST logo and save it.'), 'Must have logo guide body');
      assert.ok(html.includes('"Change Campus Background"'), 'Must have campus guide title');
      assert.ok(html.includes('Upload your preferred official KIST campus image and save it.'), 'Must have campus guide body');
      assert.ok(html.includes('"Only Owner/Admin can change institutional branding."'), 'Must have access rule note');
    });

    // 7. Layered Architecture Separation (Part 29)
    syncTest('Animated background layer remains isolated on z-index: 0', () => {
      const animCss = fs.readFileSync(path.resolve(ROOT_DIR, 'styles/animations.css'), 'utf8');
      assert.ok(animCss.includes('#kist-ambient-canvas'), 'CSS must define canvas');
      assert.ok(animCss.includes('z-index: 0') || animCss.includes('z-index:0'), 'Canvas must be fixed background');

      const brandJs = fs.readFileSync(path.resolve(ROOT_DIR, 'scripts/brand.js'), 'utf8');
      assert.ok(!brandJs.includes('kist-ambient-canvas.remove'), 'Branding must not delete animation canvas');
    });

    // 8. Android Assets Sync Verification
    syncTest('Android assets directory contains branding assets and synchronized scripts', () => {
      assert.ok(fs.existsSync(path.resolve(ANDROID_ASSETS_DIR, 'config/brand.js')), 'brand.js in Android assets');
      assert.ok(fs.existsSync(path.resolve(ANDROID_ASSETS_DIR, 'scripts/brand.js')), 'brand.js script in Android assets');
      assert.ok(fs.existsSync(path.resolve(ANDROID_ASSETS_DIR, 'owner/settings.html')), 'settings.html in Android assets');
    });

  } finally {
    server.close();
  }

  console.log('===========================================================');
  console.log(`  PHASE 20.6 / PARTS 20-30 TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('===========================================================');

  if (failed > 0) {
    process.exit(1);
  }
})();
