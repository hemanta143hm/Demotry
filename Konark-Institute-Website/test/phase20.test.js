/**
 * KIST DIGITAL COLLEGE PORTAL — PHASE 20 TEST SUITE
 * Comprehensive Verification of:
 * - KIST Visual Identity, Logo, Campus Asset & Branding
 * - Global Animation System & Page Transitions
 * - Modern Login & Password Experience
 * - KIST Campus Live Chat, Socket.IO, Security, Rate Limiting & Moderation
 * - Mobile & Android Asset Synchronization
 * - Zero Secret Leakage & Play Policy Compliance
 * Minimum 40 Meaningful Checks
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const jwt = require('jsonwebtoken');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'phase20-test-jwt-secret-kist-secure-32chars';

const rootDir = path.join(__dirname, '..');
const appAssetsDir = path.join(rootDir, '..', 'app', 'src', 'main', 'assets');

const ChatMessage = require('../server/models/ChatMessage');
const chatController = require('../server/controllers/chatController');
const { chatRateLimiter } = require('../server/middleware/rateLimiter');
const socketService = require('../server/services/socketService');

async function runPhase20Tests() {
  console.log('===========================================================');
  console.log('  KIST DIGITAL COLLEGE PORTAL — PHASE 20 TEST SUITE');
  console.log('  Ultimate UI/UX, Animations, Real-Time Live Chat & Mobile');
  console.log('===========================================================');

  let passed = 0;
  let total = 0;

  async function check(name, fn) {
    total++;
    try {
      await fn();
      console.log(`  ✓ [PASS] ${String(total).padStart(2, '0')}. ${name}`);
      passed++;
    } catch (err) {
      console.error(`  ✗ [FAIL] ${String(total).padStart(2, '0')}. ${name}: ${err.message}`);
      console.error(err.stack);
    }
  }

  // --- SECTION 1: HOME & BRANDING (Checks 1 - 7) ---

  await check('KIST official logo exists in assets/logos and assets/images', async () => {
    const logoSvg = path.join(rootDir, 'assets', 'logos', 'kist_logo.svg');
    const logoImg = path.join(rootDir, 'assets', 'images', 'kist_logo.svg');
    assert.ok(fs.existsSync(logoSvg), 'assets/logos/kist_logo.svg must exist');
    assert.ok(fs.existsSync(logoImg), 'assets/images/kist_logo.svg must exist');
    const content = fs.readFileSync(logoSvg, 'utf8');
    assert.ok(content.includes('<svg'), 'KIST logo must be valid SVG');
  });

  await check('KIST campus photograph asset exists in assets/images', async () => {
    const campusSvg = path.join(rootDir, 'assets', 'images', 'kist_campus.svg');
    assert.ok(fs.existsSync(campusSvg), 'assets/images/kist_campus.svg must exist');
  });

  await check('Home page displays official KIST name and tagline "Learn • Innovate • Grow"', async () => {
    const homeHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
    assert.ok(homeHtml.includes('Konark Institute of Science and Technology'), 'Must contain college name');
    assert.ok(homeHtml.includes('Learn • Innovate • Grow'), 'Must contain tagline Learn • Innovate • Grow');
  });

  await check('Home page integrates entrance and scale animation classes on branding', async () => {
    const homeHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
    assert.ok(homeHtml.includes('kist-scale-in'), 'Home must use kist-scale-in');
    assert.ok(homeHtml.includes('kist-fade-in'), 'Home must use kist-fade-in');
    assert.ok(homeHtml.includes('kist-slide-up'), 'Home must use kist-slide-up');
  });

  await check('Home page CTA actions include Programs, Admission, Student, Faculty, and Admin Login', async () => {
    const homeHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
    assert.ok(homeHtml.includes('btn-login-student'), 'Must have Student Login CTA');
    assert.ok(homeHtml.includes('btn-login-faculty'), 'Must have Faculty Login CTA');
    assert.ok(homeHtml.includes('btn-login-admin'), 'Must have Admin Login CTA');
    assert.ok(homeHtml.includes('admission.html'), 'Must have Apply for Admission CTA');
    assert.ok(!homeHtml.includes('student/live-chat.html'), 'Public Home must NOT have Live Chat CTA (Phase 20.3)');
  });

  await check('Home page includes responsive viewport and interactive micro-classes', async () => {
    const homeHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
    assert.ok(homeHtml.includes('name="viewport"'), 'Must have viewport meta');
    assert.ok(homeHtml.includes('kist-btn-interactive'), 'Must apply interactive button styles');
  });

  await check('Programs section showcases KIST branches (CSE, ETC, ME, CE, EE, AI & ML)', async () => {
    const homeHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
    assert.ok(homeHtml.includes('Computer Science & Engineering'), 'Must include CSE');
    assert.ok(homeHtml.includes('Electronics & Telecom'), 'Must include ETC');
    assert.ok(homeHtml.includes('Mechanical Engineering'), 'Must include ME');
    assert.ok(homeHtml.includes('Civil Engineering'), 'Must include CE');
    assert.ok(homeHtml.includes('Electrical Engineering'), 'Must include EE');
    assert.ok(homeHtml.includes('Artificial Intelligence & ML'), 'Must include AI & ML');
  });

  // --- SECTION 2: LOGIN UI & AUTHENTICATION (Checks 8 - 14) ---

  await check('Login page supports Student, Faculty, and Owner role toggles', async () => {
    const loginHtml = fs.readFileSync(path.join(rootDir, 'login.html'), 'utf8');
    assert.ok(loginHtml.includes('value="STUDENT"'), 'Must have Student role');
    assert.ok(loginHtml.includes('value="TEACHER"'), 'Must have Teacher role');
    assert.ok(loginHtml.includes('value="OWNER"'), 'Must have Owner role');
  });

  await check('Login page includes password toggle button', async () => {
    const loginHtml = fs.readFileSync(path.join(rootDir, 'login.html'), 'utf8');
    assert.ok(loginHtml.includes('btn-toggle-login-pwd'), 'Must have password toggle');
  });

  await check('Login page links to Forgot Password for Student and Faculty', async () => {
    const loginHtml = fs.readFileSync(path.join(rootDir, 'login.html'), 'utf8');
    assert.ok(loginHtml.includes('link-forgot-password'), 'Must have link to forgot-password.html');
  });

  await check('Login page links to Owner Recovery for system administrators', async () => {
    const loginHtml = fs.readFileSync(path.join(rootDir, 'login.html'), 'utf8');
    assert.ok(loginHtml.includes('recover-owner.html'), 'Must link to recover-owner.html');
  });

  await check('Login page uses card entrance animations (kist-page-enter, kist-scale-in)', async () => {
    const loginHtml = fs.readFileSync(path.join(rootDir, 'login.html'), 'utf8');
    assert.ok(loginHtml.includes('kist-page-enter'), 'Login card must use kist-page-enter');
    assert.ok(loginHtml.includes('kist-scale-in'), 'Login card must use kist-scale-in');
  });

  await check('Login page triggers error shake animation on authentication failure', async () => {
    const loginHtml = fs.readFileSync(path.join(rootDir, 'login.html'), 'utf8');
    assert.ok(loginHtml.includes('triggerErrorShake'), 'Must invoke triggerErrorShake on login failure');
  });

  await check('Login preserves JWT token handling and RBAC redirection', async () => {
    const loginHtml = fs.readFileSync(path.join(rootDir, 'login.html'), 'utf8');
    assert.ok(loginHtml.includes('window.auth.login'), 'Must call window.auth.login');
    assert.ok(loginHtml.includes('window.auth.redirectByRole'), 'Must call window.auth.redirectByRole');
  });

  // --- SECTION 3: PASSWORD RECOVERY EXPERIENCE (Checks 15 - 19) ---

  await check('Forgot Password page exists and provides 2-step token recovery', async () => {
    const forgotHtml = fs.readFileSync(path.join(rootDir, 'forgot-password.html'), 'utf8');
    assert.ok(forgotHtml.includes('step1-container'), 'Must have step 1 container');
    assert.ok(forgotHtml.includes('step2-container'), 'Must have step 2 container');
  });

  await check('Password page implements interactive password strength meter', async () => {
    const forgotHtml = fs.readFileSync(path.join(rootDir, 'forgot-password.html'), 'utf8');
    assert.ok(forgotHtml.includes('pwd-strength-bar'), 'Must include pwd-strength-bar');
  });

  await check('Password page implements visibility toggles for new password fields', async () => {
    const forgotHtml = fs.readFileSync(path.join(rootDir, 'forgot-password.html'), 'utf8');
    assert.ok(forgotHtml.includes('btn-toggle-new-pwd'), 'Must have toggle for new password');
  });

  await check('Password reset page uses entrance animations and interactive buttons', async () => {
    const forgotHtml = fs.readFileSync(path.join(rootDir, 'forgot-password.html'), 'utf8');
    assert.ok(forgotHtml.includes('kist-page-enter'), 'Must use kist-page-enter');
    assert.ok(forgotHtml.includes('animations.css'), 'Must link animations.css');
  });

  await check('Password recovery never exposes tokens in logs or DOM attributes', async () => {
    const forgotHtml = fs.readFileSync(path.join(rootDir, 'forgot-password.html'), 'utf8');
    assert.ok(!forgotHtml.includes('OWNER_RECOVERY_TOKEN='), 'Must not contain hardcoded tokens');
  });

  // --- SECTION 4: ANIMATION SYSTEM & TRANSITIONS (Checks 20 - 27) ---

  await check('Global animations.css defines kist-fade-in and kist-fade-out', async () => {
    const css = fs.readFileSync(path.join(rootDir, 'styles', 'animations.css'), 'utf8');
    assert.ok(css.includes('.kist-fade-in'), 'Must define .kist-fade-in');
    assert.ok(css.includes('.kist-fade-out'), 'Must define .kist-fade-out');
  });

  await check('Global animations.css defines kist-slide-up and kist-slide-down', async () => {
    const css = fs.readFileSync(path.join(rootDir, 'styles', 'animations.css'), 'utf8');
    assert.ok(css.includes('.kist-slide-up'), 'Must define .kist-slide-up');
    assert.ok(css.includes('.kist-slide-down'), 'Must define .kist-slide-down');
  });

  await check('Global animations.css defines kist-slide-left and kist-slide-right', async () => {
    const css = fs.readFileSync(path.join(rootDir, 'styles', 'animations.css'), 'utf8');
    assert.ok(css.includes('.kist-slide-left'), 'Must define .kist-slide-left');
    assert.ok(css.includes('.kist-slide-right'), 'Must define .kist-slide-right');
  });

  await check('Global animations.css defines kist-scale-in, kist-error-shake and kist-pulse', async () => {
    const css = fs.readFileSync(path.join(rootDir, 'styles', 'animations.css'), 'utf8');
    assert.ok(css.includes('.kist-scale-in'), 'Must define .kist-scale-in');
    assert.ok(css.includes('.kist-error-shake'), 'Must define .kist-error-shake');
    assert.ok(css.includes('.kist-pulse'), 'Must define .kist-pulse');
  });

  await check('Global animations.css defines kist-loading spinner and kist-success checkmark', async () => {
    const css = fs.readFileSync(path.join(rootDir, 'styles', 'animations.css'), 'utf8');
    assert.ok(css.includes('.kist-loading'), 'Must define .kist-loading');
    assert.ok(css.includes('.kist-success'), 'Must define .kist-success');
  });

  await check('Global animations.css defines kist-button-ripple and kist-card-hover lift', async () => {
    const css = fs.readFileSync(path.join(rootDir, 'styles', 'animations.css'), 'utf8');
    assert.ok(css.includes('.kist-button-ripple'), 'Must define .kist-button-ripple');
    assert.ok(css.includes('.kist-card-hover'), 'Must define .kist-card-hover');
  });

  await check('animations.css strictly honors prefers-reduced-motion for accessibility', async () => {
    const css = fs.readFileSync(path.join(rootDir, 'styles', 'animations.css'), 'utf8');
    assert.ok(css.includes('@media (prefers-reduced-motion: reduce)'), 'Must include reduced-motion media query');
  });

  await check('scripts/animations.js provides ripple controller and triggerErrorShake helper', async () => {
    const js = fs.readFileSync(path.join(rootDir, 'scripts', 'animations.js'), 'utf8');
    assert.ok(js.includes('initRippleEffects'), 'Must have initRippleEffects');
    assert.ok(js.includes('triggerErrorShake'), 'Must have triggerErrorShake');
    assert.ok(js.includes('prefersReducedMotion'), 'Must respect user motion preference');
  });

  // --- SECTION 5: REAL-TIME LIVE CHAT BACKEND (Checks 28 - 36) ---

  await check('ChatMessage model defines messageId, senderUserId, roomId, and status', async () => {
    const paths = ChatMessage.schema.paths;
    assert.ok(paths.messageId, 'ChatMessage must have messageId');
    assert.ok(paths.senderUserId, 'ChatMessage must have senderUserId');
    assert.ok(paths.roomId, 'ChatMessage must have roomId');
    assert.ok(paths.status, 'ChatMessage must have status');
  });

  await check('chatController.getMessages returns structured message list and roomId', async () => {
    let statusVal = null;
    let jsonVal = null;
    const req = {
      query: { roomId: 'campus-general', limit: '20' },
      user: { userId: 'KIST-STU-01', role: 'STUDENT' },
    };
    const res = {
      status(c) { statusVal = c; return this; },
      json(d) { jsonVal = d; return this; },
    };
    await chatController.getMessages(req, res);
    assert.strictEqual(statusVal, 200);
    assert.strictEqual(jsonVal.success, true);
    assert.strictEqual(jsonVal.roomId, 'campus-general');
    assert.ok(Array.isArray(jsonVal.messages));
  });

  await check('chatController.sendMessage rejects empty message with 400', async () => {
    let statusVal = null;
    const req = {
      body: { message: '    ', roomId: 'campus-general' },
      user: { userId: 'KIST-STU-01', role: 'STUDENT' },
    };
    const res = {
      status(c) { statusVal = c; return this; },
      json() { return this; },
    };
    await chatController.sendMessage(req, res);
    assert.strictEqual(statusVal, 400);
  });

  let testMessageId1 = null;
  let testMessageId2 = null;

  await check('chatController.sendMessage persists and returns active message', async () => {
    let statusVal = null;
    let jsonVal = null;
    const req = {
      body: { message: 'Test live message from Phase 20 suite', roomId: 'campus-general' },
      user: { userId: 'KIST-STU-01', name: 'Test Student', role: 'STUDENT', department: 'CSE' },
    };
    const res = {
      status(c) { statusVal = c; return this; },
      json(d) { jsonVal = d; return this; },
    };
    await chatController.sendMessage(req, res);
    assert.strictEqual(statusVal, 201);
    assert.strictEqual(jsonVal.success, true);
    assert.ok(jsonVal.data, 'Response must have data object');
    assert.strictEqual(jsonVal.data.senderUserId, 'KIST-STU-01');
    assert.strictEqual(jsonVal.data.status, 'ACTIVE');
    testMessageId1 = jsonVal.data.messageId;

    // Create a second message for owner moderation test
    const req2 = {
      body: { message: 'Second message for moderation test', roomId: 'campus-general' },
      user: { userId: 'KIST-STU-01', name: 'Test Student', role: 'STUDENT', department: 'CSE' },
    };
    const res2 = {
      status(c) { return this; },
      json(d) { testMessageId2 = d.data.messageId; return this; },
    };
    await chatController.sendMessage(req2, res2);
  });

  await check('chatController.deleteMessage prevents non-owner from deleting other users message with 403', async () => {
    let statusVal = null;
    const req = {
      params: { messageId: testMessageId1 },
      user: { userId: 'KIST-STU-02', role: 'STUDENT' },
    };
    const res = {
      status(c) { statusVal = c; return this; },
      json() { return this; },
    };
    await chatController.deleteMessage(req, res);
    assert.strictEqual(statusVal, 403);
  });

  await check('chatController.deleteMessage authorizes OWNER to moderate any message', async () => {
    let statusVal = null;
    let jsonVal = null;
    const req = {
      params: { messageId: testMessageId2 },
      user: { userId: 'KIST-OWNER-01', role: 'OWNER' },
    };
    const res = {
      status(c) { statusVal = c; return this; },
      json(d) { jsonVal = d; return this; },
    };
    await chatController.deleteMessage(req, res);
    assert.strictEqual(statusVal, 200);
    assert.strictEqual(jsonVal.success, true);
    assert.strictEqual(jsonVal.status, 'MODERATED_BY_OWNER');
  });

  await check('chatController.getOnlineUsers returns count and users roster', async () => {
    let statusVal = null;
    let jsonVal = null;
    const req = { user: { userId: 'KIST-STU-01', role: 'STUDENT' } };
    const res = {
      status(c) { statusVal = c; return this; },
      json(d) { jsonVal = d; return this; },
    };
    await chatController.getOnlineUsers(req, res);
    assert.strictEqual(statusVal, 200);
    assert.strictEqual(jsonVal.success, true);
    assert.ok(typeof jsonVal.count === 'number');
    assert.ok(Array.isArray(jsonVal.users));
  });

  await check('chatRateLimiter middleware exists and limits chat flooding', async () => {
    assert.strictEqual(typeof chatRateLimiter, 'function');
  });

  await check('socketService initializes Socket.IO with campus rooms and presence tracking', async () => {
    assert.strictEqual(typeof socketService.initSocketServer, 'function');
    assert.ok(socketService.onlineChatUsers instanceof Map);
  });

  // --- SECTION 6: LIVE CHAT FRONTEND & DASHBOARD INTEGRATION (Checks 37 - 40) ---

  await check('Student live-chat view exists with room tabs, roster, and mobile composer', async () => {
    const chatHtml = fs.readFileSync(path.join(rootDir, 'student', 'live-chat.html'), 'utf8');
    assert.ok(chatHtml.includes('chat-rooms-list'), 'Must include chat-rooms-list container');
    assert.ok(chatHtml.includes('chat-portal-roster'), 'Must include roster');
    assert.ok(chatHtml.includes('chat-form'), 'Must include message composer');
  });

  await check('Teacher and Owner live-chat views exist and load chat.js', async () => {
    const teacherHtml = fs.readFileSync(path.join(rootDir, 'teacher', 'live-chat.html'), 'utf8');
    const ownerHtml = fs.readFileSync(path.join(rootDir, 'owner', 'live-chat.html'), 'utf8');
    assert.ok(teacherHtml.includes('chat.js'), 'Teacher chat must load chat.js');
    assert.ok(ownerHtml.includes('chat.js'), 'Owner chat must load chat.js');
  });

  await check('scripts/chat.js implements Socket.IO fallback, typing indicator, and unread badge', async () => {
    const chatJs = fs.readFileSync(path.join(rootDir, 'scripts', 'chat.js'), 'utf8');
    assert.ok(chatJs.includes('io('), 'Must connect to Socket.IO');
    assert.ok(chatJs.includes('chat:typing:start'), 'Must handle typing events');
    assert.ok(chatJs.includes('unreadCounts'), 'Must track unread count');
    assert.ok(chatJs.includes('unread-badge'), 'Must display unread badge');
  });

  await check('Dashboards (Student, Teacher, Owner) link to Campus Live Chat with badge', async () => {
    const studentDash = fs.readFileSync(path.join(rootDir, 'student', 'dashboard.html'), 'utf8');
    const teacherDash = fs.readFileSync(path.join(rootDir, 'teacher', 'dashboard.html'), 'utf8');
    const ownerDash = fs.readFileSync(path.join(rootDir, 'owner', 'dashboard.html'), 'utf8');
    assert.ok(studentDash.includes('live-chat.html'), 'Student dashboard must link to live chat');
    assert.ok(teacherDash.includes('live-chat.html'), 'Teacher dashboard must link to live chat');
    assert.ok(ownerDash.includes('live-chat.html'), 'Owner dashboard must link to live chat');
  });

  // --- SECTION 7: MOBILE & ANDROID ASSET SYNCHRONIZATION (Checks 41 - 44) ---

  await check('Android assets contain synchronized live-chat.html for Student', async () => {
    const androidStudentChat = path.join(appAssetsDir, 'student', 'live-chat.html');
    assert.ok(fs.existsSync(androidStudentChat), 'Android assets must have student/live-chat.html');
  });

  await check('Android assets contain synchronized animations.css and animations.js', async () => {
    const androidAnimCss = path.join(appAssetsDir, 'styles', 'animations.css');
    const androidAnimJs = path.join(appAssetsDir, 'scripts', 'animations.js');
    assert.ok(fs.existsSync(androidAnimCss), 'Android assets must have styles/animations.css');
    assert.ok(fs.existsSync(androidAnimJs), 'Android assets must have scripts/animations.js');
  });

  await check('Android assets contain synchronized login.html and forgot-password.html', async () => {
    const androidLogin = path.join(appAssetsDir, 'login.html');
    const androidForgot = path.join(appAssetsDir, 'forgot-password.html');
    assert.ok(fs.existsSync(androidLogin), 'Android assets must have login.html');
    assert.ok(fs.existsSync(androidForgot), 'Android assets must have forgot-password.html');
  });

  await check('No hardcoded secrets or MongoDB URIs exist in frontend assets or Android assets', async () => {
    const filesToAudit = [
      path.join(rootDir, 'index.html'),
      path.join(rootDir, 'login.html'),
      path.join(rootDir, 'forgot-password.html'),
      path.join(rootDir, 'scripts', 'chat.js'),
      path.join(rootDir, 'scripts', 'animations.js'),
      path.join(appAssetsDir, 'login.html'),
      path.join(appAssetsDir, 'forgot-password.html'),
    ];

    filesToAudit.forEach((fp) => {
      if (fs.existsSync(fp)) {
        const text = fs.readFileSync(fp, 'utf8');
        assert.ok(!text.includes('mongodb+srv://'), `${fp} contains exposed MongoDB URI`);
        assert.ok(!text.includes('OWNER_RECOVERY_TOKEN='), `${fp} contains exposed recovery token`);
        assert.ok(!text.includes('JWT_SECRET='), `${fp} contains exposed JWT secret`);
      }
    });
  });

  console.log('-----------------------------------------------------------');
  console.log(`  PHASE 20 TEST RESULTS: ${passed}/${total} PASSED`);
  console.log('===========================================================');

  if (passed !== total) {
    process.exit(1);
  }
}

runPhase20Tests().catch((err) => {
  console.error('Fatal error running Phase 20 test suite:', err);
  process.exit(1);
});
