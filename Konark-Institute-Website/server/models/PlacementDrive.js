const mongoose = require('mongoose');

/**
 * Konark Institute of Science and Technology (KIST)
 * PlacementDrive Model — Phase 15 Placement Management
 */

const DRIVE_STATUSES = ['UPCOMING', 'ACTIVE', 'COMPLETED', 'CANCELLED'];

const placementDriveSchema = new mongoose.Schema(
  {
    driveId: {
      type: String,
      required: [true, 'Drive ID is required'],
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
    },
    company: {
      type: String,
      required: [true, 'Company name is required'],
      trim: true,
      index: true,
    },
    jobTitle: {
      type: String,
      required: [true, 'Job title is required'],
      trim: true,
      index: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    eligibility: {
      type: String,
      trim: true,
      default: '',
    },
    branch: {
      type: String,
      trim: true,
      default: 'ALL',
      index: true,
    },
    program: {
      type: String,
      trim: true,
      default: 'ALL',
      index: true,
    },
    minimumCGPA: {
      type: Number,
      default: 0,
      min: [0, 'CGPA cannot be negative'],
      max: [10, 'CGPA cannot exceed 10'],
    },
    backlogRule: {
      type: String,
      enum: {
        values: ['NO_BACKLOGS', 'MAX_1_ACTIVE', 'ANY'],
        message: '{VALUE} is not a valid backlog rule',
      },
      default: 'ANY',
    },
    salaryPackage: {
      type: String,
      trim: true,
      default: 'Not Disclosed',
    },
    location: {
      type: String,
      trim: true,
      default: 'Bhubaneswar, Odisha',
    },
    applicationDeadline: {
      type: Date,
      required: [true, 'Application deadline is required'],
      index: true,
    },
    driveDate: {
      type: Date,
      required: [true, 'Drive date is required'],
      index: true,
    },
    status: {
      type: String,
      enum: {
        values: DRIVE_STATUSES,
        message: '{VALUE} is not a valid drive status',
      },
      default: 'ACTIVE',
      index: true,
    },
    createdBy: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

placementDriveSchema.index({ status: 1, applicationDeadline: 1 });
placementDriveSchema.index({ company: 'text', jobTitle: 'text' });

/**
 * Generate sequential unique drive ID e.g. KISTDRV00001
 */
placementDriveSchema.statics.generateDriveId = async function () {
  const DriveModel = mongoose.models.PlacementDrive || this;
  if (mongoose.connection.readyState !== 1) {
    const rand = Math.floor(10000 + Math.random() * 90000);
    return `KISTDRV${rand}`;
  }

  let unique = false;
  let attempts = 0;
  while (!unique && attempts < 15) {
    attempts++;
    let count = 0;
    try {
      count = await DriveModel.countDocuments();
    } catch (_) {
      count = 0;
    }
    const num = count + attempts;
    const padded = String(num).padStart(5, '0');
    const candidateId = `KISTDRV${padded}`;
    const exists = await DriveModel.exists({ driveId: candidateId });
    if (!exists) {
      return candidateId;
    }
  }
  const rand = Math.floor(10000 + Math.random() * 90000);
  return `KISTDRV${rand}`;
};

const PlacementDrive =
  mongoose.models.PlacementDrive || mongoose.model('PlacementDrive', placementDriveSchema);

module.exports = PlacementDrive;
