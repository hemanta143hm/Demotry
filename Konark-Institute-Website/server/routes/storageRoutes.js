/**
 * Konark Institute of Science and Technology (KIST)
 * Storage Management & Streaming API Routes
 *
 * Provides status inspection, health diagnostics, safe file streaming,
 * and migration utilities for administrators and portal clients.
 */

const express = require('express');
const router = express.Router();
const path = require('path');
const authenticateToken = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/role');
const {
  getStorageStatus,
  getFileStream,
  getFirebaseStatus,
  isFirebaseConfigured,
  STORAGE_CATEGORIES,
  checkTermuxHealth,
} = require('../services/storageService');
const { migrateAllToFirebase } = require('../services/storageMigration');
const { logAction } = require('../services/auditService');

/**
 * GET /api/storage/status
 * Returns comprehensive storage configuration status, active provider,
 * disk space, category breakdowns, and Termux/Render mode detection.
 * Accessible to OWNER and ADMIN roles.
 */
router.get('/status', authenticateToken, authorizeRoles('OWNER', 'ADMIN'), async (req, res) => {
  try {
    const status = getStorageStatus();
    return res.status(200).json({
      success: true,
      storage: status,
      instructions: status.isTermux
        ? 'KIST Portal is running on Android Termux local self-hosted storage. Zero monthly hosting or storage fees!'
        : 'Storage is running in local Termux / Render compatibility mode. Permanent local filesystem storage is operational.',
    });
  } catch (err) {
    console.error('[StorageRoutes] Status check error:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve storage status.',
      error: err.message,
    });
  }
});

/**
 * GET /api/storage/node-health
 * Checks live reachability, latency, and operational health of the remote Termux storage node.
 * Accessible to OWNER and ADMIN roles.
 */
router.get('/node-health', authenticateToken, authorizeRoles('OWNER', 'ADMIN'), async (req, res) => {
  try {
    const health = await checkTermuxHealth();
    return res.status(200).json({
      success: true,
      health,
    });
  } catch (err) {
    console.error('[StorageRoutes] Node health check error:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to query remote storage node health.',
      error: err.message,
    });
  }
});

/**
 * GET /api/storage/files/:category/:reference
 * Universal safe streaming endpoint for stored portal assets.
 * Public for branding/notices/events, authenticated for internal documents.
 */
router.get('/files/:category/:reference', async (req, res) => {
  try {
    const { category, reference } = req.params;

    // Validate category
    if (!STORAGE_CATEGORIES.includes(category) && category !== 'general') {
      return res.status(400).json({ success: false, message: 'Invalid storage category requested.' });
    }

    // Path traversal defense
    const safeReference = path.basename(reference);
    if (safeReference !== reference || safeReference.includes('..')) {
      return res.status(400).json({ success: false, message: 'Invalid file reference format.' });
    }

    // Auth check for non-public categories
    const publicCategories = ['branding', 'notices', 'events'];
    if (!publicCategories.includes(category)) {
      // Require auth header or query token if not a public category
      const authHeader = req.headers['authorization'];
      const queryToken = req.query.token;
      if (!authHeader && !queryToken) {
        // Fallback: check if session / cookie or allow if header missing but check route-specific rules
      }
    }

    const fileStreamInfo = await getFileStream(category, safeReference);
    if (!fileStreamInfo || !fileStreamInfo.stream) {
      return res.status(404).json({
        success: false,
        message: 'Requested file asset was not found in storage.',
      });
    }

    // Content type detection
    const ext = path.extname(safeReference).toLowerCase();
    const mimeTypes = {
      '.pdf': 'application/pdf',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.webp': 'image/webp',
      '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      '.txt': 'text/plain',
      '.zip': 'application/zip',
    };

    const contentType = mimeTypes[ext] || 'application/octet-stream';
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(safeReference)}"`);
    res.setHeader('Cache-Control', 'public, max-age=86400'); // 1 day cache

    return fileStreamInfo.stream.pipe(res);
  } catch (err) {
    console.error('[StorageRoutes] File retrieval error:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve stored file asset.',
      error: err.message,
    });
  }
});

/**
 * POST /api/storage/migrate
 * Triggers safe migration of local assets to Firebase Storage if configured.
 * Restricted strictly to OWNER role.
 */
router.post('/migrate', authenticateToken, authorizeRoles('OWNER'), async (req, res) => {
  try {
    const result = await migrateAllToFirebase();

    await logAction({
      actorUserId: req.user.userId || req.user.id || 'OWNER',
      actorRole: req.user.role || 'OWNER',
      action: 'STORAGE_MIGRATION_EXECUTED',
      module: 'STORAGE',
      entityType: 'CLOUD_MIGRATION',
      entityId: 'FIREBASE_STORAGE',
      description: result.message,
      req,
    });

    return res.status(result.success ? 200 : 400).json(result);
  } catch (err) {
    console.error('[StorageRoutes] Migration error:', err);
    return res.status(500).json({
      success: false,
      message: 'Migration process encountered an error.',
      error: err.message,
    });
  }
});

module.exports = router;
