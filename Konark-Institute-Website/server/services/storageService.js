const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { isFirebaseConfigured, getStorageBucket, getFirebaseStatus } = require('./firebaseAdmin');

// Configuration
const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB

// Legacy upload directories (kept for 100% backwards compatibility with earlier phase tests)
const STORAGE_DIR = path.join(__dirname, '../../uploads/study-materials');
const SUBMISSION_STORAGE_DIR = path.join(__dirname, '../../uploads/assignment-submissions');
const NOTICE_STORAGE_DIR = path.join(__dirname, '../../uploads/notices');

// Mobile Self-Hosted Termux Storage Root (Configurable via LOCAL_STORAGE_ROOT)
const LOCAL_STORAGE_ROOT = process.env.LOCAL_STORAGE_ROOT
  ? path.resolve(process.env.LOCAL_STORAGE_ROOT)
  : path.join(__dirname, '../../storage');

// Full directory hierarchy for all college portal asset categories
const STORAGE_CATEGORIES = [
  'study-materials',
  'assignment-submissions',
  'notices',
  'admission',
  'profiles',
  'branding',
  'library',
  'placement',
  'scholarships',
  'events',
  'chat',
  'projects',
  'internships',
  'discussions',
];

// Ensure all local and Termux storage directories exist safely
[
  STORAGE_DIR,
  SUBMISSION_STORAGE_DIR,
  NOTICE_STORAGE_DIR,
  LOCAL_STORAGE_ROOT,
  ...STORAGE_CATEGORIES.map((cat) => path.join(LOCAL_STORAGE_ROOT, cat)),
].forEach((dir) => {
  try {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  } catch (e) {
    // Directory will be lazily created on first write if needed
  }
});

// Strictly forbidden executable / script file extensions
const FORBIDDEN_EXTENSIONS = new Set([
  '.exe',
  '.bat',
  '.cmd',
  '.sh',
  '.bash',
  '.js',
  '.mjs',
  '.cjs',
  '.vbs',
  '.msi',
  '.php',
  '.py',
  '.rb',
  '.pl',
  '.jar',
  '.apk',
  '.com',
  '.scr',
  '.pif',
  '.reg',
  '.bin',
  '.elf',
  '.dll',
  '.so',
  '.dylib',
  '.jsp',
  '.asp',
  '.aspx',
]);

// Whitelisted safe extensions for documents, presentations, notes, & images
const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.doc',
  '.docx',
  '.ppt',
  '.pptx',
  '.xls',
  '.xlsx',
  '.txt',
  '.rtf',
  '.odt',
  '.odp',
  '.ods',
  '.csv',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.svg',
  '.zip',
  '.tar',
  '.gz',
  '.mp4',
  '.webm',
]);

// Standard MIME type mapping
const MIME_TYPE_MAP = {
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.txt': 'text/plain',
  '.csv': 'text/csv',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.zip': 'application/zip',
  '.mp4': 'video/mp4',
};

/**
 * Returns the currently active storage provider.
 * Supports REMOTE_TERMUX_STORAGE (primary production mode), LOCAL_TERMUX_STORAGE (local fallback),
 * local, and firebase (legacy cloud).
 */
function getActiveStorageProvider() {
  if (process.env.STORAGE_PROVIDER) {
    const prov = process.env.STORAGE_PROVIDER.trim();
    if (prov.toUpperCase() === 'FIREBASE' && isFirebaseConfigured()) return 'firebase';
    if (prov.toLowerCase() === 'termux' || prov === 'REMOTE_TERMUX_STORAGE') return 'REMOTE_TERMUX_STORAGE';
    if (prov === 'LOCAL_TERMUX_STORAGE') return 'LOCAL_TERMUX_STORAGE';
    if (prov.toLowerCase() === 'local') return 'local';
    return prov;
  }
  if (process.env.TERMUX_STORAGE_BASE_URL && process.env.TERMUX_STORAGE_BASE_URL.trim()) {
    return 'REMOTE_TERMUX_STORAGE';
  }
  return 'LOCAL_TERMUX_STORAGE';
}

/**
 * Checks if the remote Termux storage node URL is configured.
 */
function isRemoteTermuxConfigured() {
  return Boolean(process.env.TERMUX_STORAGE_BASE_URL && process.env.TERMUX_STORAGE_BASE_URL.trim());
}

/**
 * Returns sanitized base URL for remote Termux storage node.
 */
function getTermuxStorageBaseUrl() {
  return process.env.TERMUX_STORAGE_BASE_URL ? process.env.TERMUX_STORAGE_BASE_URL.trim().replace(/\/+$/, '') : '';
}

/**
 * Returns shared authentication token for Termux storage node.
 */
function getTermuxStorageToken() {
  return process.env.TERMUX_STORAGE_TOKEN ? process.env.TERMUX_STORAGE_TOKEN.trim() : '';
}

/**
 * Returns remote storage node request timeout in milliseconds (default 10s).
 */
function getTermuxTimeoutMs() {
  return parseInt(process.env.TERMUX_STORAGE_TIMEOUT_MS || '10000', 10);
}

/**
 * Uploads a file payload to the remote Termux storage node via HTTPS/HTTP.
 * Fails gracefully without crashing Render if the node is offline, asleep, or times out.
 */
async function uploadToTermuxNode({ fileName, category, fileData, mimeType, prefix = 'kist' }) {
  const baseUrl = getTermuxStorageBaseUrl();
  const token = getTermuxStorageToken();
  const timeoutMs = getTermuxTimeoutMs();

  if (!baseUrl) {
    return {
      success: false,
      code: 'STORAGE_NODE_UNCONFIGURED',
      message: 'TERMUX_STORAGE_BASE_URL is not configured.',
      errors: ['TERMUX_STORAGE_BASE_URL is not configured.'],
    };
  }

  let base64Data = '';
  if (Buffer.isBuffer(fileData)) {
    base64Data = fileData.toString('base64');
  } else if (typeof fileData === 'string') {
    if (fileData.includes(';base64,')) {
      base64Data = fileData.split(';base64,')[1];
    } else {
      base64Data = fileData;
    }
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    const headers = {
      'Content-Type': 'application/json',
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
      headers['x-termux-storage-token'] = token;
    }

    const payload = JSON.stringify({
      fileName: path.basename(fileName),
      category,
      fileData: base64Data,
      mimeType,
      prefix,
    });

    const response = await fetch(`${baseUrl}/storage/upload`, {
      method: 'POST',
      headers,
      body: payload,
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    const data = await response.json().catch(() => ({}));

    if (response.ok && data.success) {
      return {
        success: true,
        storageId: data.storageId || data.storageReference,
        storageReference: data.storageReference,
        storagePath: data.storagePath,
        fileName: data.fileName || path.basename(fileName),
        fileSize: data.size,
        mimeType: data.mimeType || mimeType,
        provider: 'REMOTE_TERMUX_STORAGE',
        storageProvider: 'REMOTE_TERMUX_STORAGE',
      };
    }

    return {
      success: false,
      code: data.code || 'STORAGE_NODE_ERROR',
      message: data.message || `Remote storage node error (HTTP ${response.status})`,
      errors: [data.message || `Remote storage node error: HTTP ${response.status}`],
    };
  } catch (err) {
    const isTimeout = err.name === 'AbortError' || err.message.includes('timeout') || err.message.includes('aborted');
    console.warn(`[StorageService] Remote Termux storage node unreachable: ${isTimeout ? 'Timeout (' + timeoutMs + 'ms)' : err.message}`);
    return {
      success: false,
      code: 'STORAGE_UNAVAILABLE',
      message: isTimeout
        ? `Remote storage node timed out after ${timeoutMs}ms.`
        : 'Remote storage node (Termux) is temporarily offline or unreachable.',
      errors: [
        'Remote storage node (Termux) is temporarily offline or unreachable. Please verify that the Termux storage node and Cloudflare Tunnel are active.',
      ],
    };
  }
}

/**
 * Streams a stored file directly from the remote Termux storage node.
 * Returns null if not found or if the node is offline.
 */
async function streamFromTermuxNode(category, storageReference) {
  const baseUrl = getTermuxStorageBaseUrl();
  const token = getTermuxStorageToken();
  const timeoutMs = getTermuxTimeoutMs();

  if (!baseUrl) return null;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    const headers = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
      headers['x-termux-storage-token'] = token;
    }

    const response = await fetch(`${baseUrl}/storage/file/${encodeURIComponent(category)}/${encodeURIComponent(storageReference)}`, {
      method: 'GET',
      headers,
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok || !response.body) {
      return null;
    }

    const { Readable } = require('stream');
    const nodeStream = Readable.fromWeb(response.body);

    return {
      stream: nodeStream,
      contentType: response.headers.get('content-type') || 'application/octet-stream',
      contentLength: response.headers.get('content-length'),
      source: 'remote_termux',
    };
  } catch (err) {
    console.warn('[StorageService] Error streaming from Termux node:', err.message);
    return null;
  }
}

/**
 * Deletes a file from the remote Termux storage node.
 */
async function deleteFromTermuxNode(category, storageReference) {
  const baseUrl = getTermuxStorageBaseUrl();
  const token = getTermuxStorageToken();
  const timeoutMs = getTermuxTimeoutMs();

  if (!baseUrl) return { success: false, message: 'Base URL unconfigured' };

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    const headers = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
      headers['x-termux-storage-token'] = token;
    }

    const response = await fetch(`${baseUrl}/storage/file/${encodeURIComponent(category)}/${encodeURIComponent(storageReference)}`, {
      method: 'DELETE',
      headers,
      signal: controller.signal,
    });

    clearTimeout(timeoutId);
    return await response.json().catch(() => ({ success: response.ok }));
  } catch (err) {
    console.warn('[StorageService] Error deleting from Termux node:', err.message);
    return { success: false, message: err.message };
  }
}

/**
 * Checks health and latency of the remote Termux storage node.
 */
async function checkTermuxHealth() {
  const baseUrl = getTermuxStorageBaseUrl();
  if (!baseUrl) {
    return { configured: false, online: false, message: 'TERMUX_STORAGE_BASE_URL not set' };
  }

  const startTime = Date.now();
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000);

    const response = await fetch(`${baseUrl}/storage/health`, {
      method: 'GET',
      signal: controller.signal,
    });

    clearTimeout(timeoutId);
    const latencyMs = Date.now() - startTime;

    if (response.ok) {
      const data = await response.json().catch(() => ({}));
      return {
        configured: true,
        online: true,
        latencyMs,
        service: data.service || 'KIST Remote Storage Node',
        timestamp: new Date().toISOString(),
      };
    }
    return {
      configured: true,
      online: false,
      latencyMs,
      statusCode: response.status,
    };
  } catch (err) {
    return {
      configured: true,
      online: false,
      error: err.name === 'AbortError' ? 'Timeout' : err.message,
    };
  }
}

/**
 * Validates uploaded file metadata, size, extension, and security restrictions.
 */
function validateFile({ fileName, fileSize, mimeType, materialType, fileUrl }) {
  const errors = [];

  // If this is a purely external link or video link
  if (materialType === 'LINK' || (fileUrl && !fileName)) {
    if (!fileUrl || typeof fileUrl !== 'string') {
      errors.push('External link URL is required for LINK material type');
    } else if (!/^https?:\/\/.+/i.test(fileUrl.trim())) {
      errors.push('Link URL must begin with http:// or https://');
    }
    return {
      isValid: errors.length === 0,
      errors,
      isLink: true,
    };
  }

  if (!fileName || typeof fileName !== 'string') {
    errors.push('File name is required');
    return { isValid: false, errors };
  }

  // 1. Sanitize & check extension
  const ext = path.extname(fileName).toLowerCase();

  if (FORBIDDEN_EXTENSIONS.has(ext)) {
    errors.push(`Executable and script files (${ext}) are strictly prohibited for security.`);
  } else if (!ALLOWED_EXTENSIONS.has(ext)) {
    errors.push(`File extension '${ext}' is not supported. Please upload a PDF, DOC, PPT, XLS, TXT, or Image.`);
  }

  // 2. Check file size
  const parsedSize = Number(fileSize) || 0;
  if (parsedSize > MAX_FILE_SIZE_BYTES) {
    errors.push('File size exceeds the allowed limit.');
  }

  return {
    isValid: errors.length === 0,
    errors,
    extension: ext,
    detectedMime: MIME_TYPE_MAP[ext] || mimeType || 'application/octet-stream',
    isLink: false,
  };
}

/**
 * Generates a safe, non-guessable, collisions-free storage reference name.
 */
function generateStorageFileName(originalFileName, prefix = 'kist_mat') {
  const ext = path.extname(originalFileName || '').toLowerCase();
  const randomBytes = crypto.randomBytes(16).toString('hex');
  const timestamp = Date.now();
  return `${prefix}_${timestamp}_${randomBytes}${ext}`;
}

/**
 * Helper to convert file data (base64 string or buffer) into Buffer.
 */
function parseFileData(fileData, fallbackLabel = 'KIST File') {
  if (Buffer.isBuffer(fileData)) {
    return fileData;
  }
  if (typeof fileData === 'string' && fileData.trim()) {
    if (fileData.includes(';base64,')) {
      const base64Data = fileData.split(';base64,')[1];
      return Buffer.from(base64Data, 'base64');
    }
    return Buffer.from(fileData, 'base64');
  }
  return Buffer.from(`${fallbackLabel}\nGenerated: ${new Date().toISOString()}`);
}

/**
 * Uploads a file buffer to Firebase Cloud Storage.
 */
async function uploadBufferToFirebase(destinationPath, buffer, mimeType, metadata = {}) {
  const bucket = getStorageBucket();
  if (!bucket) {
    throw new Error('Firebase Storage bucket is not available.');
  }

  const file = bucket.file(destinationPath);
  await file.save(buffer, {
    metadata: {
      contentType: mimeType || 'application/octet-stream',
      metadata: {
        ...metadata,
        uploadedAt: new Date().toISOString(),
      },
    },
    resumable: false,
  });

  return {
    storageProvider: 'firebase',
    storagePath: destinationPath,
    bucket: bucket.name,
    sizeBytes: buffer.length,
    mimeType,
  };
}

/**
 * Downloads a file buffer from Firebase Cloud Storage.
 */
async function downloadBufferFromFirebase(storagePath) {
  const bucket = getStorageBucket();
  if (!bucket) {
    throw new Error('Firebase Storage bucket is not available.');
  }
  const file = bucket.file(storagePath);
  const [buffer] = await file.download();
  return buffer;
}

/**
 * Obtains a readable stream for a file stored in Firebase Cloud Storage.
 */
function getFirebaseStream(storagePath) {
  const bucket = getStorageBucket();
  if (!bucket) {
    return null;
  }
  const file = bucket.file(storagePath);
  return file.createReadStream();
}

/**
 * Persists study material file to Termux Local Storage (primary) or Firebase (if explicitly configured).
 */
async function saveStudyMaterialFile({
  fileName,
  fileSize,
  mimeType,
  fileData,
  fileUrl,
  materialType,
}) {
  const validation = validateFile({ fileName, fileSize, mimeType, materialType, fileUrl });
  if (!validation.isValid) {
    return {
      success: false,
      errors: validation.errors,
    };
  }

  if (validation.isLink) {
    return {
      success: true,
      fileName: 'External Resource',
      fileUrl: fileUrl.trim(),
      storageReference: '',
      storageProvider: 'external',
      storagePath: '',
      fileSize: 0,
      mimeType: 'text/html',
      isLink: true,
    };
  }

  const defaultProv = getActiveStorageProvider();

  // 1. Remote Termux Storage Node (Production Architecture)
  if (
    (defaultProv === 'REMOTE_TERMUX_STORAGE' || defaultProv === 'termux') &&
    isRemoteTermuxConfigured()
  ) {
    const remoteResult = await uploadToTermuxNode({
      fileName,
      category: 'study-materials',
      fileData,
      mimeType: validation.detectedMime,
      prefix: 'mat',
    });

    if (remoteResult.success) {
      return {
        success: true,
        fileName: path.basename(fileName),
        storageReference: remoteResult.storageReference,
        storageProvider: 'REMOTE_TERMUX_STORAGE',
        storagePath: remoteResult.storagePath,
        fileUrl: `/api/study-materials/download/${remoteResult.storageReference}`,
        fileSize: remoteResult.fileSize || Number(fileSize) || 0,
        mimeType: remoteResult.mimeType || validation.detectedMime,
        isLink: false,
      };
    }

    // Do NOT silently save to ephemeral disk in production when remote Termux is configured
    return {
      success: false,
      code: remoteResult.code || 'STORAGE_UNAVAILABLE',
      message: remoteResult.message || 'Remote Termux storage node is temporarily offline.',
      errors: remoteResult.errors || ['Remote storage node is temporarily unavailable.'],
    };
  }

  const storageRef = generateStorageFileName(fileName, 'kist_mat');
  const buffer = parseFileData(fileData, `KIST Study Material: ${fileName}`);

  if (buffer.length > MAX_FILE_SIZE_BYTES) {
    return {
      success: false,
      errors: ['File size exceeds the allowed limit.'],
    };
  }

  let storageProvider = defaultProv === 'REMOTE_TERMUX_STORAGE' ? 'LOCAL_TERMUX_STORAGE' : defaultProv;
  let storagePath = `study-materials/${storageRef}`;

  // 1. Firebase Storage upload if configured and requested
  if (defaultProv === 'firebase' && isFirebaseConfigured()) {
    try {
      await uploadBufferToFirebase(storagePath, buffer, validation.detectedMime, {
        originalFileName: path.basename(fileName),
        category: 'study-materials',
      });
      storageProvider = 'firebase';
    } catch (fbErr) {
      console.warn('[StorageService] Firebase upload error, falling back to local:', fbErr.message);
      storageProvider = 'LOCAL_TERMUX_STORAGE';
    }
  }

  // 2. Primary local Termux storage write
  try {
    const termuxDir = path.join(LOCAL_STORAGE_ROOT, 'study-materials');
    if (!fs.existsSync(termuxDir)) {
      fs.mkdirSync(termuxDir, { recursive: true });
    }
    fs.writeFileSync(path.join(termuxDir, storageRef), buffer);
  } catch (termuxErr) {
    console.warn('[StorageService] Termux storage write warning:', termuxErr.message);
  }

  // 3. Mirror write to legacy uploads/ for backwards compatibility
  try {
    if (!fs.existsSync(STORAGE_DIR)) {
      fs.mkdirSync(STORAGE_DIR, { recursive: true });
    }
    const targetPath = path.join(STORAGE_DIR, storageRef);
    fs.writeFileSync(targetPath, buffer);
  } catch (localErr) {
    if (storageProvider !== 'firebase') {
      return { success: false, errors: ['Failed to persist file to storage.'] };
    }
  }

  return {
    success: true,
    fileName: path.basename(fileName),
    storageReference: storageRef,
    storageProvider,
    storagePath,
    fileUrl: `/api/study-materials/download/${storageRef}`,
    fileSize: buffer.length,
    mimeType: validation.detectedMime,
    isLink: false,
  };
}

/**
 * Validates and saves an assignment submission file.
 */
async function saveAssignmentSubmissionFile({
  fileName,
  fileSize,
  mimeType,
  fileData,
  allowedExtensions = [],
  maxSizeBytes = MAX_FILE_SIZE_BYTES,
}) {
  const errors = [];
  if (!fileName || typeof fileName !== 'string') {
    return { success: false, errors: ['File name is required.'] };
  }

  const ext = path.extname(fileName).toLowerCase();

  // 1. Strict forbidden extensions
  if (FORBIDDEN_EXTENSIONS.has(ext)) {
    return {
      success: false,
      errors: [`Executable and script files (${ext}) are strictly prohibited for security.`],
    };
  }

  // 2. Allowed extensions check
  const normalizedAllowed = Array.isArray(allowedExtensions) && allowedExtensions.length > 0
    ? allowedExtensions.map(e => (e.startsWith('.') ? e.toLowerCase() : `.${e.toLowerCase()}`))
    : Array.from(ALLOWED_EXTENSIONS);

  if (!normalizedAllowed.includes(ext) && !ALLOWED_EXTENSIONS.has(ext)) {
    return {
      success: false,
      errors: [`File extension '${ext}' is not allowed. Permitted: ${normalizedAllowed.join(', ')}`],
    };
  }

  // 3. Size check
  const parsedSize = Number(fileSize) || 0;
  if (parsedSize > maxSizeBytes) {
    return {
      success: false,
      errors: [`File size exceeds maximum allowed limit of ${Math.round(maxSizeBytes / (1024 * 1024))} MB.`],
    };
  }

  const defaultProv = getActiveStorageProvider();

  // 1. Remote Termux Storage Node (Production Architecture)
  if (
    (defaultProv === 'REMOTE_TERMUX_STORAGE' || defaultProv === 'termux') &&
    isRemoteTermuxConfigured()
  ) {
    const remoteResult = await uploadToTermuxNode({
      fileName,
      category: 'assignment-submissions',
      fileData,
      mimeType: MIME_TYPE_MAP[ext] || mimeType || 'application/octet-stream',
      prefix: 'asgn',
    });

    if (remoteResult.success) {
      return {
        success: true,
        fileName: path.basename(fileName),
        storageReference: remoteResult.storageReference,
        storageProvider: 'REMOTE_TERMUX_STORAGE',
        storagePath: remoteResult.storagePath,
        fileUrl: `/api/assignment-submissions/download/${remoteResult.storageReference}`,
        fileSize: remoteResult.fileSize || Number(fileSize) || 0,
        mimeType: remoteResult.mimeType || MIME_TYPE_MAP[ext] || mimeType || 'application/octet-stream',
      };
    }

    return {
      success: false,
      code: remoteResult.code || 'STORAGE_UNAVAILABLE',
      message: remoteResult.message || 'Remote Termux storage node is temporarily offline.',
      errors: remoteResult.errors || ['Remote storage node is temporarily unavailable.'],
    };
  }

  const randomBytes = crypto.randomBytes(16).toString('hex');
  const timestamp = Date.now();
  const storageRef = `kist_asgn_${timestamp}_${randomBytes}${ext}`;
  const buffer = parseFileData(fileData, `KIST Assignment Submission: ${fileName}`);

  if (buffer.length > maxSizeBytes) {
    return {
      success: false,
      errors: [`File size exceeds maximum allowed limit of ${Math.round(maxSizeBytes / (1024 * 1024))} MB.`],
    };
  }

  let storageProvider = defaultProv === 'REMOTE_TERMUX_STORAGE' ? 'LOCAL_TERMUX_STORAGE' : defaultProv;
  let storagePath = `assignment-submissions/${storageRef}`;

  // 1. Firebase Storage upload if configured and requested
  if (defaultProv === 'firebase' && isFirebaseConfigured()) {
    try {
      await uploadBufferToFirebase(storagePath, buffer, MIME_TYPE_MAP[ext] || mimeType || 'application/octet-stream', {
        originalFileName: path.basename(fileName),
        category: 'assignment-submissions',
      });
      storageProvider = 'firebase';
    } catch (fbErr) {
      console.warn('[StorageService] Firebase assignment upload failed, falling back to local:', fbErr.message);
      storageProvider = 'LOCAL_TERMUX_STORAGE';
    }
  }

  // 2. Primary local Termux storage write
  try {
    const termuxDir = path.join(LOCAL_STORAGE_ROOT, 'assignment-submissions');
    if (!fs.existsSync(termuxDir)) {
      fs.mkdirSync(termuxDir, { recursive: true });
    }
    fs.writeFileSync(path.join(termuxDir, storageRef), buffer);
  } catch (termuxErr) {
    console.warn('[StorageService] Termux submission write warning:', termuxErr.message);
  }

  // 3. Mirror write to legacy uploads/ for backwards compatibility
  try {
    if (!fs.existsSync(SUBMISSION_STORAGE_DIR)) {
      fs.mkdirSync(SUBMISSION_STORAGE_DIR, { recursive: true });
    }
    const targetPath = path.join(SUBMISSION_STORAGE_DIR, storageRef);
    fs.writeFileSync(targetPath, buffer);
  } catch (localErr) {
    if (storageProvider !== 'firebase') {
      return { success: false, errors: ['Failed to save assignment submission to storage.'] };
    }
  }

  return {
    success: true,
    fileName: path.basename(fileName),
    storageReference: storageRef,
    storageProvider,
    storagePath,
    fileUrl: `/api/assignment-submissions/download/${storageRef}`,
    fileSize: buffer.length,
    mimeType: MIME_TYPE_MAP[ext] || mimeType || 'application/octet-stream',
  };
}

/**
 * Gets absolute path for reading stored assignment submission file safely from local disk.
 */
function getSubmissionStorageFilePath(storageReference) {
  if (!storageReference || typeof storageReference !== 'string') {
    return null;
  }
  const safeName = path.basename(storageReference);
  if (safeName === '.' || safeName === '..' || safeName.includes('/') || safeName.includes('\\')) {
    return null;
  }

  // Check Termux storage directory first
  const termuxPath = path.join(LOCAL_STORAGE_ROOT, 'assignment-submissions', safeName);
  if (fs.existsSync(termuxPath)) {
    return termuxPath;
  }

  // Check legacy uploads directory
  const legacyPath = path.join(SUBMISSION_STORAGE_DIR, safeName);
  if (fs.existsSync(legacyPath)) {
    return legacyPath;
  }
  return null;
}

/**
 * Validates and saves a notice attachment file.
 */
async function saveNoticeAttachmentFile({
  fileName,
  fileSize,
  mimeType,
  fileData,
  maxSizeBytes = MAX_FILE_SIZE_BYTES,
}) {
  if (!fileName || typeof fileName !== 'string') {
    return {
      success: false,
      errors: ['Valid file name is required.'],
    };
  }

  const ext = path.extname(fileName).toLowerCase();

  if (FORBIDDEN_EXTENSIONS.has(ext)) {
    return {
      success: false,
      errors: [`Executable and script files (${ext}) are strictly prohibited for security reasons.`],
    };
  }

  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return {
      success: false,
      errors: [`Unsupported file type (${ext}). Allowed types: PDF, Word, Excel, PowerPoint, Text, Images, Zip.`],
    };
  }

  if (fileSize && fileSize > maxSizeBytes) {
    return {
      success: false,
      errors: [`File size exceeds maximum allowed limit of ${Math.round(maxSizeBytes / (1024 * 1024))} MB.`],
    };
  }

  const defaultProv = getActiveStorageProvider();

  // 1. Remote Termux Storage Node (Production Architecture)
  if (
    (defaultProv === 'REMOTE_TERMUX_STORAGE' || defaultProv === 'termux') &&
    isRemoteTermuxConfigured()
  ) {
    const remoteResult = await uploadToTermuxNode({
      fileName,
      category: 'notices',
      fileData,
      mimeType: MIME_TYPE_MAP[ext] || mimeType || 'application/octet-stream',
      prefix: 'not',
    });

    if (remoteResult.success) {
      return {
        success: true,
        fileName: path.basename(fileName),
        storageReference: remoteResult.storageReference,
        storageProvider: 'REMOTE_TERMUX_STORAGE',
        storagePath: remoteResult.storagePath,
        fileUrl: `/api/notices/download/${remoteResult.storageReference}`,
        fileSize: remoteResult.fileSize || Number(fileSize) || 0,
        mimeType: remoteResult.mimeType || MIME_TYPE_MAP[ext] || mimeType || 'application/octet-stream',
      };
    }

    return {
      success: false,
      code: remoteResult.code || 'STORAGE_UNAVAILABLE',
      message: remoteResult.message || 'Remote Termux storage node is temporarily offline.',
      errors: remoteResult.errors || ['Remote storage node is temporarily unavailable.'],
    };
  }

  const storageRef = generateStorageFileName(fileName, 'kist_not');
  const buffer = parseFileData(fileData, `KIST Notice Attachment: ${fileName}`);

  if (buffer.length > maxSizeBytes) {
    return {
      success: false,
      errors: [`File size exceeds maximum allowed limit of ${Math.round(maxSizeBytes / (1024 * 1024))} MB.`],
    };
  }

  let storageProvider = defaultProv === 'REMOTE_TERMUX_STORAGE' ? 'LOCAL_TERMUX_STORAGE' : defaultProv;
  let storagePath = `notices/${storageRef}`;

  if (defaultProv === 'firebase' && isFirebaseConfigured()) {
    try {
      await uploadBufferToFirebase(storagePath, buffer, MIME_TYPE_MAP[ext] || mimeType || 'application/octet-stream', {
        originalFileName: path.basename(fileName),
        category: 'notices',
      });
      storageProvider = 'firebase';
    } catch (fbErr) {
      console.warn('[StorageService] Firebase notice upload failed, using local storage:', fbErr.message);
      storageProvider = 'LOCAL_TERMUX_STORAGE';
    }
  }

  // 1. Primary local Termux storage write
  try {
    const termuxDir = path.join(LOCAL_STORAGE_ROOT, 'notices');
    if (!fs.existsSync(termuxDir)) {
      fs.mkdirSync(termuxDir, { recursive: true });
    }
    fs.writeFileSync(path.join(termuxDir, storageRef), buffer);
  } catch (termuxErr) {
    console.warn('[StorageService] Termux notice write warning:', termuxErr.message);
  }

  // 2. Mirror write to legacy uploads/ for backwards compatibility
  try {
    if (!fs.existsSync(NOTICE_STORAGE_DIR)) {
      fs.mkdirSync(NOTICE_STORAGE_DIR, { recursive: true });
    }
    const targetPath = path.join(NOTICE_STORAGE_DIR, storageRef);
    fs.writeFileSync(targetPath, buffer);
  } catch (localErr) {
    if (storageProvider !== 'firebase') {
      return { success: false, errors: ['Failed to persist notice attachment.'] };
    }
  }

  return {
    success: true,
    fileName: path.basename(fileName),
    storageReference: storageRef,
    storageProvider,
    storagePath,
    fileUrl: `/api/notices/download/${storageRef}`,
    fileSize: buffer.length,
    mimeType: MIME_TYPE_MAP[ext] || mimeType || 'application/octet-stream',
  };
}

/**
 * Gets absolute path for reading stored notice attachment file safely from local disk.
 */
function getNoticeStorageFilePath(storageReference) {
  if (!storageReference || typeof storageReference !== 'string') {
    return null;
  }
  const safeName = path.basename(storageReference);
  if (safeName === '.' || safeName === '..' || safeName.includes('/') || safeName.includes('\\')) {
    return null;
  }

  const termuxPath = path.join(LOCAL_STORAGE_ROOT, 'notices', safeName);
  if (fs.existsSync(termuxPath)) {
    return termuxPath;
  }

  const legacyPath = path.join(NOTICE_STORAGE_DIR, safeName);
  if (fs.existsSync(legacyPath)) {
    return legacyPath;
  }
  return null;
}

/**
 * Gets absolute path for reading stored study material safely from local disk without directory traversal.
 */
function getStorageFilePath(storageReference) {
  if (!storageReference || typeof storageReference !== 'string') {
    return null;
  }
  const safeName = path.basename(storageReference);
  if (safeName === '.' || safeName === '..' || safeName.includes('/') || safeName.includes('\\')) {
    return null;
  }

  const termuxPath = path.join(LOCAL_STORAGE_ROOT, 'study-materials', safeName);
  if (fs.existsSync(termuxPath)) {
    return termuxPath;
  }

  const legacyPath = path.join(STORAGE_DIR, safeName);
  if (fs.existsSync(legacyPath)) {
    return legacyPath;
  }
  return null;
}

/**
 * Generic safe path resolver for any category.
 */
function getCategoryStorageFilePath(category, storageReference) {
  if (!storageReference || typeof storageReference !== 'string') {
    return null;
  }
  const safeName = path.basename(storageReference);
  if (safeName === '.' || safeName === '..' || safeName.includes('/') || safeName.includes('\\')) {
    return null;
  }
  const safeCategory = path.basename(category).replace(/[^a-zA-Z0-9_-]/g, '') || 'general';

  const termuxPath = path.join(LOCAL_STORAGE_ROOT, safeCategory, safeName);
  if (fs.existsSync(termuxPath)) {
    return termuxPath;
  }

  const legacyPath = path.join(__dirname, '../../uploads', safeCategory, safeName);
  if (fs.existsSync(legacyPath)) {
    return legacyPath;
  }

  return null;
}

/**
 * Retrieves readable stream for any stored file (checks Termux disk, legacy disk, then Firebase).
 */
async function getFileStream(category, storageReference) {
  if (!storageReference) return null;
  const safeName = path.basename(storageReference);
  if (safeName === '.' || safeName === '..' || safeName.includes('/') || safeName.includes('\\')) {
    return null;
  }
  const safeCat = path.basename(category).replace(/[^a-zA-Z0-9_-]/g, '') || 'general';

  // 1. Check Remote Termux Storage Node first if configured
  if (isRemoteTermuxConfigured()) {
    const remoteStream = await streamFromTermuxNode(safeCat, safeName);
    if (remoteStream) {
      return remoteStream;
    }
  }

  // 2. Check Termux Local Storage next
  const termuxPath = path.join(LOCAL_STORAGE_ROOT, safeCat, safeName);
  if (fs.existsSync(termuxPath)) {
    return { stream: fs.createReadStream(termuxPath), source: 'local_termux', path: termuxPath };
  }

  // Check alternative categories in local storage
  for (const cat of STORAGE_CATEGORIES) {
    const altPath = path.join(LOCAL_STORAGE_ROOT, cat, safeName);
    if (fs.existsSync(altPath)) {
      return { stream: fs.createReadStream(altPath), source: 'local_termux', path: altPath };
    }
  }

  // 3. Check legacy local directory
  let localDir;
  if (category === 'study-materials') localDir = STORAGE_DIR;
  else if (category === 'assignment-submissions') localDir = SUBMISSION_STORAGE_DIR;
  else if (category === 'notices') localDir = NOTICE_STORAGE_DIR;
  else localDir = path.join(__dirname, '../../uploads', category);

  const localPath = path.join(localDir, safeName);
  if (fs.existsSync(localPath)) {
    return { stream: fs.createReadStream(localPath), source: 'local_legacy', path: localPath };
  }

  // 4. Check Firebase Storage
  if (isFirebaseConfigured()) {
    const firebasePath = `${category}/${safeName}`;
    const fbStream = getFirebaseStream(firebasePath);
    if (fbStream) {
      return { stream: fbStream, source: 'firebase', path: firebasePath };
    }
  }

  return null;
}

/**
 * Retrieves full buffer for any stored file (checks Termux disk, legacy disk, then Firebase).
 */
async function getFileBuffer(category, storageReference) {
  if (!storageReference) return null;
  const safeName = path.basename(storageReference);
  if (safeName === '.' || safeName === '..' || safeName.includes('/') || safeName.includes('\\')) {
    return null;
  }

  // 1. Check Termux Local Storage
  const termuxPath = path.join(LOCAL_STORAGE_ROOT, category, safeName);
  if (fs.existsSync(termuxPath)) {
    return fs.readFileSync(termuxPath);
  }

  // 2. Check legacy uploads directory
  let localDir;
  if (category === 'study-materials') localDir = STORAGE_DIR;
  else if (category === 'assignment-submissions') localDir = SUBMISSION_STORAGE_DIR;
  else if (category === 'notices') localDir = NOTICE_STORAGE_DIR;
  else localDir = path.join(__dirname, '../../uploads', category);

  const localPath = path.join(localDir, safeName);
  if (fs.existsSync(localPath)) {
    return fs.readFileSync(localPath);
  }

  // 3. Check Firebase
  if (isFirebaseConfigured()) {
    try {
      const firebasePath = `${category}/${safeName}`;
      return await downloadBufferFromFirebase(firebasePath);
    } catch (e) {
      return null;
    }
  }

  return null;
}

/**
 * Saves a branding asset to Termux Storage (and mirrors to assets and Firebase).
 */
async function saveBrandingAsset({ filename, buffer, mimeType }) {
  const safeFilename = path.basename(filename);
  const destinationPath = `branding/${safeFilename}`;

  const defaultProv = getActiveStorageProvider();
  let storageProvider = defaultProv;
  let storagePath = destinationPath;

  // 1. Primary write to Termux storage root
  try {
    const brandingDir = path.join(LOCAL_STORAGE_ROOT, 'branding');
    if (!fs.existsSync(brandingDir)) {
      fs.mkdirSync(brandingDir, { recursive: true });
    }
    fs.writeFileSync(path.join(brandingDir, safeFilename), buffer);
  } catch (err) {
    console.warn('[StorageService] Termux branding write warning:', err.message);
  }

  // 2. Mirror to assets/images/branding/
  try {
    const assetsDir = path.join(__dirname, '../../assets/images/branding');
    if (!fs.existsSync(assetsDir)) {
      fs.mkdirSync(assetsDir, { recursive: true });
    }
    fs.writeFileSync(path.join(assetsDir, safeFilename), buffer);
  } catch (e) {}

  // 3. Optional Firebase Storage upload
  if (defaultProv === 'firebase' && isFirebaseConfigured()) {
    try {
      await uploadBufferToFirebase(destinationPath, buffer, mimeType, {
        assetType: 'institutional-branding',
        filename: safeFilename,
      });
      storageProvider = 'firebase';
    } catch (err) {
      console.warn('[StorageService] Firebase branding upload failed:', err.message);
    }
  }

  return {
    storageProvider,
    storagePath,
    filename: safeFilename,
    sizeBytes: buffer.length,
    mimeType,
  };
}

/**
 * Generic centralized file saver for all portal modules.
 */
async function saveFile({
  category = 'general',
  fileName,
  fileSize,
  mimeType,
  fileData,
  prefix = 'file',
  allowedExtensions,
  maxSizeBytes = MAX_FILE_SIZE_BYTES,
  metadata = {},
}) {
  const validation = validateFile({ fileName, fileSize, mimeType });
  if (!validation.isValid) {
    return { success: false, errors: validation.errors };
  }

  const safeCategory = path.basename(category).replace(/[^a-zA-Z0-9_-]/g, '') || 'general';
  const defaultProv = getActiveStorageProvider();

  // 1. Remote Termux Storage Node (Production Architecture)
  if (
    (defaultProv === 'REMOTE_TERMUX_STORAGE' || defaultProv === 'termux') &&
    isRemoteTermuxConfigured()
  ) {
    const remoteResult = await uploadToTermuxNode({
      fileName,
      category: safeCategory,
      fileData,
      mimeType: validation.detectedMime,
      prefix,
    });

    if (remoteResult.success) {
      return {
        success: true,
        fileName: path.basename(fileName),
        storageReference: remoteResult.storageReference,
        storageProvider: 'REMOTE_TERMUX_STORAGE',
        storagePath: remoteResult.storagePath,
        fileUrl: `/api/storage/files/${safeCategory}/${remoteResult.storageReference}`,
        fileSize: remoteResult.fileSize || Number(fileSize) || 0,
        mimeType: remoteResult.mimeType || validation.detectedMime,
        metadata,
      };
    }

    return {
      success: false,
      code: remoteResult.code || 'STORAGE_UNAVAILABLE',
      message: remoteResult.message || 'Remote Termux storage node is temporarily offline.',
      errors: remoteResult.errors || ['Remote storage node is temporarily unavailable.'],
    };
  }

  const categoryDir = path.join(LOCAL_STORAGE_ROOT, safeCategory);
  if (!fs.existsSync(categoryDir)) {
    fs.mkdirSync(categoryDir, { recursive: true });
  }

  const storageRef = generateStorageFileName(fileName, `kist_${prefix}`);
  const buffer = parseFileData(fileData, `KIST ${safeCategory}: ${fileName}`);

  if (buffer.length > maxSizeBytes) {
    return {
      success: false,
      errors: [`File size exceeds maximum allowed limit of ${Math.round(maxSizeBytes / (1024 * 1024))} MB.`],
    };
  }

  const targetPath = path.join(categoryDir, storageRef);
  fs.writeFileSync(targetPath, buffer);

  const finalProvider = ['LOCAL_TERMUX_STORAGE', 'local'].includes(defaultProv) ? defaultProv : 'LOCAL_TERMUX_STORAGE';
  return {
    success: true,
    fileName: path.basename(fileName),
    storageReference: storageRef,
    storageProvider: finalProvider,
    storagePath: `${safeCategory}/${storageRef}`,
    fileUrl: `/api/storage/files/${safeCategory}/${storageRef}`,
    fileSize: buffer.length,
    mimeType: validation.detectedMime,
    metadata,
  };
}

// Module-specific storage helpers
async function saveProfileImage(opts) {
  return saveFile({ ...opts, category: 'profiles', prefix: 'prof' });
}

async function saveAdmissionDocument(opts) {
  return saveFile({ ...opts, category: 'admission', prefix: 'adm' });
}

async function saveProjectDocument(opts) {
  return saveFile({ ...opts, category: 'projects', prefix: 'proj' });
}

async function saveInternshipDocument(opts) {
  return saveFile({ ...opts, category: 'projects', prefix: 'intern' });
}

async function saveLibraryFile(opts) {
  return saveFile({ ...opts, category: 'library', prefix: 'lib' });
}

async function savePlacementDocument(opts) {
  return saveFile({ ...opts, category: 'placement', prefix: 'place' });
}

async function saveScholarshipDocument(opts) {
  return saveFile({ ...opts, category: 'scholarships', prefix: 'schol' });
}

async function saveEventAttachment(opts) {
  return saveFile({ ...opts, category: 'events', prefix: 'evnt' });
}

async function saveChatAttachment(opts) {
  return saveFile({ ...opts, category: 'chat', prefix: 'chat' });
}

async function saveDiscussionAttachment(opts) {
  return saveFile({ ...opts, category: 'chat', prefix: 'disc' });
}

/**
 * Returns comprehensive storage system status, category stats, and free disk space.
 */
function getStorageStatus() {
  const provider = getActiveStorageProvider();
  const remoteConfigured = isRemoteTermuxConfigured();
  const isTermux = Boolean(
    process.env.TERMUX_VERSION ||
    (process.env.PREFIX && process.env.PREFIX.includes('com.termux')) ||
    (process.env.PATH && process.env.PATH.includes('com.termux'))
  );

  let totalFiles = 0;
  let totalBytes = 0;
  const categoriesStatus = [];

  STORAGE_CATEGORIES.forEach((cat) => {
    const dir = path.join(LOCAL_STORAGE_ROOT, cat);
    let count = 0;
    let size = 0;
    if (fs.existsSync(dir)) {
      try {
        const files = fs.readdirSync(dir);
        count = files.length;
        files.forEach((f) => {
          try {
            const st = fs.statSync(path.join(dir, f));
            if (st.isFile()) size += st.size;
          } catch (e) {}
        });
      } catch (e) {}
    }
    totalFiles += count;
    totalBytes += size;
    categoriesStatus.push({
      category: cat,
      fileCount: count,
      sizeBytes: size,
    });
  });

  let diskSpace = null;
  if (typeof fs.statfsSync === 'function') {
    try {
      const stats = fs.statfsSync(LOCAL_STORAGE_ROOT);
      diskSpace = {
        freeBytes: stats.bfree * stats.bsize,
        availableBytes: stats.bavail * stats.bsize,
        totalBytes: stats.blocks * stats.bsize,
        freeMB: Math.round((stats.bavail * stats.bsize) / (1024 * 1024)),
        totalMB: Math.round((stats.blocks * stats.bsize) / (1024 * 1024)),
      };
    } catch (e) {}
  }

  const rawBaseUrl = getTermuxStorageBaseUrl();
  let safeBaseUrl = null;
  if (rawBaseUrl) {
    try {
      const parsed = new URL(rawBaseUrl);
      safeBaseUrl = `${parsed.protocol}//${parsed.host}`;
    } catch (e) {
      safeBaseUrl = rawBaseUrl.split('@').pop();
    }
  }

  return {
    configured: true,
    provider: provider,
    storageProvider: provider,
    storageRoot: LOCAL_STORAGE_ROOT,
    mode: remoteConfigured ? 'REMOTE_TERMUX_STORAGE_NODE' : (isTermux ? 'TERMUX_LOCAL_STORAGE' : (process.env.RENDER ? 'RENDER_COMPATIBILITY' : 'LOCAL_STORAGE')),
    isTermux,
    remoteConfigured,
    remoteBaseUrl: safeBaseUrl,
    categories: categoriesStatus,
    totalFiles,
    totalSizeBytes: totalBytes,
    diskSpace,
    status: 'OPERATIONAL',
    renderCompatible: true,
    firebaseStatus: getFirebaseStatus(),
    architecture: {
      render: 'MAIN_APPLICATION_SERVER',
      database: 'MONGODB_ATLAS',
      storageNode: remoteConfigured ? 'REMOTE_TERMUX_STORAGE' : 'LOCAL_STORAGE',
    },
  };
}

module.exports = {
  MAX_FILE_SIZE_BYTES,
  FORBIDDEN_EXTENSIONS,
  ALLOWED_EXTENSIONS,
  STORAGE_CATEGORIES,
  LOCAL_STORAGE_ROOT,
  validateFile,
  generateStorageFileName,
  saveStudyMaterialFile,
  getStorageFilePath,
  saveAssignmentSubmissionFile,
  getSubmissionStorageFilePath,
  saveNoticeAttachmentFile,
  getNoticeStorageFilePath,
  getCategoryStorageFilePath,
  getFileStream,
  getFileBuffer,
  saveBrandingAsset,
  saveFile,
  saveProfileImage,
  saveAdmissionDocument,
  saveProjectDocument,
  saveInternshipDocument,
  saveLibraryFile,
  savePlacementDocument,
  saveScholarshipDocument,
  saveEventAttachment,
  saveChatAttachment,
  saveDiscussionAttachment,
  uploadBufferToFirebase,
  downloadBufferFromFirebase,
  isFirebaseConfigured,
  getFirebaseStatus,
  getStorageStatus,
  getActiveStorageProvider,
  isRemoteTermuxConfigured,
  getTermuxStorageBaseUrl,
  getTermuxStorageToken,
  getTermuxTimeoutMs,
  uploadToTermuxNode,
  streamFromTermuxNode,
  deleteFromTermuxNode,
  checkTermuxHealth,
  STORAGE_DIR,
  SUBMISSION_STORAGE_DIR,
  NOTICE_STORAGE_DIR,
};
