const mongoose = require('mongoose');

/**
 * Konark Institute of Science and Technology (KIST)
 * ScholarshipApplication Model — Phase 15 Scholarship Management
 */

const SCHOL_APP_STATUSES = ['SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED'];

const scholarshipApplicationSchema = new mongoose.Schema(
  {
    applicationId: {
      type: String,
      required: [true, 'Application ID is required'],
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
    },
    scholarshipId: {
      type: String,
      required: [true, 'Scholarship ID is required'],
      trim: true,
      index: true,
    },
    studentId: {
      type: String,
      required: [true, 'Student ID is required'],
      trim: true,
      index: true,
    },
    userId: {
      type: String,
      required: [true, 'User ID is required'],
      trim: true,
      index: true,
    },
    documents: {
      type: Array,
      default: [],
    },
    status: {
      type: String,
      enum: {
        values: SCHOL_APP_STATUSES,
        message: '{VALUE} is not a valid status',
      },
      default: 'SUBMITTED',
      index: true,
    },
    remarks: {
      type: String,
      trim: true,
      default: '',
    },
    reviewedBy: {
      type: String,
      trim: true,
      default: null,
    },
    submittedAt: {
      type: Date,
      default: Date.now,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate applications for the same scholarship by the same student
scholarshipApplicationSchema.index({ scholarshipId: 1, studentId: 1 }, { unique: true });
scholarshipApplicationSchema.index({ studentId: 1, status: 1 });

/**
 * Generate sequential unique application ID e.g. KISTSCAP00001
 */
scholarshipApplicationSchema.statics.generateApplicationId = async function () {
  const AppModel = mongoose.models.ScholarshipApplication || this;
  if (mongoose.connection.readyState !== 1) {
    const rand = Math.floor(10000 + Math.random() * 90000);
    return `KISTSCAP${rand}`;
  }

  let unique = false;
  let attempts = 0;
  while (!unique && attempts < 15) {
    attempts++;
    let count = 0;
    try {
      count = await AppModel.countDocuments();
    } catch (_) {
      count = 0;
    }
    const num = count + attempts;
    const padded = String(num).padStart(5, '0');
    const candidateId = `KISTSCAP${padded}`;
    const exists = await AppModel.exists({ applicationId: candidateId });
    if (!exists) {
      return candidateId;
    }
  }
  const rand = Math.floor(10000 + Math.random() * 90000);
  return `KISTSCAP${rand}`;
};

const ScholarshipApplication =
  mongoose.models.ScholarshipApplication ||
  mongoose.model('ScholarshipApplication', scholarshipApplicationSchema);

module.exports = ScholarshipApplication;
