const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'pages-dist');
const allowedDirectories = ['assets', 'styles', 'scripts', 'js', 'owner', 'student', 'teacher', 'config'];

function copyDirectory(source, destination) {
  if (!fs.existsSync(source)) return;
  fs.mkdirSync(destination, { recursive: true });
  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'pages-dist' || entry.name.startsWith('.')) continue;
    const from = path.join(source, entry.name);
    const to = path.join(destination, entry.name);
    if (entry.isDirectory()) copyDirectory(from, to);
    else if (entry.name !== 'build-pages.js' && /\.(html|css|js|mjs|json|svg|png|jpe?g|webp|gif|ico|woff2?|ttf|otf|pdf)$/i.test(entry.name)) {
      fs.copyFileSync(from, to);
    }
  }
}

fs.rmSync(output, { recursive: true, force: true });
fs.mkdirSync(output, { recursive: true });

// Copy only top-level HTML pages; never publish server code, backups, environment files, or documentation.
for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
  if (entry.isFile() && entry.name.endsWith('.html')) {
    fs.copyFileSync(path.join(root, entry.name), path.join(output, entry.name));
  }
}
for (const directory of allowedDirectories) {
  copyDirectory(path.join(root, directory), path.join(output, directory));
}
// Inject an explicit Worker API base URL. This project does not configure a Pages Functions proxy.
const apiConfigPath = path.join(output, 'config', 'api-config.js');
fs.mkdirSync(path.dirname(apiConfigPath), { recursive: true });
const apiBaseUrl = String(process.env.KIST_API_BASE_URL || '').trim().replace(/\/$/, '');
if (!/^https:\/\//i.test(apiBaseUrl)) {
  throw new Error('KIST_API_BASE_URL must be set to the deployed HTTPS Cloudflare Worker URL before building Pages. Same-origin API routing is not configured.');
}
// Keep the shared fetch router in the generated Pages config. The source
// config is copied above, but the build must inject the explicit Worker URL
// without discarding the router required by pages that call fetch('/api/...').
const apiConfigTemplate = fs.readFileSync(path.join(root, 'config', 'api-config.js'), 'utf8');
const routerMarker = '/* KIST_GLOBAL_WORKER_FETCH_ROUTER */';
const routerIndex = apiConfigTemplate.indexOf(routerMarker);
if (routerIndex === -1) {
  throw new Error('config/api-config.js is missing the global Worker fetch router.');
}
const apiRouter = apiConfigTemplate.slice(routerIndex);
const generatedApiConfig =
  `window.KIST_API_BASE_URL = ${JSON.stringify(apiBaseUrl)};\n` +
  `window.KIST_ALLOW_OFFLINE_DEMO = false;\n\n` +
  apiRouter;
fs.writeFileSync(apiConfigPath, generatedApiConfig);
console.log(`Cloudflare Pages static output prepared at ${path.relative(root, output)}.`);
console.log(`Worker API configured: ${apiBaseUrl}`);
