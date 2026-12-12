/**
 * KIST Phase 20.5 Test Suite
 * Visual Animation Visibility + KIST Branding Management System
 */

const fs = require('fs');
const path = require('path');
const assert = require('assert');

const ROOT_DIR = path.resolve(__dirname, '..');
const ANDROID_ASSETS_DIR = path.resolve(__dirname, '../../app/src/main/assets');

console.log('===========================================================');
console.log('  KIST DIGITAL COLLEGE PORTAL — PHASE 20.5 TEST SUITE');
console.log('  Branding Management & Visible Animation Verification');
console.log('===========================================================');

let passed = 0;
let failed = 0;

function test(description, fn) {
  try {
    fn();
    console.log(`  ✓ [PASS] ${description}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ [FAIL] ${description}`);
    console.error(`    Error: ${err.message}`);
    failed++;
  }
}

// 1. Branding Management in Owner Settings
test('1. Owner Settings contains complete Branding Management UI', () => {
  const settingsHtml = fs.readFileSync(path.join(ROOT_DIR, 'owner/settings.html'), 'utf-8');
  assert(settingsHtml.includes('Institutional Branding Management'), 'Missing Branding section title');
  assert(settingsHtml.includes('upload-logo-input'), 'Missing logo file input');
  assert(settingsHtml.includes('upload-campus-input'), 'Missing campus background file input');
  assert(settingsHtml.includes('brand-preview-logo'), 'Missing logo live preview element');
  assert(settingsHtml.includes('brand-preview-campus'), 'Missing campus live preview element');
  assert(settingsHtml.includes('brand-upload-status'), 'Missing status message container');
  assert(settingsHtml.includes('confirmSaveBranding'), 'Missing master Save Branding trigger');
  assert(settingsHtml.includes('previewSelectedFile'), 'Missing live preview file handler');
});

// 2. Brand Routes API Endpoints
test('2. Backend Brand Routes provide upload and explicit save endpoints', () => {
  const brandRoutes = fs.readFileSync(path.join(ROOT_DIR, 'server/routes/brandRoutes.js'), 'utf-8');
  assert(brandRoutes.includes("router.post('/upload'"), 'Missing /upload endpoint');
  assert(brandRoutes.includes("router.post('/save'"), 'Missing /save endpoint');
  assert(brandRoutes.includes('image/svg+xml'), 'Missing SVG support in brand routes');
  assert(brandRoutes.includes('image/png') && brandRoutes.includes('image/jpeg'), 'Missing PNG/JPEG validation');
  assert(brandRoutes.includes('app/src/main/assets'), 'Missing Android WebView asset synchronization logic');
});

// 3. Client-Side Branding Synchronization Engine
test('3. Client-side brand.js provides localStorage persistence and instant DOM application', () => {
  const brandJs = fs.readFileSync(path.join(ROOT_DIR, 'scripts/brand.js'), 'utf-8');
  assert(brandJs.includes('KIST_BRAND_HELPER'), 'Missing global KIST_BRAND_HELPER');
  assert(brandJs.includes('kist_custom_branding'), 'Missing localStorage branding key');
  assert(brandJs.includes('setCustomBranding'), 'Missing setCustomBranding helper');
  assert(brandJs.includes('getCustomBranding'), 'Missing getCustomBranding helper');
  assert(brandJs.includes('applyBrand'), 'Missing applyBrand DOM update function');
});

// 4. Logo Display and Dimensions
test('4. KIST Logo displays cleanly with object-fit: contain and proportional dimensions', () => {
  const animCss = fs.readFileSync(path.join(ROOT_DIR, 'styles/animations.css'), 'utf-8');
  const indexHtml = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf-8');
  const loginHtml = fs.readFileSync(path.join(ROOT_DIR, 'login.html'), 'utf-8');

  assert(animCss.includes('object-fit: contain'), 'Missing object-fit: contain in CSS');
  assert(animCss.includes('.kist-hero-logo'), 'Missing kist-hero-logo class definition');
  assert(indexHtml.includes('kist-hero-logo'), 'Home page missing hero logo class');
  assert(loginHtml.includes('width="92"') || loginHtml.includes('width="90"'), 'Login logo does not match recommended mobile/login size');
  assert(!loginHtml.includes('width="68"'), 'Login logo is still the old small size');
});

// 5. Ambient Animated Background Visibility
test('5. Ambient canvas remains visible, high-contrast, and continuous during scroll', () => {
  const animCss = fs.readFileSync(path.join(ROOT_DIR, 'styles/animations.css'), 'utf-8');
  const animJs = fs.readFileSync(path.join(ROOT_DIR, 'scripts/animations.js'), 'utf-8');

  assert(animCss.includes('position: fixed;'), 'Canvas must be position: fixed');
  assert(animCss.includes('pointer-events: none;'), 'Canvas must not intercept user events');
  assert(animCss.includes('backdrop-filter: blur'), 'Sections must use backdrop-filter for canvas translucency');
  assert(animJs.includes('drawDigitalGrid'), 'Missing digital grid rendering');
  assert(animJs.includes('drawCircuitTraces'), 'Missing PCB circuit traces');
  assert(animJs.includes('drawNeuralNetwork'), 'Missing neural network rendering');
  assert(animJs.includes('drawCyberSecurityElements'), 'Missing cybersecurity HUD rendering');
  assert(animJs.includes('drawWireframeTech'), 'Missing 3D wireframe rendering');
});

// 6. Real Assets Integrity
test('6. Real branding assets exist in web root and Android assets folder', () => {
  const webLogo = path.join(ROOT_DIR, 'assets/images/branding/kist-logo.png');
  const webCampus = path.join(ROOT_DIR, 'assets/images/branding/kist-campus.jpg');
  const androidLogo = path.join(ANDROID_ASSETS_DIR, 'assets/images/branding/kist-logo.png');
  const androidCampus = path.join(ANDROID_ASSETS_DIR, 'assets/images/branding/kist-campus.jpg');

  assert(fs.existsSync(webLogo), 'Missing web kist-logo.png');
  assert(fs.existsSync(webCampus), 'Missing web kist-campus.jpg');
  assert(fs.existsSync(androidLogo), 'Missing android kist-logo.png');
  assert(fs.existsSync(androidCampus), 'Missing android kist-campus.jpg');
});

console.log('-----------------------------------------------------------');
console.log(`  PHASE 20.5 TEST RESULTS: ${passed}/${passed + failed} PASSED`);
console.log('===========================================================');

if (failed > 0) {
  process.exit(1);
}
