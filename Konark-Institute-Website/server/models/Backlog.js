const mongoose = require('mongoose');
const { BACKLOG_STATUSES } = require('../config/gradeConfig');

/**
 * Konark Institute of Science and Technology (KIST)
 * Backlog Model - Phase 11
 */
const backlogSchema = new mongoose.Schema(
  {
    backlogId: {
      type: String,
      unique: true,
      trim: true,
      uppercase: true,
      default: function () {
        const rand = Math.floor(10000 + Math.random() * 90000);
        return `KISTBKL${String(rand).padStart(5, '0')}`;
      },
    },

    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: [true, 'Student is required'],
      index: true,
    },

    programId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Program',
      required: [true, 'Program is required'],
      index: true,
    },

    branchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Branch',
      required: [true, 'Branch is required'],
      index: true,
    },

    academicYearId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicYear',
      required: [true, 'Academic Year is required'],
      index: true,
    },

    semesterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Semester',
      required: [true, 'Semester is required'],
      index: true,
    },

    subjectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subject',
      required: [true, 'Subject is required'],
      index: true,
    },

    examinationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Examination',
      required: [true, 'Original examination reference is required'],
      index: true,
    },

    reason: {
      type: String,
      trim: true,
      default: 'Failed to satisfy minimum passing marks / grade',
    },

    status: {
      type: String,
      enum: {
        values: Object.values(BACKLOG_STATUSES),
        message: '{VALUE} is not a valid backlog status',
      },
      default: BACKLOG_STATUSES.ACTIVE,
      index: true,
    },

    attempts: {
      type: Number,
      default: 1,
      min: [1, 'Attempts must be at least 1'],
    },

    latestAttempt: {
      type: Number,
      default: 1,
    },

    clearedAt: {
      type: Date,
      default: null,
    },

    clearedInExaminationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Examination',
      default: null,
    },

    attemptHistory: [
      {
        attempt: Number,
        examinationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Examination' },
        marksObtained: Number,
        grade: String,
        gradePoint: Number,
        resultStatus: String,
        date: { type: Date, default: Date.now },
      },
    ],
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

backlogSchema.statics.generateBacklogId = function () {
  const rand = Math.floor(10000 + Math.random() * 90000);
  return `KISTBKL${String(rand).padStart(5, '0')}`;
};

// Ensure uniqueness per student and subject (single tracking record per subject)
backlogSchema.index(
  { studentId: 1, subjectId: 1 },
  { unique: true, name: 'idx_unique_student_subject_backlog' }
);

backlogSchema.index({ studentId: 1, status: 1 });
backlogSchema.index({ programId: 1, branchId: 1, semesterId: 1, status: 1 });

backlogSchema.pre('validate', function (next) {
  if (!this.backlogId) {
    this.backlogId = this.constructor.generateBacklogId();
  }
  if (typeof next === 'function') next();
});

const Backlog = mongoose.model('Backlog', backlogSchema);
module.exports = Backlog;
