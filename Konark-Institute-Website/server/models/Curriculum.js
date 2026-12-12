const mongoose = require('mongoose');

/**
 * Konark Institute of Science and Technology (KIST)
 * Curriculum Model - Phase 5
 * Represents: Program + Branch + Academic Year + Semester + Subject List + Version
 */
const curriculumSchema = new mongoose.Schema(
  {
    // Institutional Identification (e.g. KIST-CURR-00001)
    curriculumId: {
      type: String,
      required: [true, 'Curriculum ID is required'],
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
    },

    // Relational Hierarchy References
    programId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Program',
      required: [true, 'Associated Program is required'],
      index: true,
    },

    branchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Branch',
      required: [true, 'Associated Branch is required'],
      index: true,
    },

    academicYearId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicYear',
      required: [true, 'Associated Academic Year is required'],
      index: true,
    },

    semesterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Semester',
      required: [true, 'Associated Semester is required'],
      index: true,
    },

    // Assigned Subjects (Reusing centralized Subject records)
    subjects: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Subject',
      },
    ],

    // Versioning (v1, v2, v3... for curriculum revision without losing historical records)
    version: {
      type: Number,
      required: [true, 'Curriculum version is required'],
      default: 1,
      min: [1, 'Version must be at least 1'],
    },

    status: {
      type: String,
      enum: {
        values: ['ACTIVE', 'INACTIVE'],
        message: '{VALUE} is not a valid curriculum status',
      },
      default: 'ACTIVE',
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

// Compound unique index to prevent duplicate curriculum versions for the same combination
curriculumSchema.index(
  { programId: 1, branchId: 1, academicYearId: 1, semesterId: 1, version: 1 },
  { unique: true }
);

/**
 * Strips internal and sensitive keys from JSON responses
 */
curriculumSchema.methods.toSafeObject = function () {
  const obj = this.toObject();
  delete obj.__v;
  return obj;
};

const Curriculum = mongoose.model('Curriculum', curriculumSchema);

module.exports = Curriculum;
