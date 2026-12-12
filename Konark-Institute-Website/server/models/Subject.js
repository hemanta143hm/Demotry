const mongoose = require('mongoose');

/**
 * Konark Institute of Science and Technology (KIST)
 * Subject Model - Phase 5 (CREATE ONCE -> STORE ONCE -> USE EVERYWHERE)
 */
const subjectSchema = new mongoose.Schema(
  {
    // Institutional Identification (e.g. KIST-SUB-00001)
    subjectId: {
      type: String,
      required: [true, 'Subject ID is required'],
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
    },

    // Academic Subject Code (e.g. CS501, PCC-CS501)
    subjectCode: {
      type: String,
      required: [true, 'Subject code is required'],
      trim: true,
      uppercase: true,
      index: true,
    },

    subjectName: {
      type: String,
      required: [true, 'Subject name is required'],
      trim: true,
      index: true,
    },

    shortName: {
      type: String,
      trim: true,
      default: '',
    },

    // Relational Hierarchy References
    programId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Program',
      required: [true, 'Associated Program is required'],
      index: true,
    },

    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
      index: true,
    },

    branchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Branch',
      required: [true, 'Associated Branch is required'],
      index: true,
    },

    semesterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Semester',
      default: null,
      index: true,
    },

    academicYearId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicYear',
      default: null,
      index: true,
    },

    // Subject Classification
    subjectType: {
      type: String,
      enum: {
        values: [
          'THEORY',
          'PRACTICAL',
          'LAB',
          'PROJECT',
          'SEMINAR',
          'ELECTIVE',
          'OPEN_ELECTIVE',
          'OTHER',
        ],
        message: '{VALUE} is not a valid subject type',
      },
      default: 'THEORY',
      required: true,
      index: true,
    },

    // Credit & Hours Scheme
    credits: {
      type: Number,
      required: [true, 'Credits must be specified'],
      min: [0, 'Credits cannot be negative'],
      default: 3,
    },

    lectureHours: {
      type: Number,
      min: [0, 'Lecture hours cannot be negative'],
      default: 3,
    },

    tutorialHours: {
      type: Number,
      min: [0, 'Tutorial hours cannot be negative'],
      default: 0,
    },

    practicalHours: {
      type: Number,
      min: [0, 'Practical hours cannot be negative'],
      default: 0,
    },

    totalHours: {
      type: Number,
      min: [0, 'Total hours cannot be negative'],
      default: 3,
    },

    description: {
      type: String,
      trim: true,
      default: '',
    },

    status: {
      type: String,
      enum: {
        values: ['ACTIVE', 'INACTIVE'],
        message: '{VALUE} is not a valid subject status',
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

// Compound index on branchId + subjectCode to keep codes clean per branch
subjectSchema.index({ branchId: 1, subjectCode: 1 }, { unique: false });

/**
 * Strips internal and sensitive keys from JSON responses
 */
subjectSchema.methods.toSafeObject = function () {
  const obj = this.toObject();
  delete obj.__v;
  return obj;
};

const Subject = mongoose.model('Subject', subjectSchema);

module.exports = Subject;
