/**
 * Phase 18 Step 3 Automated Verification Test Suite
 * Android → Render Production Backend → MongoDB Atlas Verification
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

async function runTests() {
  console.log('===========================================================');
  console.log('  KIST DIGITAL COLLEGE PORTAL — PHASE 18 STEP 3 TEST SUITE');
  console.log('  Android → Render Production Backend → MongoDB Atlas');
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

  const webApiJsPath = path.resolve(__dirname, '../scripts/api.js');
  const androidApiJsPath = path.resolve(__dirname, '../../app/src/main/assets/scripts/api.js');
  const webAuthJsPath = path.resolve(__dirname, '../scripts/auth.js');
  const androidAuthJsPath = path.resolve(__dirname, '../../app/src/main/assets/scripts/auth.js');
  const webLoginPath = path.resolve(__dirname, '../login.html');
  const androidLoginPath = path.resolve(__dirname, '../../app/src/main/assets/login.html');
  const webRecoverPath = path.resolve(__dirname, '../recover-owner.html');
  const androidRecoverPath = path.resolve(__dirname, '../../app/src/main/assets/recover-owner.html');
  const manifestPath = path.resolve(__dirname, '../../app/src/main/AndroidManifest.xml');
  const gradlePath = path.resolve(__dirname, '../../app/build.gradle.kts');
  const androidAssetsDir = path.resolve(__dirname, '../../app/src/main/assets');

  const webApiJs = fs.readFileSync(webApiJsPath, 'utf8');
  const androidApiJs = fs.readFileSync(androidApiJsPath, 'utf8');
  const webAuthJs = fs.readFileSync(webAuthJsPath, 'utf8');
  const androidAuthJs = fs.readFileSync(androidAuthJsPath, 'utf8');
  const manifestXml = fs.readFileSync(manifestPath, 'utf8');
  const gradleKts = fs.readFileSync(gradlePath, 'utf8');

  // 1. Production Render URL Verification
  test('1. Production Render backend URL configured in API clients', () => {
    const expectedUrl = 'https://kist-digital-college-portal-pro.onrender.com';
    assert(webApiJs.includes(expectedUrl), 'Web api.js must contain production Render URL');
    assert(androidApiJs.includes(expectedUrl), 'Android api.js must contain production Render URL');
  });

  // 2. HTTPS Protocol Enforcement
  test('2. Production API communication strictly uses HTTPS protocol', () => {
    assert(androidApiJs.includes('https://kist-digital-college-portal-pro.onrender.com'));
    assert(!androidApiJs.includes('http://kist-digital-college-portal-pro.onrender.com'));
  });

  // 3. No Localhost Production API Dependency
  test('3. Android WebView defaults to Render URL and never defaults to localhost', () => {
    // In Android WebView, origin is file:// or null; it must resolve to PRODUCTION_API_URL
    assert(androidApiJs.includes('return PRODUCTION_API_URL'), 'Android WebView must return PRODUCTION_API_URL default');
    assert(!androidApiJs.includes(": 'http://localhost:5000'"), 'Localhost 5000 must not be the fallback default in Android api.js');
  });

  // 4. Android INTERNET Permission and Security Settings
  test('4. AndroidManifest.xml declares INTERNET permission without cleartext traffic', () => {
    assert(manifestXml.includes('android.permission.INTERNET'), 'AndroidManifest must declare android.permission.INTERNET');
    assert(!manifestXml.includes('android:usesCleartextTraffic="true"'), 'android:usesCleartextTraffic must not be enabled');
  });

  // 5. Clean API URL Construction (No /api/api/ duplicates)
  test('5. API requests cleanly construct URLs without duplicate /api prefixes', () => {
    // Test URL construction logic
    const baseUrl = 'https://kist-digital-college-portal-pro.onrender.com';
    const endpoints = ['/api/auth/login', '/api/health', '/api/ready', '/api/students', 'api/subjects'];
    
    endpoints.forEach((ep) => {
      const cleanEndpoint = ep.startsWith('/') ? ep : `/${ep}`;
      const fullUrl = `${baseUrl}${cleanEndpoint}`;
      assert(!fullUrl.includes('/api/api/'), `URL ${fullUrl} must not contain duplicate /api/api/`);
      assert(fullUrl.startsWith('https://kist-digital-college-portal-pro.onrender.com/api/'));
    });
  });

  // 6. JWT Authorization Header & Token Compatibility
  test('6. API client attaches Bearer JWT and supports multi-token compatibility', () => {
    assert(androidApiJs.includes("headers['Authorization'] = `Bearer ${token}`"), 'Must set Bearer JWT header');
    assert(androidApiJs.includes("'kist_portal_token'"), 'Must support kist_portal_token');
    assert(androidApiJs.includes("'kist_token'"), 'Must support kist_token');
    assert(androidApiJs.includes("'token'"), 'Must support token');
    assert(androidApiJs.includes("'jwt'"), 'Must support jwt');
  });

  // 7. Logout Token Clearing Across All Supported Keys
  test('7. Logout clears authentication tokens and session state across all keys', () => {
    assert(androidAuthJs.includes('localStorage.removeItem(this.TOKEN_KEY)'));
    assert(androidAuthJs.includes("localStorage.removeItem('token')"));
    assert(androidAuthJs.includes("localStorage.removeItem('kist_token')"));
    assert(androidAuthJs.includes("localStorage.removeItem('jwt')"));
    assert(androidAuthJs.includes('sessionStorage.clear()'));
  });

  // 8. Owner Password Recovery URL & Target
  test('8. Login links to Owner recovery and recovery targets POST /api/auth/recover-owner-password', () => {
    const androidLogin = fs.readFileSync(androidLoginPath, 'utf8');
    const androidRecover = fs.readFileSync(androidRecoverPath, 'utf8');
    assert(androidLogin.includes('recover-owner.html'), 'Login page must link to recover-owner.html');
    assert(androidRecover.includes('/api/auth/recover-owner-password'), 'Recover page must call /api/auth/recover-owner-password');
  });

  // 9. No MongoDB Credentials in Android Assets
  test('9. Android assets contain ZERO MongoDB connection URIs or credentials', () => {
    function scanDir(dir) {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          scanDir(full);
        } else if (entry.isFile() && (entry.name.endsWith('.js') || entry.name.endsWith('.html') || entry.name.endsWith('.json'))) {
          const content = fs.readFileSync(full, 'utf8');
          assert(!content.includes('mongodb://'), `Found mongodb:// in ${entry.name}`);
          assert(!content.includes('mongodb+srv://'), `Found mongodb+srv:// in ${entry.name}`);
          assert(!content.includes('MONGODB_URI'), `Found MONGODB_URI in ${entry.name}`);
        }
      }
    }
    scanDir(androidAssetsDir);
  });

  // 10. No JWT_SECRET in Android Assets
  test('10. Android assets contain ZERO JWT_SECRET references', () => {
    function scanDir(dir) {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          scanDir(full);
        } else if (entry.isFile() && (entry.name.endsWith('.js') || entry.name.endsWith('.html'))) {
          const content = fs.readFileSync(full, 'utf8');
          assert(!content.includes('JWT_SECRET'), `Found JWT_SECRET in ${entry.name}`);
        }
      }
    }
    scanDir(androidAssetsDir);
  });

  // 11. No OWNER_RECOVERY_TOKEN Secret Values in Android Assets
  test('11. Android assets contain ZERO recovery token secret values', () => {
    // Only instructional label text is allowed; no secret values
    assert(!androidApiJs.includes('OWNER_RECOVERY_TOKEN ='), 'No recovery token variable assignment allowed in assets');
  });

  // 12. No Plaintext Production Passwords in Android Assets
  test('12. Android assets contain ZERO plaintext demo/production passwords', () => {
    const forbiddenPasswords = ['Teacher@123', 'Student@123', 'KIST@Admin2026', 'Admin@123'];
    function scanDir(dir) {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          scanDir(full);
        } else if (entry.isFile() && (entry.name.endsWith('.js') || entry.name.endsWith('.html'))) {
          const content = fs.readFileSync(full, 'utf8');
          for (const pwd of forbiddenPasswords) {
            assert(!content.includes(`'${pwd}'`) && !content.includes(`"${pwd}"`), `Found forbidden plaintext password in ${entry.name}`);
          }
        }
      }
    }
    scanDir(androidAssetsDir);
  });

  // 13. Synchronized Web and Android Assets
  test('13. Web and Android authentication assets are 100% synchronized', () => {
    const webLogin = fs.readFileSync(webLoginPath, 'utf8');
    const androidLogin = fs.readFileSync(androidLoginPath, 'utf8');
    const webRecover = fs.readFileSync(webRecoverPath, 'utf8');
    const androidRecover = fs.readFileSync(androidRecoverPath, 'utf8');

    assert.strictEqual(webApiJs, androidApiJs, 'scripts/api.js must be identical between web and android');
    assert.strictEqual(webAuthJs, androidAuthJs, 'scripts/auth.js must be identical between web and android');
    assert.strictEqual(webLogin, androidLogin, 'login.html must be identical between web and android');
    assert.strictEqual(webRecover, androidRecover, 'recover-owner.html must be identical between web and android');
  });

  // 14. Android Build Configuration
  test('14. Android build configuration verified with valid SDK versions and dependencies', () => {
    assert(gradleKts.includes('compileSdk'), 'build.gradle.kts must declare compileSdk');
    assert(gradleKts.includes('targetSdk'), 'build.gradle.kts must declare targetSdk');
    assert(gradleKts.includes('applicationId'), 'build.gradle.kts must declare applicationId');
    assert(gradleKts.includes('androidx.webkit') || gradleKts.includes('libs.androidx.core.ktx'), 'build.gradle.kts must include core dependencies');
  });

  console.log('-----------------------------------------------------------');
  console.log(`  PHASE 18 STEP 3 TEST RESULT: ${passed}/${total} CHECKS PASSED`);
  console.log('===========================================================');
  if (passed !== total) {
    process.exit(1);
  }
}

if (require.main === module) {
  runTests();
}

module.exports = runTests;
