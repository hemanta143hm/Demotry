/**
 * Konark Institute of Science and Technology (KIST)
 * Server-Side Firebase Admin SDK Service
 *
 * Provides centralized, secure server-side Firebase Cloud Storage integration.
 * NEVER exposes service account credentials to client browsers or Android app.
 * Gracefully degrades to local storage mode if environment credentials are not yet configured.
 */

let admin = null;
try {
  admin = require('firebase-admin');
} catch (e) {
  // firebase-admin not installed; running in zero-dependency local / Termux self-hosted mode
  admin = null;
}

let firebaseApp = null;
let storageBucket = null;
let initialized = false;
let initError = null;

/**
 * Validates and retrieves Firebase credentials from environment variables.
 */
function getEnvironmentCredentials() {
  if (!admin) return null;
  const serviceAccountKeyJson = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  let privateKey = process.env.FIREBASE_PRIVATE_KEY;
  const bucketName = process.env.FIREBASE_STORAGE_BUCKET;

  // 1. Direct JSON service account key (raw or base64)
  if (serviceAccountKeyJson && serviceAccountKeyJson.trim()) {
    try {
      const raw = serviceAccountKeyJson.trim();
      let parsed;
      if (raw.startsWith('{')) {
        parsed = JSON.parse(raw);
      } else {
        const decoded = Buffer.from(raw, 'base64').toString('utf8');
        parsed = JSON.parse(decoded);
      }
      return {
        credential: admin.credential.cert(parsed),
        projectId: parsed.project_id || projectId,
        bucketName: bucketName || `${parsed.project_id}.appspot.com`,
        clientEmail: parsed.client_email,
        source: 'FIREBASE_SERVICE_ACCOUNT_KEY',
      };
    } catch (err) {
      console.warn('[FirebaseAdmin] Error parsing FIREBASE_SERVICE_ACCOUNT_KEY:', err.message);
    }
  }

  // 2. Discrete environment variables
  if (projectId && clientEmail && privateKey) {
    let formattedKey = privateKey.trim();
    // Support both raw multiline keys and escaped \n strings from Render / Heroku envs
    if (formattedKey.includes('\\n')) {
      formattedKey = formattedKey.replace(/\\n/g, '\n');
    }

    try {
      return {
        credential: admin.credential.cert({
          projectId: projectId.trim(),
          clientEmail: clientEmail.trim(),
          privateKey: formattedKey,
        }),
        projectId: projectId.trim(),
        bucketName: bucketName ? bucketName.trim().replace(/^gs:\/\//, '') : `${projectId.trim()}.appspot.com`,
        clientEmail: clientEmail.trim(),
        source: 'INDIVIDUAL_ENV_VARS',
      };
    } catch (err) {
      console.warn('[FirebaseAdmin] Error assembling credentials from individual env vars:', err.message);
    }
  }

  return null;
}

/**
 * Initializes the Firebase Admin App instance lazily.
 */
function initializeFirebase() {
  if (initialized) {
    return { app: firebaseApp, bucket: storageBucket, error: initError };
  }

  const creds = getEnvironmentCredentials();

  if (!creds) {
    initialized = true;
    initError = 'Firebase credentials not found in environment. Storage operating in local fallback mode.';
    return { app: null, bucket: null, error: initError };
  }

  try {
    const appName = 'kist-portal-storage';
    // Reuse existing app if already initialized in current Node process
    const existingApp = admin.apps.find((a) => a && a.name === appName);
    if (existingApp) {
      firebaseApp = existingApp;
    } else {
      firebaseApp = admin.initializeApp(
        {
          credential: creds.credential,
          storageBucket: creds.bucketName,
          projectId: creds.projectId,
        },
        appName
      );
    }

    storageBucket = admin.storage(firebaseApp).bucket(creds.bucketName);
    initialized = true;
    initError = null;
    console.log(`[FirebaseAdmin] Connected to Firebase Storage (Bucket: ${creds.bucketName}, Project: ${creds.projectId})`);
  } catch (err) {
    initialized = true;
    initError = err.message;
    console.warn('[FirebaseAdmin] Failed to initialize Firebase Storage bucket:', err.message);
  }

  return { app: firebaseApp, bucket: storageBucket, error: initError };
}

/**
 * Checks if Firebase Storage is active and operational.
 */
function isFirebaseConfigured() {
  const { bucket } = initializeFirebase();
  return Boolean(bucket);
}

/**
 * Retrieves the Firebase Cloud Storage bucket instance.
 */
function getStorageBucket() {
  const { bucket } = initializeFirebase();
  return bucket;
}

/**
 * Retrieves masked status report for administrative diagnostics.
 */
function getFirebaseStatus() {
  initializeFirebase();
  const configured = isFirebaseConfigured();
  const projectId = process.env.FIREBASE_PROJECT_ID || null;
  const bucketName = process.env.FIREBASE_STORAGE_BUCKET || null;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL || null;

  const missing = [];
  if (!process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
    if (!projectId) missing.push('FIREBASE_PROJECT_ID');
    if (!clientEmail) missing.push('FIREBASE_CLIENT_EMAIL');
    if (!process.env.FIREBASE_PRIVATE_KEY) missing.push('FIREBASE_PRIVATE_KEY');
    if (!bucketName) missing.push('FIREBASE_STORAGE_BUCKET');
  }

  return {
    provider: 'firebase',
    configured,
    mode: configured ? 'FIREBASE_STORAGE_ACTIVE' : 'LOCAL_FALLBACK_MODE',
    projectId: projectId ? `${projectId.slice(0, 4)}***` : null,
    bucketName: bucketName || null,
    clientEmail: clientEmail ? `${clientEmail.split('@')[0].slice(0, 3)}***@${clientEmail.split('@')[1] || 'domain'}` : null,
    missingVariables: missing,
    error: initError,
    timestamp: new Date().toISOString(),
  };
}

module.exports = {
  initializeFirebase,
  isFirebaseConfigured,
  getStorageBucket,
  getFirebaseStatus,
};
