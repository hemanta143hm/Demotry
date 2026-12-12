const mongoose = require('mongoose');

/**
 * Konark Institute of Science and Technology (KIST)
 * PlacementApplication Model — Phase 15 Placement Management
 */

const APPLICATION_STATUSES = ['APPLIED', 'SHORTLISTED', 'SELECTED', 'REJECTED'];

const placementApplicationSchema = new mongoose.Schema(
  {
    applicationId: {
      type: String,
      required: [true, 'Application ID is required'],
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
    },
    driveId: {
      type: String,
      required: [true, 'Drive ID is required'],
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
    status: {
      type: String,
      enum: {
        values: APPLICATION_STATUSES,
        message: '{VALUE} is not a valid application status',
      },
      default: 'APPLIED',
      index: true,
    },
    resumeUrl: {
      type: String,
      trim: true,
      default: '',
    },
    remarks: {
      type: String,
      trim: true,
      default: '',
    },
    appliedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate applications for the same drive by the same student
placementApplicationSchema.index({ driveId: 1, studentId: 1 }, { unique: true });
placementApplicationSchema.index({ studentId: 1, status: 1 });

/**
 * Generate sequential unique application ID e.g. KISTPAP00001
 */
placementApplicationSchema.statics.generateApplicationId = async function () {
  const AppModel = mongoose.models.PlacementApplication || this;
  if (mongoose.connection.readyState !== 1) {
    const rand = Math.floor(10000 + Math.random() * 90000);
    return `KISTPAP${rand}`;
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
    const candidateId = `KISTPAP${padded}`;
    const exists = await AppModel.exists({ applicationId: candidateId });
    if (!exists) {
      return candidateId;
    }
  }
  const rand = Math.floor(10000 + Math.random() * 90000);
  return `KISTPAP${rand}`;
};

const PlacementApplication =
  mongoose.models.PlacementApplication ||
  mongoose.model('PlacementApplication', placementApplicationSchema);

module.exports = PlacementApplication;
