import os
import subprocess
import shutil

temp_dir = '/tmp/git_patch_build'
if os.path.exists(temp_dir):
    shutil.rmtree(temp_dir)
os.makedirs(temp_dir)

subprocess.run(['git', 'init'], cwd=temp_dir, check=True)
subprocess.run(['git', 'config', 'user.name', 'KIST Builder'], cwd=temp_dir, check=True)
subprocess.run(['git', 'config', 'user.email', 'builder@kist.ac.in'], cwd=temp_dir, check=True)

# 1. Copy base files from current workspace
for path in [
    'Konark-Institute-Website/scripts/api.js',
    'Konark-Institute-Website/scripts/auth.js',
    'Konark-Institute-Website/package.json',
    'app/src/main/assets/scripts/api.js',
    'app/src/main/assets/scripts/auth.js'
]:
    dst = os.path.join(temp_dir, path)
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    shutil.copy2(path, dst)

# Revert package.json
pkg_path = os.path.join(temp_dir, 'Konark-Institute-Website/package.json')
with open(pkg_path, 'r', encoding='utf-8') as f:
    pkg = f.read()
pkg = pkg.replace(' && node test/phase18.step3.test.js', '')
pkg = pkg.replace(
    '    "test:phase18:step2": "node test/phase18.step2.test.js",\n    "test:phase18:step3": "node test/phase18.step3.test.js"',
    '    "test:phase18:step2": "node test/phase18.step2.test.js"'
)
with open(pkg_path, 'w', encoding='utf-8') as f:
    f.write(pkg)

# Revert auth.js
auth_cur = """  isAuthenticated() {
    const token =
      localStorage.getItem(this.TOKEN_KEY) ||
      localStorage.getItem('token') ||
      localStorage.getItem('kist_token') ||
      localStorage.getItem('jwt');
    const user = this.getCurrentUser();
    return !!(token && user);
  },"""

auth_pre = """  isAuthenticated() {
    const token = localStorage.getItem(this.TOKEN_KEY);
    const user = this.getCurrentUser();
    return !!(token && user);
  },"""

for rel in ['Konark-Institute-Website/scripts/auth.js', 'app/src/main/assets/scripts/auth.js']:
    p = os.path.join(temp_dir, rel)
    with open(p, 'r', encoding='utf-8') as f:
        c = f.read()
    assert auth_cur in c, f'auth_cur not in {rel}'
    c = c.replace(auth_cur, auth_pre)
    with open(p, 'w', encoding='utf-8') as f:
        f.write(c)

# Revert api.js
for rel in ['Konark-Institute-Website/scripts/api.js', 'app/src/main/assets/scripts/api.js']:
    p = os.path.join(temp_dir, rel)
    with open(p, 'r', encoding='utf-8') as f:
        c = f.read()

    # Revert API_CONFIG
    old_prefix = """const PRODUCTION_API_URL = 'https://kist-digital-college-portal-pro.onrender.com';\n\n"""
    assert old_prefix in c, f'old_prefix not in {rel}'
    c = c.replace(old_prefix, '')

    base_url_cur = """  baseUrl: (() => {
    try {
      if (typeof localStorage !== 'undefined') {
        const customUrl = localStorage.getItem('kist_api_base_url');
        if (customUrl && customUrl.trim()) return customUrl.trim().replace(/\\/$/, '');
      }
    } catch (e) {}

    if (typeof window !== 'undefined' && window.location && window.location.origin) {
      const origin = window.location.origin;
      // Preserve local development server if running on localhost / 127.0.0.1
      if (origin.includes('localhost:') || origin.includes('127.0.0.1:')) {
        return origin.replace(/\\/$/, '');
      }
      // AI Studio preview environments
      if (origin.includes('ais-dev') || origin.includes('ais-pre')) {
        return origin.replace(/\\/$/, '');
      }
      // Production live website domain
      if (origin.startsWith('http') && !origin.includes('file:')) {
        return origin.replace(/\\/$/, '');
      }
    }

    // Android WebView (file:///android_asset/...) and production client default:
    return PRODUCTION_API_URL;
  })(),"""

    base_url_pre = """  baseUrl: (window.location.origin && window.location.origin.startsWith('http') && !window.location.origin.includes('file:'))
    ? window.location.origin
    : 'http://localhost:5000',"""

    assert base_url_cur in c, f'base_url_cur not in {rel}'
    c = c.replace(base_url_cur, base_url_pre)

    # Revert OFFLINE_SEED_USERS comments and passwords
    c = c.replace(
        "// Seed user definitions for profile reference (passwords are strictly managed on server)",
        "// Seed credentials available for offline/testing when standalone server isn't running"
    )
    tch_cur = """    email: 'teacher@kist.ac.in',
    role: 'TEACHER',"""
    tch_pre = """    email: 'teacher@kist.ac.in',
    password: 'Teacher@123',
    role: 'TEACHER',"""
    assert tch_cur in c, f'tch_cur not in {rel}'
    c = c.replace(tch_cur, tch_pre)

    stu_cur = """    email: 'student@kist.ac.in',
    role: 'STUDENT',"""
    stu_pre = """    email: 'student@kist.ac.in',
    password: 'Student@123',
    role: 'STUDENT',"""
    assert stu_cur in c, f'stu_cur not in {rel}'
    c = c.replace(stu_cur, stu_pre)

    # Revert getToken / setToken
    tok_cur = """  getToken() {
    try {
      return (
        localStorage.getItem(API_CONFIG.tokenKey) ||
        localStorage.getItem('token') ||
        localStorage.getItem('kist_token') ||
        localStorage.getItem('jwt') ||
        null
      );
    } catch (e) {
      return null;
    }
  },

  /**
   * Set the authorization token across all supported keys
   */
  setToken(token) {
    try {
      if (token) {
        localStorage.setItem(API_CONFIG.tokenKey, token);
        localStorage.setItem('token', token);
        localStorage.setItem('kist_token', token);
        localStorage.setItem('jwt', token);
      } else {
        localStorage.removeItem(API_CONFIG.tokenKey);
        localStorage.removeItem('token');
        localStorage.removeItem('kist_token');
        localStorage.removeItem('jwt');
      }
    } catch (e) {}
  },"""

    tok_pre = """  getToken() {
    return localStorage.getItem(API_CONFIG.tokenKey);
  },

  /**
   * Set the authorization token
   */
  setToken(token) {
    if (token) {
      localStorage.setItem(API_CONFIG.tokenKey, token);
    } else {
      localStorage.removeItem(API_CONFIG.tokenKey);
    }
  },"""
    assert tok_cur in c, f'tok_cur not in {rel}'
    c = c.replace(tok_cur, tok_pre)

    # Revert request timeout and cleanEndpoint
    req_cur = """  async request(endpoint, options = {}) {
    const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    const url = endpoint.startsWith('http') ? endpoint : `${API_CONFIG.baseUrl}${cleanEndpoint}`;
    const token = this.getToken();

    const headers = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...options.headers,
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    // Configure safe request timeout (45 seconds) for Render free tier cold-starts
    let timeoutId = null;
    let requestSignal = options.signal;
    if (!requestSignal && typeof AbortController !== 'undefined') {
      const controller = new AbortController();
      requestSignal = controller.signal;
      timeoutId = setTimeout(() => controller.abort(), 45000);
    }

    try {
      const response = await fetch(url, {
        ...options,
        headers,
        signal: requestSignal,
      });

      if (timeoutId) clearTimeout(timeoutId);

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        const error = new Error(data.message || `Request failed with status ${response.status}`);
        error.status = response.status;
        error.data = data;
        throw error;
      }

      return data;
    } catch (networkError) {
      if (timeoutId) clearTimeout(timeoutId);

      if (networkError.name === 'AbortError') {
        const timeoutErr = new Error('The server is taking longer than usual to wake up (Render cold start). Please retry in a few moments.');
        timeoutErr.status = 504;
        throw timeoutErr;
      }
      // If server is unreachable (e.g. static file browsing or offline emulator),
      // provide seamless client-side verification for Phase 1 demo
      if ("""

    req_pre = """  async request(endpoint, options = {}) {
    const url = endpoint.startsWith('http') ? endpoint : `${API_CONFIG.baseUrl}${endpoint}`;
    const token = this.getToken();

    const headers = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...options.headers,
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    try {
      const response = await fetch(url, {
        ...options,
        headers,
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        const error = new Error(data.message || `Request failed with status ${response.status}`);
        error.status = response.status;
        error.data = data;
        throw error;
      }

      return data;
    } catch (networkError) {
      // If server is unreachable (e.g. static file browsing or offline emulator),
      // provide seamless client-side verification for Phase 1 demo
      if ("""
    assert req_cur in c, f'req_cur not in {rel}'
    c = c.replace(req_cur, req_pre)

    # Revert mock URLs
    c = c.replace("const url = new URL(endpoint, PRODUCTION_API_URL);", "const url = new URL(endpoint, 'http://localhost');")

    # Revert mockLogin
    ml_cur = """    if (!password || password.length < 6) {
      const err = new Error('Invalid credentials. Password too short.');
      err.status = 401;
      throw err;
    }"""
    ml_pre = """    if (user.role === 'OWNER') {
      // Owner authentication is secured on server via bcrypt hash and must not expose passwords in frontend code
      if (!password || password.length < 6) {
        const err = new Error('Invalid credentials. Password too short.');
        err.status = 401;
        throw err;
      }
    } else if (user.password !== password) {
      const err = new Error('Invalid credentials. Incorrect password.');
      err.status = 401;
      throw err;
    }"""
    assert ml_cur in c, f'ml_cur not in {rel}'
    c = c.replace(ml_cur, ml_pre)

    with open(p, 'w', encoding='utf-8') as f:
        f.write(c)

print('All base files reverted.')

# 2. Git commit base files
subprocess.run(['git', 'add', '.'], cwd=temp_dir, check=True)
subprocess.run(['git', 'commit', '-m', 'Base commit prior to Phase 18 Step 3'], cwd=temp_dir, check=True)

# 3. Copy current files over
for path in [
    'Konark-Institute-Website/scripts/api.js',
    'Konark-Institute-Website/scripts/auth.js',
    'Konark-Institute-Website/package.json',
    'Konark-Institute-Website/test/phase18.step3.test.js',
    'app/src/main/assets/scripts/api.js',
    'app/src/main/assets/scripts/auth.js'
]:
    dst = os.path.join(temp_dir, path)
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    shutil.copy2(path, dst)

subprocess.run(['git', 'add', '-A'], cwd=temp_dir, check=True)

# 4. Generate git diff / patch
patch_out = subprocess.run(['git', 'diff', '--staged', 'HEAD'], cwd=temp_dir, stdout=subprocess.PIPE, text=True, check=True)
with open('PHASE18_STEP3_GITHUB_UPDATE.patch', 'w', encoding='utf-8') as f:
    f.write(patch_out.stdout)

print(f'Patch created: {len(patch_out.stdout)} bytes')

# 5. Verify patch can be applied cleanly using git apply --check
check_res = subprocess.run(['git', 'apply', '--check', 'PHASE18_STEP3_GITHUB_UPDATE.patch'], cwd=temp_dir, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
print(f'git apply check exit code: {check_res.returncode}')
if check_res.returncode != 0:
    print('Stderr:', check_res.stderr)
