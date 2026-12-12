const mongoose = require('mongoose');

/**
 * Konark Institute of Science and Technology (KIST)
 * Academic Year Model - Phase 5
 */
const academicYearSchema = new mongoose.Schema(
  {
    // Institutional Identification
    academicYearId: {
      type: String,
      required: [true, 'Academic Year ID is required'],
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
    },

    // e.g., "2026-27", "2027-28"
    name: {
      type: String,
      required: [true, 'Academic year name is required (e.g. 2026-27)'],
      unique: true,
      trim: true,
      index: true,
    },

    startDate: {
      type: Date,
      required: [true, 'Academic year start date is required'],
    },

    endDate: {
      type: Date,
      required: [true, 'Academic year end date is required'],
    },

    status: {
      type: String,
      enum: {
        values: ['ACTIVE', 'INACTIVE'],
        message: '{VALUE} is not a valid academic year status',
      },
      default: 'ACTIVE',
      index: true,
    },

    isCurrent: {
      type: Boolean,
      default: false,
      index: true,
    },

    createdBy: {
      type: String,
      default: 'OWNER',
    },

    updatedBy: {
      type: String,
      default: 'OWNER',
    },
  },
  {
    timestamps: true,
  }
);

/**
 * Strips internal and sensitive keys from JSON responses
 */
academicYearSchema.methods.toSafeObject = function () {
  const obj = this.toObject();
  delete obj.__v;
  return obj;
};

const AcademicYear = mongoose.model('AcademicYear', academicYearSchema);

module.exports = AcademicYear;
