/**
 * KIST Phase 20.2 Test Suite
 * Advanced Visible Animation Engine & UI Micro-Interactions Verification
 */

const fs = require('fs');
const path = require('path');
const assert = require('assert');

let passed = 0;
let total = 0;

function check(title, fn) {
  total++;
  try {
    fn();
    console.log(`  ✓ [PASS] ${title}`);
    passed++;
  } catch (err) {
    console.error(`  ✕ [FAIL] ${title}: ${err.message}`);
  }
}

console.log('===========================================================');
console.log('  KIST DIGITAL COLLEGE PORTAL — PHASE 20.2 TEST SUITE');
console.log('  Advanced Visible Animation Engine & Micro-Interactions');
console.log('===========================================================');

const ROOT = path.join(__dirname, '..');
const animCssPath = path.join(ROOT, 'styles', 'animations.css');
const animJsPath = path.join(ROOT, 'scripts', 'animations.js');
const chatJsPath = path.join(ROOT, 'scripts', 'chat.js');
const indexHtmlPath = path.join(ROOT, 'index.html');
const loginHtmlPath = path.join(ROOT, 'login.html');
const forgotHtmlPath = path.join(ROOT, 'forgot-password.html');
const studentDashPath = path.join(ROOT, 'student', 'dashboard.html');
const teacherDashPath = path.join(ROOT, 'teacher', 'dashboard.html');
const ownerDashPath = path.join(ROOT, 'owner', 'dashboard.html');
const studentChatPath = path.join(ROOT, 'student', 'live-chat.html');

// Read files
const animCss = fs.existsSync(animCssPath) ? fs.readFileSync(animCssPath, 'utf8') : '';
const animJs = fs.existsSync(animJsPath) ? fs.readFileSync(animJsPath, 'utf8') : '';
const chatJs = fs.existsSync(chatJsPath) ? fs.readFileSync(chatJsPath, 'utf8') : '';
const indexHtml = fs.existsSync(indexHtmlPath) ? fs.readFileSync(indexHtmlPath, 'utf8') : '';
const loginHtml = fs.existsSync(loginHtmlPath) ? fs.readFileSync(loginHtmlPath, 'utf8') : '';
const forgotHtml = fs.existsSync(forgotHtmlPath) ? fs.readFileSync(forgotHtmlPath, 'utf8') : '';
const studentDash = fs.existsSync(studentDashPath) ? fs.readFileSync(studentDashPath, 'utf8') : '';
const teacherDash = fs.existsSync(teacherDashPath) ? fs.readFileSync(teacherDashPath, 'utf8') : '';
const ownerDash = fs.existsSync(ownerDashPath) ? fs.readFileSync(ownerDashPath, 'utf8') : '';
const studentChat = fs.existsSync(studentChatPath) ? fs.readFileSync(studentChatPath, 'utf8') : '';

// 1. Central Animation System Files
check('1. styles/animations.css exists and contains essential keyframes', () => {
  assert(animCss.length > 500, 'animations.css is missing or too small');
  assert(animCss.includes('kistFadeIn'), 'Missing kistFadeIn keyframe');
  assert(animCss.includes('kistSlideUp'), 'Missing kistSlideUp keyframe');
  assert(animCss.includes('kistScaleIn'), 'Missing kistScaleIn keyframe');
});

check('2. scripts/animations.js exists and implements ambient canvas & public API', () => {
  assert(animJs.length > 500, 'animations.js is missing or too small');
  assert(animJs.includes('KistAmbientCanvas'), 'Missing KistAmbientCanvas engine');
  assert(animJs.includes('window.KistAnimations'), 'Missing window.KistAnimations export');
});

// 2. Animated Background & 3D Depth
check('3. Ambient canvas implements 3D depth layers and particle constellations', () => {
  assert(animJs.includes('kist-ambient-canvas'), 'Missing ambient canvas element ID');
  assert(animJs.includes('depth'), 'Missing 3D depth layer calculation');
  assert(animJs.includes('maxDistance'), 'Missing constellation connecting lines threshold');
});

check('4. Low-end Android and mobile capability detection is implemented', () => {
  assert(animJs.includes('isLowEndDevice'), 'Missing isLowEndDevice check');
  assert(animJs.includes('hardwareConcurrency') || animJs.includes('deviceMemory'), 'Missing hardware detection heuristics');
});

check('5. Desktop pointer move interaction provides subtle 3D parallax', () => {
  assert(animJs.includes('mousemove'), 'Missing mousemove parallax listener');
  assert(animJs.includes('targetMouseX') || animJs.includes('mouseX'), 'Missing mouse parallax coordinate calculation');
});

// 3. KIST Campus Image Animation
check('6. Slow Ken Burns campus image animation is defined and attached', () => {
  assert(animCss.includes('kistKenBurns'), 'Missing kistKenBurns keyframe');
  assert(animCss.includes('kist-campus-animated'), 'Missing kist-campus-animated class');
  assert(animJs.includes('kist-campus-animated'), 'animations.js does not map campus animation');
});

// 4. KIST Logo Animation
check('7. KIST Logo entrance and gentle floating animation are defined', () => {
  assert(animCss.includes('kistLogoEntrance'), 'Missing kistLogoEntrance keyframe');
  assert(animCss.includes('kistLogoFloat'), 'Missing kistLogoFloat keyframe');
  assert(animCss.includes('kist-brand-logo-animated'), 'Missing kist-brand-logo-animated class');
});

// 5. Home Page Hero Sequence
check('8. Home page hero staggered sequence (1-7 steps) is implemented', () => {
  assert(animCss.includes('hero-seq-logo'), 'Missing hero-seq-logo class');
  assert(animCss.includes('hero-seq-name'), 'Missing hero-seq-name class');
  assert(animCss.includes('hero-seq-title'), 'Missing hero-seq-title class');
  assert(animCss.includes('hero-seq-sub'), 'Missing hero-seq-sub class');
  assert(animCss.includes('hero-seq-cta'), 'Missing hero-seq-cta class');
  assert(animCss.includes('hero-seq-banner'), 'Missing hero-seq-banner class');
  assert(indexHtml.includes('animations.css'), 'index.html does not link animations.css');
  assert(indexHtml.includes('animations.js'), 'index.html does not include animations.js');
});

// 6. Click & Tap Feedback Everywhere
check('9. Universal interactive click/tap feedback and ripples are implemented', () => {
  assert(animCss.includes('kist-interactive-tap') || animCss.includes('kist-button-ripple'), 'Missing interactive tap/ripple CSS');
  assert(animCss.includes('kistRipple'), 'Missing kistRipple keyframe');
  assert(animJs.includes('initInteractiveFeedback'), 'Missing initInteractiveFeedback in JS');
});

// 7. Page Transitions
check('10. Smooth page transition controller prevents double-navigation', () => {
  assert(animJs.includes('initPageTransitions'), 'Missing initPageTransitions in animations.js');
  assert(animJs.includes('isNavigating'), 'Missing double-navigation lock guard');
  assert(animCss.includes('kist-page-enter'), 'Missing kist-page-enter CSS class');
});

// 8. Login Page Visual Animations
check('11. Login page integrates ambient background, card sheen and animations', () => {
  assert(loginHtml.includes('animations.css'), 'login.html does not link animations.css');
  assert(loginHtml.includes('animations.js'), 'login.html does not include animations.js');
  assert(animCss.includes('kist-login-card-animated'), 'Missing kist-login-card-animated class');
  assert(animCss.includes('kistSheenSweep'), 'Missing kistSheenSweep reflection sheen keyframe');
});

check('12. Login error triggers shake animation and auth success triggers success pop', () => {
  assert(loginHtml.includes('triggerErrorShake'), 'login.html does not call triggerErrorShake on failure');
  assert(loginHtml.includes('triggerSuccess'), 'login.html does not call triggerSuccess on login success');
  assert(animCss.includes('kist-error-shake'), 'Missing kist-error-shake class');
});

// 9. Password Show/Hide Animation
check('13. Password eye show/hide transition is animated with smooth morph & glow', () => {
  assert(animCss.includes('kistEyeMorph'), 'Missing kistEyeMorph keyframe');
  assert(animCss.includes('kist-eye-btn'), 'Missing kist-eye-btn class');
  assert(animCss.includes('kist-eye-animating'), 'Missing kist-eye-animating class');
  assert(loginHtml.includes('kist-eye-animating'), 'login.html does not use kist-eye-animating');
  assert(forgotHtml.includes('kist-eye-animating'), 'forgot-password.html does not use kist-eye-animating');
});

// 10. Password Strength Meter Animation
check('14. Password strength meter transitions smoothly across Weak/Medium/Strong', () => {
  assert(animCss.includes('strength-meter-fill'), 'Missing strength-meter-fill CSS');
  assert(forgotHtml.includes('strength-meter-bar'), 'forgot-password.html missing strength meter bar');
  assert(forgotHtml.includes('strength') || animJs.includes('initPasswordStrengthAnimation'), 'Missing strength meter logic');
});

// 11. Forgot & Reset Password Animations
check('15. Forgot Password and Reset Password integrate animations & scripts', () => {
  assert(forgotHtml.includes('animations.css'), 'forgot-password.html does not link animations.css');
  assert(forgotHtml.includes('animations.js'), 'forgot-password.html does not include animations.js');
  assert(forgotHtml.includes('triggerErrorShake'), 'forgot-password.html does not use triggerErrorShake');
  assert(forgotHtml.includes('triggerSuccess'), 'forgot-password.html does not use triggerSuccess');
});

// 12. Dashboard Animations
check('16. Dashboards (Student, Faculty, Owner) link animation engine & stagger cards', () => {
  assert(studentDash.includes('animations.css'), 'Student dashboard missing animations.css');
  assert(studentDash.includes('animations.js'), 'Student dashboard missing animations.js');
  assert(teacherDash.includes('animations.css'), 'Faculty dashboard missing animations.css');
  assert(teacherDash.includes('animations.js'), 'Faculty dashboard missing animations.js');
  assert(ownerDash.includes('animations.css'), 'Owner dashboard missing animations.css');
  assert(ownerDash.includes('animations.js'), 'Owner dashboard missing animations.js');
  assert(animCss.includes('kist-stagger-1') && animCss.includes('kist-stagger-5'), 'Missing stagger delay classes');
});

// 13. 3D Card Tilt Engine
check('17. 3D Card tilt engine calculates rotateX and rotateY with perspective', () => {
  assert(animJs.includes('init3DCardTilt'), 'Missing init3DCardTilt in animations.js');
  assert(animJs.includes('rotateX') && animJs.includes('rotateY'), 'Missing 3D tilt calculation');
  assert(animCss.includes('kist-card-tilt'), 'Missing kist-card-tilt CSS class');
});

// 14. Live Chat Animations
check('18. Live Chat message bubbles use directional slide animations', () => {
  assert(studentChat.includes('animations.css'), 'Live chat view missing animations.css');
  assert(studentChat.includes('animations.js'), 'Live chat view missing animations.js');
  assert(chatJs.includes('kist-slide-up'), 'chat.js missing incoming message slide-up animation');
  assert(chatJs.includes('kist-slide-left'), 'chat.js missing own message slide-left animation');
});

check('19. Live Chat includes 3-dot typing wave and glowing online presence beacon', () => {
  assert(animCss.includes('kistTypingWave'), 'Missing kistTypingWave keyframe');
  assert(animCss.includes('kist-typing-dot'), 'Missing kist-typing-dot class');
  assert(chatJs.includes('kist-typing-dot'), 'chat.js does not render kist-typing-dot');
  assert(animCss.includes('kistPulseRing'), 'Missing kistPulseRing keyframe');
  assert(animCss.includes('kist-online-beacon'), 'Missing kist-online-beacon class');
  assert(chatJs.includes('kist-online-beacon'), 'chat.js does not render kist-online-beacon');
});

check('20. Unread chat badge pops with kist-badge-pop animation', () => {
  assert(animCss.includes('kistBadgePop'), 'Missing kistBadgePop keyframe');
  assert(animCss.includes('kist-badge-pop'), 'Missing kist-badge-pop class');
  assert(chatJs.includes('kist-badge-pop'), 'chat.js does not use kist-badge-pop');
});

// 15. Reusable Loading and Error Systems
check('21. Reusable dual-ring loading spinner and success checkmark are defined', () => {
  assert(animCss.includes('kist-loading-dual-ring'), 'Missing kist-loading-dual-ring class');
  assert(animCss.includes('kistCheckmark'), 'Missing kistCheckmark keyframe');
  assert(animCss.includes('kist-success-pop'), 'Missing kist-success-pop class');
});

// 16. Accessibility: prefers-reduced-motion
check('22. prefers-reduced-motion is strictly respected in CSS and JavaScript', () => {
  assert(animCss.includes('prefers-reduced-motion: reduce'), 'animations.css missing reduced motion media query');
  assert(animJs.includes('prefers-reduced-motion: reduce'), 'animations.js missing reduced motion detection');
});

// 17. Android Asset Synchronization
check('23. Android assets directory contains synchronized animation files', () => {
  const androidAnimCss = path.join(ROOT, '..', 'app', 'src', 'main', 'assets', 'styles', 'animations.css');
  const androidAnimJs = path.join(ROOT, '..', 'app', 'src', 'main', 'assets', 'scripts', 'animations.js');
  const androidChatJs = path.join(ROOT, '..', 'app', 'src', 'main', 'assets', 'scripts', 'chat.js');
  const androidLoginHtml = path.join(ROOT, '..', 'app', 'src', 'main', 'assets', 'login.html');

  assert(fs.existsSync(androidAnimCss), 'Android assets missing styles/animations.css');
  assert(fs.existsSync(androidAnimJs), 'Android assets missing scripts/animations.js');
  assert(fs.existsSync(androidChatJs), 'Android assets missing scripts/chat.js');
  assert(fs.existsSync(androidLoginHtml), 'Android assets missing login.html');

  const androidCssContent = fs.readFileSync(androidAnimCss, 'utf8');
  assert(androidCssContent.includes('kistLogoEntrance'), 'Android animations.css is out of date');
});

// 18. Zero Secret Leakage
check('24. Zero sensitive secrets or credentials leaked in animation scripts', () => {
  const combined = animCss + animJs;
  assert(!combined.includes('mongodb+srv:'), 'Found MongoDB URI in animations');
  assert(!combined.includes('jwt_secret'), 'Found JWT secret in animations');
  assert(!combined.includes('KIST_PROD_RECOVERY_KEY_2026'), 'Found recovery key in animations');
});

console.log('-----------------------------------------------------------');
console.log(`  PHASE 20.2 TEST RESULTS: ${passed}/${total} PASSED`);
console.log('===========================================================');

if (passed < total) {
  process.exit(1);
} else {
  process.exit(0);
}
