const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const brandConfig = require('../../config/brand');
const authenticateToken = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/role');
const { logAction } = require('../services/auditService');
const BrandSetting = require('../models/BrandSetting');
const { saveBrandingAsset, isFirebaseConfigured, getStorageBucket } = require('../services/storageService');

const BRANDING_DIR = path.resolve(__dirname, '../../assets/images/branding');
const ANDROID_BRANDING_DIR = path.resolve(__dirname, '../../../app/src/main/assets/assets/images/branding');
const PERSISTENCE_FILE = path.resolve(__dirname, '../../config/brand-persistence.json');

// Allowed target asset types mapping to deterministic safe file names and MIME types
const TARGET_MAP = {
  logo: {
    filename: 'kist-logo.png',
    expectedMime: ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/svg+xml'],
    maxSizeBytes: 5 * 1024 * 1024,
    defaultFile: 'kist-logo.png',
  },
  campus: {
    filename: 'kist-campus.jpg',
    expectedMime: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'],
    maxSizeBytes: 10 * 1024 * 1024,
    defaultFile: 'kist-campus.jpg',
  },
};

/**
 * Check if buffer contains executable code or dangerous scripting
 */
function containsExecutableOrScript(buffer) {
  if (!buffer || buffer.length < 2) return true;

  // DOS/PE executable (MZ)
  if (buffer[0] === 0x4d && buffer[1] === 0x5a) return true;

  // Linux ELF executable (0x7F 'E' 'L' 'F')
  if (buffer.length >= 4 && buffer[0] === 0x7f && buffer[1] === 0x45 && buffer[2] === 0x4c && buffer[3] === 0x46) {
    return true;
  }

  // Shell script shebang (#! / bin / sh)
  if (buffer[0] === 0x23 && buffer[1] === 0x21) return true;

  // Java class file (CA FE BA BE)
  if (buffer.length >= 4 && buffer[0] === 0xca && buffer[1] === 0xfe && buffer[2] === 0xba && buffer[3] === 0xbe) {
    return true;
  }

  // Inspect first 2KB for raw dangerous markup
  const snippet = buffer.toString('utf8', 0, Math.min(buffer.length, 2048)).toLowerCase();
  if (snippet.includes('<?php') || snippet.includes('<%') || snippet.includes('eval(')) {
    return true;
  }

  return false;
}

/**
 * Validate binary magic bytes or safe SVG vector markup
 */
function isValidImageMagic(buffer, mime) {
  if (!buffer || buffer.length < 4) return false;

  // Reject executables immediately
  if (containsExecutableOrScript(buffer)) {
    return false;
  }

  // PNG: 89 50 4E 47
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return true;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return true;
  }

  // WEBP: RIFF .... WEBP
  if (
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return true;
  }

  // SVG: Safe vector markup validation without scripts
  if (mime === 'image/svg+xml') {
    const text = buffer.toString('utf8', 0, Math.min(buffer.length, 4096)).toLowerCase();
    if (text.includes('<svg') || text.includes('<?xml')) {
      const fullText = buffer.toString('utf8').toLowerCase();
      if (!fullText.includes('<script') && !fullText.includes('javascript:') && !fullText.includes('<iframe') && !fullText.includes('<object')) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Parse image dimensions safely from binary headers
 */
function extractImageDimensions(buffer, mime) {
  try {
    if (!buffer || buffer.length < 8) return null;

    // PNG: Width at byte 16, Height at byte 20 (32-bit Big Endian)
    if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer.length >= 24) {
      const width = buffer.readUInt32BE(16);
      const height = buffer.readUInt32BE(20);
      return { width, height };
    }

    // JPEG: Scan for SOF markers (0xFF, 0xC0 or 0xFF, 0xC2)
    if (buffer[0] === 0xff && buffer[1] === 0xd8) {
      let offset = 2;
      while (offset < buffer.length - 8) {
        if (buffer[offset] !== 0xff) {
          offset++;
          continue;
        }
        const marker = buffer[offset + 1];
        if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
          const height = buffer.readUInt16BE(offset + 5);
          const width = buffer.readUInt16BE(offset + 7);
          return { width, height };
        }
        const length = buffer.readUInt16BE(offset + 2);
        offset += 2 + length;
      }
    }

    // WEBP: Check VP8 / VP8L / VP8X chunks
    if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') {
      const chunk = buffer.toString('ascii', 12, 16);
      if (chunk === 'VP8 ' && buffer.length >= 30) {
        const width = buffer.readUInt16LE(26) & 0x3fff;
        const height = buffer.readUInt16LE(28) & 0x3fff;
        return { width, height };
      }
      if (chunk === 'VP8L' && buffer.length >= 25) {
        const b0 = buffer[21], b1 = buffer[22], b2 = buffer[23], b3 = buffer[24];
        const width = 1 + (((b1 & 0x3f) << 8) | b0);
        const height = 1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6));
        return { width, height };
      }
      if (chunk === 'VP8X' && buffer.length >= 30) {
        const width = 1 + buffer.readUIntLE(24, 3);
        const height = 1 + buffer.readUIntLE(27, 3);
        return { width, height };
      }
    }

    // SVG: Check viewBox or width/height attributes
    if (mime === 'image/svg+xml') {
      const text = buffer.toString('utf8', 0, Math.min(buffer.length, 3000));
      const vbMatch = text.match(/viewbox=["']\s*[\d.]+\s+[\d.]+\s+([\d.]+)\s+([\d.]+)\s*["']/i);
      if (vbMatch) {
        return { width: parseFloat(vbMatch[1]), height: parseFloat(vbMatch[2]) };
      }
      const wMatch = text.match(/width=["']([\d.]+)p?x?["']/i);
      const hMatch = text.match(/height=["']([\d.]+)p?x?["']/i);
      if (wMatch && hMatch) {
        return { width: parseFloat(wMatch[1]), height: parseFloat(hMatch[2]) };
      }
    }
  } catch (e) {
    // Dimension extraction failure should not crash
  }
  return null;
}

/**
 * Read persistent branding configuration from local JSON backup
 */
function readPersistentState() {
  try {
    if (fs.existsSync(PERSISTENCE_FILE)) {
      const raw = fs.readFileSync(PERSISTENCE_FILE, 'utf8');
      return JSON.parse(raw);
    }
  } catch (err) {
    console.warn('[BrandRoutes] Read persistence error:', err.message);
  }
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    logo: null,
    campus: null,
  };
}

/**
 * Write persistent branding configuration to local JSON backup
 */
function writePersistentState(state) {
  try {
    const dir = path.dirname(PERSISTENCE_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(PERSISTENCE_FILE, JSON.stringify(state, null, 2), 'utf8');
  } catch (err) {
    console.warn('[BrandRoutes] Write persistence error:', err.message);
  }
}

/**
 * Synchronize database and disk state
 */
async function getActiveBranding() {
  const localState = readPersistentState();
  const isDbConnected = Boolean(mongoose.connection && mongoose.connection.readyState === 1);

  if (isDbConnected) {
    try {
      let doc = await BrandSetting.findOne({ settingKey: 'kist_branding' }).lean();
      if (doc) {
        return {
          version: doc.version || localState.version || 1,
          updatedAt: doc.updatedAt ? doc.updatedAt.toISOString() : localState.updatedAt,
          logo: doc.logo && doc.logo.sizeBytes > 0 ? doc.logo : localState.logo,
          campus: doc.campus && doc.campus.sizeBytes > 0 ? doc.campus : localState.campus,
        };
      }
    } catch (e) {
      console.warn('[BrandRoutes] DB fetch fallback to local:', e.message);
    }
  }

  return localState;
}

/**
 * GET /api/brand
 * Returns active branding configuration, paths, version, and cache-busted URLs.
 * Public read access for Portal UI and Android WebView.
 */
router.get('/', async (req, res) => {
  try {
    const active = await getActiveBranding();
    const version = active.version || 1;

    const assetsStatus = {};
    for (const [key, meta] of Object.entries(TARGET_MAP)) {
      const filePath = path.join(BRANDING_DIR, meta.filename);
      assetsStatus[key] = {
        filename: meta.filename,
        exists: fs.existsSync(filePath),
        sizeBytes: fs.existsSync(filePath) ? fs.statSync(filePath).size : 0,
        isCustom: Boolean(active[key] && active[key].sizeBytes > 0),
      };
    }

    return res.status(200).json({
      success: true,
      institution: brandConfig.institution,
      version,
      updatedAt: active.updatedAt || new Date().toISOString(),
      logoUrl: `/api/brand/logo?v=${version}`,
      campusUrl: `/api/brand/campus?v=${version}`,
      paths: {
        KIST_LOGO: `assets/images/branding/kist-logo.png?v=${version}`,
        KIST_LOGO_SVG: `assets/logos/kist_logo.svg?v=${version}`,
        KIST_CAMPUS_BACKGROUND: `assets/images/branding/kist-campus.jpg?v=${version}`,
        KIST_CAMPUS_HERO: `assets/images/branding/kist-campus-hero.jpg?v=${version}`,
        KIST_FAVICON: `assets/images/branding/kist-favicon.png?v=${version}`,
      },
      fallbacks: brandConfig.fallbacks,
      supportedFormats: brandConfig.supportedFormats,
      assets: assetsStatus,
      isCustom: {
        logo: Boolean(active.logo && active.logo.sizeBytes > 0),
        campus: Boolean(active.campus && active.campus.sizeBytes > 0),
      },
    });
  } catch (err) {
    console.error('[BrandRoutes] Error fetching brand config:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve brand configuration.',
    });
  }
});

/**
 * GET /api/brand/logo
 * Serves the active college logo with cache-control and proper MIME.
 * Checks MongoDB and Firebase Storage first to survive Render ephemeral disk restarts.
 */
router.get('/logo', async (req, res) => {
  try {
    res.setHeader('Cache-Control', 'public, max-age=86400');

    // 1. Check MongoDB BrandSetting first for permanent cloud/database persistence
    let dbBrand = null;
    if (mongoose.connection && mongoose.connection.readyState === 1) {
      try {
        dbBrand = await BrandSetting.findOne({ settingKey: 'kist_branding' }).lean();
      } catch (dbErr) {}
    }

    // 2. If logo stored in Firebase Storage, stream it directly
    if (dbBrand && dbBrand.logo && dbBrand.logo.storageProvider === 'firebase' && isFirebaseConfigured()) {
      const bucket = getStorageBucket();
      if (bucket) {
        const file = bucket.file(dbBrand.logo.storagePath || 'branding/kist-logo.png');
        const [exists] = await file.exists();
        if (exists) {
          res.setHeader('Content-Type', dbBrand.logo.mime || 'image/png');
          return file.createReadStream().pipe(res);
        }
      }
    }

    // 3. If logo has base64 in MongoDB, decode and serve directly (resilient database backup)
    if (dbBrand && dbBrand.logo && dbBrand.logo.base64) {
      const raw = dbBrand.logo.base64.includes(';base64,')
        ? dbBrand.logo.base64.split(';base64,')[1]
        : dbBrand.logo.base64;
      const buf = Buffer.from(raw, 'base64');
      res.setHeader('Content-Type', dbBrand.logo.mime || 'image/png');
      res.setHeader('Content-Length', buf.length);
      return res.end(buf);
    }

    // 4. Local disk assets check
    const filePath = path.join(BRANDING_DIR, 'kist-logo.png');
    const svgPath = path.join(BRANDING_DIR, 'kist-logo.svg');

    if (fs.existsSync(filePath)) {
      return res.sendFile(filePath);
    } else if (fs.existsSync(svgPath)) {
      res.setHeader('Content-Type', 'image/svg+xml');
      return res.sendFile(svgPath);
    } else {
      const fallback = path.resolve(__dirname, '../../assets/logos/kist_logo.svg');
      if (fs.existsSync(fallback)) {
        res.setHeader('Content-Type', 'image/svg+xml');
        return res.sendFile(fallback);
      }
      return res.status(404).send('Logo not found');
    }
  } catch (e) {
    return res.status(500).send('Error serving logo');
  }
});

/**
 * GET /api/brand/campus
 * Serves the active campus background image with cache-control and proper MIME.
 * Checks MongoDB and Firebase Storage first to survive Render ephemeral disk restarts.
 */
router.get('/campus', async (req, res) => {
  try {
    res.setHeader('Cache-Control', 'public, max-age=86400');

    // 1. Check MongoDB BrandSetting first
    let dbBrand = null;
    if (mongoose.connection && mongoose.connection.readyState === 1) {
      try {
        dbBrand = await BrandSetting.findOne({ settingKey: 'kist_branding' }).lean();
      } catch (dbErr) {}
    }

    // 2. If campus stored in Firebase Storage, stream it directly
    if (dbBrand && dbBrand.campus && dbBrand.campus.storageProvider === 'firebase' && isFirebaseConfigured()) {
      const bucket = getStorageBucket();
      if (bucket) {
        const file = bucket.file(dbBrand.campus.storagePath || 'branding/kist-campus.jpg');
        const [exists] = await file.exists();
        if (exists) {
          res.setHeader('Content-Type', dbBrand.campus.mime || 'image/jpeg');
          return file.createReadStream().pipe(res);
        }
      }
    }

    // 3. If campus has base64 in MongoDB, decode and serve directly
    if (dbBrand && dbBrand.campus && dbBrand.campus.base64) {
      const raw = dbBrand.campus.base64.includes(';base64,')
        ? dbBrand.campus.base64.split(';base64,')[1]
        : dbBrand.campus.base64;
      const buf = Buffer.from(raw, 'base64');
      res.setHeader('Content-Type', dbBrand.campus.mime || 'image/jpeg');
      res.setHeader('Content-Length', buf.length);
      return res.end(buf);
    }

    // 4. Local disk assets check
    const filePath = path.join(BRANDING_DIR, 'kist-campus.jpg');

    if (fs.existsSync(filePath)) {
      return res.sendFile(filePath);
    } else {
      const fallback = path.resolve(__dirname, '../../assets/images/kist_campus.svg');
      if (fs.existsSync(fallback)) {
        res.setHeader('Content-Type', 'image/svg+xml');
        return res.sendFile(fallback);
      }
      return res.status(404).send('Campus image not found');
    }
  } catch (e) {
    return res.status(500).send('Error serving campus image');
  }
});

/**
 * POST /api/brand/upload
 * Allows OWNER or ADMIN to change college logo or campus imagery.
 * Validates MIME, magic bytes, dimensions, and limits.
 * Persists in database, local state, and disk assets.
 */
router.post('/upload', authenticateToken, authorizeRoles('OWNER', 'ADMIN'), async (req, res) => {
  try {
    const { assetType, imageBase64 } = req.body;

    if (!assetType || !TARGET_MAP[assetType]) {
      return res.status(400).json({
        success: false,
        message: `Invalid assetType. Must be one of: ${Object.keys(TARGET_MAP).join(', ')}`,
      });
    }

    if (!imageBase64 || typeof imageBase64 !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'imageBase64 payload is required.',
      });
    }

    // Parse Data URL format: data:<mime>;base64,<encoded>
    const match = imageBase64.match(/^data:([^;]+);base64,(.+)$/);
    if (!match) {
      return res.status(400).json({
        success: false,
        message: 'Invalid base64 format. Must be a valid data URI (e.g. data:image/png;base64,...).',
      });
    }

    const mime = match[1].toLowerCase();
    const rawBase64 = match[2];
    const targetSpec = TARGET_MAP[assetType];

    // Allowed MIME types verification
    if (!targetSpec.expectedMime.includes(mime)) {
      return res.status(400).json({
        success: false,
        message: `Unsupported MIME type "${mime}" for ${assetType}. Allowed: ${targetSpec.expectedMime.join(', ')}`,
      });
    }

    const buffer = Buffer.from(rawBase64, 'base64');

    // File size verification
    if (buffer.length > targetSpec.maxSizeBytes) {
      const maxMb = targetSpec.maxSizeBytes / (1024 * 1024);
      return res.status(400).json({
        success: false,
        message: `File size exceeds the ${maxMb}MB maximum upload limit for ${assetType}.`,
      });
    }

    // Minimum size check (corrupt or empty)
    if (buffer.length < 32) {
      return res.status(400).json({
        success: false,
        message: 'File is too small or corrupt.',
      });
    }

    // Binary magic byte validation & executable rejection
    if (!isValidImageMagic(buffer, mime)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid image data. File header does not match a valid image or contains prohibited executable code.',
      });
    }

    // Extract and validate dimensions if detectable
    const dims = extractImageDimensions(buffer, mime);
    if (dims) {
      if (dims.width < 1 || dims.height < 1) {
        return res.status(400).json({
          success: false,
          message: `Image dimensions (${dims.width}x${dims.height}) are unreasonably small.`,
        });
      }
      if (dims.width > 6000 || dims.height > 6000) {
        return res.status(400).json({
          success: false,
          message: `Image dimensions (${dims.width}x${dims.height}) exceed maximum allowable resolution (6000x6000).`,
        });
      }
    }

    // Ensure output directories exist
    if (!fs.existsSync(BRANDING_DIR)) {
      fs.mkdirSync(BRANDING_DIR, { recursive: true });
    }

    const destFile = path.join(BRANDING_DIR, targetSpec.filename);
    fs.writeFileSync(destFile, buffer);

    // If logo is SVG, also sync SVG variants
    if (assetType === 'logo' && mime === 'image/svg+xml') {
      try {
        fs.writeFileSync(path.join(BRANDING_DIR, 'kist-logo.svg'), buffer);
        const logosDir = path.resolve(__dirname, '../../assets/logos');
        if (fs.existsSync(logosDir)) {
          fs.writeFileSync(path.join(logosDir, 'kist_logo.svg'), buffer);
        }
      } catch (svgErr) {
        console.warn('[BrandRoutes] SVG sync warning:', svgErr.message);
      }
    }

    // If campus photo is updated, sync hero image
    if (assetType === 'campus') {
      try {
        fs.writeFileSync(path.join(BRANDING_DIR, 'kist-campus-hero.jpg'), buffer);
      } catch (heroErr) {
        console.warn('[BrandRoutes] Hero sync warning:', heroErr.message);
      }
    }

    // Synchronize to Android assets folder
    try {
      if (!fs.existsSync(ANDROID_BRANDING_DIR)) {
        fs.mkdirSync(ANDROID_BRANDING_DIR, { recursive: true });
      }
      fs.writeFileSync(path.join(ANDROID_BRANDING_DIR, targetSpec.filename), buffer);
      if (assetType === 'logo' && mime === 'image/svg+xml') {
        fs.writeFileSync(path.join(ANDROID_BRANDING_DIR, 'kist-logo.svg'), buffer);
        const androidLogosDir = path.resolve(__dirname, '../../../app/src/main/assets/assets/logos');
        if (fs.existsSync(androidLogosDir)) {
          fs.writeFileSync(path.join(androidLogosDir, 'kist_logo.svg'), buffer);
        }
      }
      if (assetType === 'campus') {
        fs.writeFileSync(path.join(ANDROID_BRANDING_DIR, 'kist-campus-hero.jpg'), buffer);
      }
    } catch (androidErr) {
      console.warn('[BrandRoutes] Android sync note:', androidErr.message);
    }

    // Update version timestamp
    const newVersion = Date.now();

    // Permanent storage in Firebase Storage if configured
    let storageProvider = 'local';
    let storagePath = `branding/${targetSpec.filename}`;
    let storageUrl = `/api/brand/${assetType}?v=${newVersion}`;

    try {
      const fbResult = await saveBrandingAsset({
        filename: targetSpec.filename,
        buffer,
        mimeType: mime,
      });
      storageProvider = fbResult.storageProvider;
      storagePath = fbResult.storagePath;
    } catch (fbErr) {
      console.warn('[BrandRoutes] Permanent branding storage note:', fbErr.message);
    }

    const localState = readPersistentState();
    localState.version = newVersion;
    localState.updatedAt = new Date().toISOString();
    localState[assetType] = {
      filename: targetSpec.filename,
      mime,
      sizeBytes: buffer.length,
      dimensions: dims || { width: 0, height: 0 },
      base64: imageBase64,
      storageProvider,
      storagePath,
      storageUrl,
      updatedAt: new Date().toISOString(),
      version: newVersion,
    };
    writePersistentState(localState);

    // Persist in MongoDB if available
    const isDbConnected = Boolean(mongoose.connection && mongoose.connection.readyState === 1);
    const requesterId = req.user ? (req.user.userId || req.user.id || req.user.username) : 'OWNER';

    if (isDbConnected) {
      try {
        const updateDoc = {
          version: newVersion,
          updatedBy: requesterId,
        };
        updateDoc[assetType] = {
          filename: targetSpec.filename,
          mime,
          sizeBytes: buffer.length,
          dimensions: dims || { width: 0, height: 0 },
          base64: imageBase64,
          storageProvider,
          storagePath,
          storageUrl,
          updatedAt: new Date(),
          version: newVersion,
        };

        await BrandSetting.findOneAndUpdate(
          { settingKey: 'kist_branding' },
          { $set: updateDoc },
          { upsert: true, new: true }
        );
      } catch (dbErr) {
        console.warn('[BrandRoutes] Database persistence note:', dbErr.message);
      }
    }

    // Audit log
    await logAction({
      actorUserId: requesterId,
      actorRole: req.user ? req.user.role : 'OWNER',
      action: 'BRAND_ASSET_UPDATED',
      module: 'BRANDING',
      entityType: 'BRAND_ASSET',
      entityId: assetType,
      description: `Updated ${targetSpec.filename} (${buffer.length} bytes, ${mime}, dims: ${dims ? `${dims.width}x${dims.height}` : 'unknown'})`,
      req,
    });

    return res.status(200).json({
      success: true,
      message: `Successfully updated and saved ${assetType === 'logo' ? 'College Logo' : 'Campus Background'}.`,
      filename: targetSpec.filename,
      sizeBytes: buffer.length,
      dimensions: dims,
      version: newVersion,
      storageProvider,
      storagePath,
      path: `/assets/images/branding/${targetSpec.filename}?v=${newVersion}`,
      url: `/api/brand/${assetType}?v=${newVersion}`,
    });
  } catch (err) {
    console.error('[BrandRoutes] Upload error:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to update branding asset.',
      error: err.message,
    });
  }
});

/**
 * POST /api/brand/save
 * Master save and confirmation endpoint.
 * Synchronizes and persists overall branding configuration.
 */
router.post('/save', authenticateToken, authorizeRoles('OWNER', 'ADMIN'), async (req, res) => {
  try {
    const { logoUpdated, campusUpdated } = req.body || {};
    const requesterId = req.user ? (req.user.userId || req.user.id || req.user.username) : 'OWNER';
    const newVersion = Date.now();

    const localState = readPersistentState();
    localState.version = newVersion;
    localState.updatedAt = new Date().toISOString();
    writePersistentState(localState);

    const isDbConnected = Boolean(mongoose.connection && mongoose.connection.readyState === 1);
    if (isDbConnected) {
      try {
        await BrandSetting.findOneAndUpdate(
          { settingKey: 'kist_branding' },
          { $set: { version: newVersion, updatedBy: requesterId } },
          { upsert: true }
        );
      } catch (dbErr) {
        console.warn('[BrandRoutes] DB save note:', dbErr.message);
      }
    }

    await logAction({
      actorUserId: requesterId,
      actorRole: req.user ? req.user.role : 'OWNER',
      action: 'BRAND_SETTINGS_CONFIRMED',
      module: 'BRANDING',
      entityType: 'BRAND_SETTINGS',
      description: `Branding confirmed by owner. Logo updated: ${!!logoUpdated}, Campus updated: ${!!campusUpdated}`,
      req,
    });

    return res.status(200).json({
      success: true,
      message: 'KIST branding configuration successfully saved and applied across the portal.',
      version: newVersion,
      logoUrl: `/api/brand/logo?v=${newVersion}`,
      campusUrl: `/api/brand/campus?v=${newVersion}`,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error('[BrandRoutes] Save branding error:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to save branding configuration.',
    });
  }
});

module.exports = router;
