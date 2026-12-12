/**
 * Konark Institute of Science and Technology (KIST)
 * Storage Migration Service
 *
 * Provides safe, non-destructive migration of existing local files and
 * MongoDB base64 assets to Firebase Cloud Storage.
 * Never deletes local copies; preserves them as resilient local cache.
 */

const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const {
  isFirebaseConfigured,
  getStorageBucket,
  uploadBufferToFirebase,
  STORAGE_DIR,
  SUBMISSION_STORAGE_DIR,
  NOTICE_STORAGE_DIR,
} = require('./storageService');

const StudyMaterial = require('../models/StudyMaterial');
const AssignmentSubmission = require('../models/AssignmentSubmission');
const Notice = require('../models/Notice');
const BrandSetting = require('../models/BrandSetting');

/**
 * Migrates a directory of local files to a Firebase Storage category.
 */
async function migrateDirectory(dirPath, category, Model, refField) {
  const result = {
    category,
    scanned: 0,
    migrated: 0,
    failed: 0,
    details: [],
  };

  if (!fs.existsSync(dirPath)) {
    return result;
  }

  const files = fs.readdirSync(dirPath);
  result.scanned = files.length;

  for (const fileName of files) {
    const filePath = path.join(dirPath, fileName);
    try {
      const stats = fs.statSync(filePath);
      if (!stats.isFile()) continue;

      const buffer = fs.readFileSync(filePath);
      const destinationPath = `${category}/${fileName}`;
      const ext = path.extname(fileName).toLowerCase();

      // Upload to Firebase Storage
      await uploadBufferToFirebase(destinationPath, buffer, 'application/octet-stream', {
        migratedFrom: 'localStorage',
        originalFileName: fileName,
        category,
      });

      // Update database record if MongoDB is connected
      if (mongoose.connection && mongoose.connection.readyState === 1 && Model && refField) {
        const query = {};
        query[refField] = fileName;
        await Model.updateOne(
          query,
          {
            $set: {
              storageProvider: 'firebase',
              storagePath: destinationPath,
            },
          }
        );
      }

      result.migrated++;
      result.details.push({ file: fileName, status: 'SUCCESS' });
    } catch (err) {
      result.failed++;
      result.details.push({ file: fileName, status: 'FAILED', error: err.message });
    }
  }

  return result;
}

/**
 * Migrates MongoDB BrandSetting base64 images to permanent Firebase Storage.
 */
async function migrateBrandingAssets() {
  const result = {
    category: 'branding',
    migrated: 0,
    failed: 0,
    details: [],
  };

  if (!mongoose.connection || mongoose.connection.readyState !== 1) {
    return result;
  }

  try {
    const brand = await BrandSetting.findOne({ settingKey: 'kist_branding' });
    if (!brand) return result;

    // Migrate logo
    if (brand.logo && brand.logo.base64) {
      try {
        const raw = brand.logo.base64.includes(';base64,')
          ? brand.logo.base64.split(';base64,')[1]
          : brand.logo.base64;
        const buf = Buffer.from(raw, 'base64');
        const logoPath = 'branding/kist-logo.png';
        await uploadBufferToFirebase(logoPath, buf, brand.logo.mime || 'image/png', {
          assetType: 'logo',
        });
        brand.logo.storageProvider = 'firebase';
        brand.logo.storagePath = logoPath;
        brand.logo.storageUrl = '/api/brand/logo';
        result.migrated++;
        result.details.push({ asset: 'logo', status: 'SUCCESS' });
      } catch (err) {
        result.failed++;
        result.details.push({ asset: 'logo', status: 'FAILED', error: err.message });
      }
    }

    // Migrate campus
    if (brand.campus && brand.campus.base64) {
      try {
        const raw = brand.campus.base64.includes(';base64,')
          ? brand.campus.base64.split(';base64,')[1]
          : brand.campus.base64;
        const buf = Buffer.from(raw, 'base64');
        const campusPath = 'branding/kist-campus.jpg';
        await uploadBufferToFirebase(campusPath, buf, brand.campus.mime || 'image/jpeg', {
          assetType: 'campus',
        });
        brand.campus.storageProvider = 'firebase';
        brand.campus.storagePath = campusPath;
        brand.campus.storageUrl = '/api/brand/campus';
        result.migrated++;
        result.details.push({ asset: 'campus', status: 'SUCCESS' });
      } catch (err) {
        result.failed++;
        result.details.push({ asset: 'campus', status: 'FAILED', error: err.message });
      }
    }

    await brand.save();
  } catch (err) {
    result.details.push({ error: err.message });
  }

  return result;
}

/**
 * Runs complete migration of all local storage repositories to Firebase Storage.
 */
async function migrateAllToFirebase() {
  if (!isFirebaseConfigured()) {
    return {
      success: false,
      message: 'Cannot execute migration: Firebase Cloud Storage credentials are not configured in environment variables.',
      actionRequired: 'Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY, and FIREBASE_STORAGE_BUCKET in Render environment variables.',
    };
  }

  const matResult = await migrateDirectory(STORAGE_DIR, 'study-materials', StudyMaterial, 'storageReference');
  const asgnResult = await migrateDirectory(SUBMISSION_STORAGE_DIR, 'assignment-submissions', AssignmentSubmission, 'storageReference');
  const notResult = await migrateDirectory(NOTICE_STORAGE_DIR, 'notices', Notice, 'attachmentReference');
  const brandResult = await migrateBrandingAssets();

  const totalMigrated = matResult.migrated + asgnResult.migrated + notResult.migrated + brandResult.migrated;
  const totalFailed = matResult.failed + asgnResult.failed + notResult.failed + brandResult.failed;

  return {
    success: true,
    message: `Migration finished. ${totalMigrated} assets persisted in Firebase Cloud Storage (${totalFailed} errors). Local files safely preserved.`,
    totalMigrated,
    totalFailed,
    categories: {
      studyMaterials: matResult,
      assignmentSubmissions: asgnResult,
      notices: notResult,
      branding: brandResult,
    },
    timestamp: new Date().toISOString(),
  };
}

module.exports = {
  migrateAllToFirebase,
  migrateDirectory,
  migrateBrandingAssets,
};
