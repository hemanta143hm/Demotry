/**
 * Phase 20.1 Verification Test Suite
 * Validates Central KIST Brand Asset System, Branding Configuration,
 * Safe Upload / Fallback Architecture, Android Sync, and Multi-page Integration.
 */

const fs = require('fs');
const path = require('path');
const http = require('http');

let passedTests = 0;
let failedTests = 0;

function assert(condition, message) {
  if (condition) {
    passedTests++;
    console.log(`  ✓ ${message}`);
  } else {
    failedTests++;
    console.error(`  ✗ FAIL: ${message}`);
  }
}

async function runTestSuite() {
  console.log('\n==================================================');
  console.log('--- Phase 20.1: KIST Brand Asset System Verification ---');
  console.log('==================================================\n');

  const ROOT = path.resolve(__dirname, '..');
  const ANDROID_ASSETS = path.resolve(__dirname, '../../app/src/main/assets');

  // Test 1: Central Brand Configuration
  console.log('\n[1] Central Brand Asset Configuration (config/brand.js):');
  const brandConfigPath = path.join(ROOT, 'config/brand.js');
  assert(fs.existsSync(brandConfigPath), 'config/brand.js exists');

  const brandConfig = require(brandConfigPath);
  assert(brandConfig && typeof brandConfig === 'object', 'brandConfig exports a valid configuration object');
  assert(brandConfig.institution && brandConfig.institution.shortName === 'KIST', 'brandConfig contains institution details (KIST)');
  assert(typeof brandConfig.paths.KIST_LOGO === 'string', 'brandConfig defines paths.KIST_LOGO');
  assert(typeof brandConfig.paths.KIST_CAMPUS_BACKGROUND === 'string', 'brandConfig defines paths.KIST_CAMPUS_BACKGROUND');
  assert(typeof brandConfig.paths.KIST_CAMPUS_HERO === 'string', 'brandConfig defines paths.KIST_CAMPUS_HERO');
  assert(typeof brandConfig.paths.KIST_FAVICON === 'string', 'brandConfig defines paths.KIST_FAVICON');
  assert(brandConfig.fallbacks && brandConfig.fallbacks.logo, 'brandConfig defines graceful fallbacks');

  // Test 2: Dedicated Branding Assets Directory
  console.log('\n[2] Dedicated Branding Folder (assets/images/branding/):');
  const brandingDir = path.join(ROOT, 'assets/images/branding');
  assert(fs.existsSync(brandingDir), 'assets/images/branding directory exists');

  const logoFile = path.join(brandingDir, 'kist-logo.png');
  const campusFile = path.join(brandingDir, 'kist-campus.jpg');
  const heroFile = path.join(brandingDir, 'kist-campus-hero.jpg');
  const faviconFile = path.join(brandingDir, 'kist-favicon.png');

  assert(fs.existsSync(logoFile) && fs.statSync(logoFile).size > 0, 'kist-logo.png exists with nonzero size');
  assert(fs.existsSync(campusFile) && fs.statSync(campusFile).size > 0, 'kist-campus.jpg exists with nonzero size');
  assert(fs.existsSync(heroFile) && fs.statSync(heroFile).size > 0, 'kist-campus-hero.jpg exists with nonzero size');
  assert(fs.existsSync(faviconFile) && fs.statSync(faviconFile).size > 0, 'kist-favicon.png exists with nonzero size');

  // Test 3: Client Script (scripts/brand.js)
  console.log('\n[3] Client Brand Controller (scripts/brand.js):');
  const scriptPath = path.join(ROOT, 'scripts/brand.js');
  assert(fs.existsSync(scriptPath), 'scripts/brand.js exists');
  const scriptContent = fs.readFileSync(scriptPath, 'utf8');
  assert(scriptContent.includes('applyBrand'), 'scripts/brand.js contains applyBrand function');
  assert(scriptContent.includes('applyLogos'), 'scripts/brand.js handles dynamic logo replacement');
  assert(scriptContent.includes('applyCampusBackgrounds'), 'scripts/brand.js handles campus background binding');
  assert(scriptContent.includes('onerror'), 'scripts/brand.js implements robust fallback onerror handling');

  // Test 4: Multi-Page Brand Integration
  console.log('\n[4] Web Portal Pages Integration:');
  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert(indexHtml.includes('data-kist-brand="logo"'), 'index.html contains data-kist-brand="logo"');
  assert(indexHtml.includes('data-kist-brand="campus-hero"'), 'index.html contains data-kist-brand="campus-hero"');
  assert(indexHtml.includes('scripts/brand.js'), 'index.html includes scripts/brand.js');

  const loginHtml = fs.readFileSync(path.join(ROOT, 'login.html'), 'utf8');
  assert(loginHtml.includes('data-kist-brand="logo"'), 'login.html contains data-kist-brand="logo"');
  assert(loginHtml.includes('data-kist-brand="campus-bg"'), 'login.html binds campus background');
  assert(loginHtml.includes('scripts/brand.js'), 'login.html includes scripts/brand.js');

  const forgotHtml = fs.readFileSync(path.join(ROOT, 'forgot-password.html'), 'utf8');
  assert(forgotHtml.includes('data-kist-brand="logo"'), 'forgot-password.html contains data-kist-brand="logo"');
  assert(forgotHtml.includes('scripts/brand.js'), 'forgot-password.html includes scripts/brand.js');

  const studentDash = fs.readFileSync(path.join(ROOT, 'student/dashboard.html'), 'utf8');
  assert(studentDash.includes('data-kist-brand="logo"'), 'student/dashboard.html contains data-kist-brand="logo"');

  const teacherDash = fs.readFileSync(path.join(ROOT, 'teacher/dashboard.html'), 'utf8');
  assert(teacherDash.includes('data-kist-brand="logo"'), 'teacher/dashboard.html contains data-kist-brand="logo"');

  const ownerDash = fs.readFileSync(path.join(ROOT, 'owner/dashboard.html'), 'utf8');
  assert(ownerDash.includes('data-kist-brand="logo"'), 'owner/dashboard.html contains data-kist-brand="logo"');

  const ownerSettings = fs.readFileSync(path.join(ROOT, 'owner/settings.html'), 'utf8');
  assert(ownerSettings.includes('Institutional Branding & Visual Identity'), 'owner/settings.html contains branding settings card');
  assert(ownerSettings.includes('uploadBrandAsset'), 'owner/settings.html implements uploadBrandAsset function');

  // Test 5: Server API Endpoints
  console.log('\n[5] Server API Routes (/api/brand):');
  const app = require('../server/app');
  const server = http.createServer(app);

  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;

  // GET /api/brand
  const brandApiResponse = await makeRequest({
    hostname: '127.0.0.1',
    port,
    path: '/api/brand',
    method: 'GET',
  });

  assert(brandApiResponse.statusCode === 200, 'GET /api/brand returns status 200');
  const brandData = JSON.parse(brandApiResponse.body);
  assert(brandData.success === true, 'GET /api/brand returns success: true');
  assert(brandData.institution.shortName === 'KIST', 'GET /api/brand returns KIST institution info');
  assert(brandData.assets.logo.exists === true, 'GET /api/brand reports logo file status');
  assert(brandData.assets.campus.exists === true, 'GET /api/brand reports campus background status');

  // POST /api/brand/upload requires auth
  const unauthorizedUpload = await makeRequest({
    hostname: '127.0.0.1',
    port,
    path: '/api/brand/upload',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  }, JSON.stringify({ assetType: 'logo', imageBase64: 'invalid' }));
  assert(unauthorizedUpload.statusCode === 401, 'POST /api/brand/upload blocks unauthenticated requests with 401');

  await new Promise((resolve) => server.close(resolve));

  // Test 6: Android Asset Synchronization
  console.log('\n[6] Android WebView Synchronization:');
  assert(fs.existsSync(path.join(ANDROID_ASSETS, 'assets/images/branding/kist-logo.png')), 'Android assets contain branding/kist-logo.png');
  assert(fs.existsSync(path.join(ANDROID_ASSETS, 'assets/images/branding/kist-campus.jpg')), 'Android assets contain branding/kist-campus.jpg');
  assert(fs.existsSync(path.join(ANDROID_ASSETS, 'config/brand.js')), 'Android assets contain config/brand.js');
  assert(fs.existsSync(path.join(ANDROID_ASSETS, 'scripts/brand.js')), 'Android assets contain scripts/brand.js');

  // Test 7: Documentation
  console.log('\n[7] Documentation (BRANDING.md):');
  const docPath = path.join(ROOT, 'BRANDING.md');
  assert(fs.existsSync(docPath), 'BRANDING.md exists');
  const docContent = fs.readFileSync(docPath, 'utf8');
  assert(docContent.includes('kist-logo.png'), 'BRANDING.md documents kist-logo.png');
  assert(docContent.includes('kist-campus.jpg'), 'BRANDING.md documents kist-campus.jpg');
  assert(docContent.includes('1920'), 'BRANDING.md documents recommended dimensions');
  assert(docContent.toLowerCase().includes('cache'), 'BRANDING.md documents clearing browser cache');

  console.log('\n==================================================');
  console.log(`Phase 20.1 Test Results: ${passedTests} passed, ${failedTests} failed`);
  console.log('==================================================\n');

  if (failedTests > 0) {
    process.exit(1);
  }
}

function makeRequest(options, postData) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => body += chunk);
      res.on('end', () => resolve({ statusCode: res.statusCode, headers: res.headers, body }));
    });
    req.on('error', reject);
    if (postData) {
      req.write(postData);
    }
    req.end();
  });
}

runTestSuite().catch((err) => {
  console.error('Test runner exception:', err);
  process.exit(1);
});
