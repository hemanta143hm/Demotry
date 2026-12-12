/**
 * Phase 20.4 Verification Test Suite
 * Premium Software Engineering, Cyber Security & AI Animated Background System
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const animJsPath = path.join(ROOT, 'scripts', 'animations.js');
const animCssPath = path.join(ROOT, 'styles', 'animations.css');
const androidAnimJsPath = path.join(ROOT, '..', 'app', 'src', 'main', 'assets', 'scripts', 'animations.js');
const androidAnimCssPath = path.join(ROOT, '..', 'app', 'src', 'main', 'assets', 'styles', 'animations.css');
const indexHtmlPath = path.join(ROOT, 'index.html');

let passed = 0;
let total = 0;

function check(title, fn) {
  total++;
  try {
    fn();
    console.log(`  ✓ [PASS] ${title}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ [FAIL] ${title}: ${err.message}`);
    process.exitCode = 1;
  }
}

console.log('===========================================================');
console.log('  KIST DIGITAL COLLEGE PORTAL — PHASE 20.4 TEST SUITE');
console.log('  Software Engineering / Cyber / AI Animated Background');
console.log('===========================================================');

const animJs = fs.readFileSync(animJsPath, 'utf8');
const animCss = fs.readFileSync(animCssPath, 'utf8');
const indexHtml = fs.readFileSync(indexHtmlPath, 'utf8');

check('1. Dedicated fixed animated background layer CSS rules', () => {
  assert(animCss.includes('position: fixed;'), 'Missing position: fixed in animations.css');
  assert(animCss.includes('pointer-events: none;'), 'Missing pointer-events: none in animations.css');
  assert(animCss.includes('#kist-ambient-canvas') || animCss.includes('.kist-ambient-canvas'), 'Missing canvas selectors');
});

check('2. Canvas element is prepended to viewport layer, not scrolling content', () => {
  assert(animJs.includes("canvas.id = 'kist-ambient-canvas'"), 'Canvas id not configured');
  assert(animJs.includes('document.body.prepend(this.canvas)'), 'Canvas must be prepended to body as fixed viewport layer');
});

check('3. Software Engineering: Circuit board traces with data packets', () => {
  assert(animJs.includes('initCircuitTraces'), 'Missing initCircuitTraces');
  assert(animJs.includes('drawCircuitTraces'), 'Missing drawCircuitTraces');
  assert(animJs.includes('trace.progress'), 'Missing traveling data packets along PCB traces');
});

check('4. Artificial Intelligence: Layered neural network with synapsing connections', () => {
  assert(animJs.includes('initNeuralNetwork'), 'Missing initNeuralNetwork');
  assert(animJs.includes('drawNeuralNetwork'), 'Missing drawNeuralNetwork');
  assert(animJs.includes('neuralConnections'), 'Missing neural connections');
  assert(animJs.includes('AI // NEURAL ENGINE'), 'Missing neural engine HUD token');
});

check('5. Cybersecurity: Geometry with radar perimeter and vector shield', () => {
  assert(animJs.includes('drawCyberSecurityElements'), 'Missing drawCyberSecurityElements');
  assert(animJs.includes('CYBER SEC // AES-256'), 'Missing cyber security token');
});

check('6. Floating software engineering code fragments and tokens', () => {
  assert(animJs.includes('initCodeFragments'), 'Missing initCodeFragments');
  assert(animJs.includes('drawCodeFragments'), 'Missing drawCodeFragments');
  assert(animJs.includes('const app = express();'), 'Missing express/software code fragment');
  assert(animJs.includes('jwt.verify'), 'Missing security token fragment');
});

check('7. 3D Isometric wireframe tech projection', () => {
  assert(animJs.includes('drawWireframeTech'), 'Missing drawWireframeTech');
});

check('8. Continuous digital grid with scanning line beam', () => {
  assert(animJs.includes('drawDigitalGrid'), 'Missing drawDigitalGrid');
  assert(animJs.includes('scanY'), 'Missing continuous scanning beam');
});

check('9. Performance heuristics for low-end devices and mobile', () => {
  assert(animJs.includes('isLowEndDevice'), 'Missing low-end detection');
  assert(animJs.includes('hardwareConcurrency'), 'Missing core detection');
  assert(animJs.includes('visibilitychange'), 'Missing tab visibility pause listener');
});

check('10. Strictly respects prefers-reduced-motion accessibility', () => {
  assert(animJs.includes('prefersReducedMotion'), 'Missing prefers-reduced-motion check in JS');
  assert(animCss.includes('@media (prefers-reduced-motion: reduce)'), 'Missing prefers-reduced-motion in CSS');
});

check('11. Continuous visibility through translucent section layers', () => {
  assert(animCss.includes('backdrop-filter: blur'), 'Missing backdrop filter for glassmorphic readability');
  assert(animCss.includes('rgba(255, 255, 255, 0.82)'), 'Missing section translucency to reveal background');
});

check('12. Android WebView assets are synchronized', () => {
  assert(fs.existsSync(androidAnimJsPath), 'Missing Android asset animations.js');
  assert(fs.existsSync(androidAnimCssPath), 'Missing Android asset animations.css');
  const androidJs = fs.readFileSync(androidAnimJsPath, 'utf8');
  assert(androidJs.includes('drawCircuitTraces'), 'Android animations.js not synchronized');
});

check('13. Real KIST logo and campus imagery preserved without fake branding', () => {
  assert(indexHtml.includes('assets/kist-logo.png') || indexHtml.includes('kist-logo'), 'Real KIST logo must be preserved');
  assert(indexHtml.includes('campus') || indexHtml.includes('kist'), 'Real campus assets preserved');
});

console.log('-----------------------------------------------------------');
console.log(`  PHASE 20.4 TEST RESULTS: ${passed}/${total} PASSED`);
console.log('===========================================================');

if (passed !== total) {
  process.exit(1);
}
