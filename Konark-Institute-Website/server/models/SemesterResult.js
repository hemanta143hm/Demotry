const mongoose = require('mongoose');
const { RESULT_STATUSES, PUBLICATION_STATUSES } = require('../config/gradeConfig');

/**
 * Konark Institute of Science and Technology (KIST)
 * Semester Result Model - Phase 11
 */
const semesterResultSchema = new mongoose.Schema(
  {
    resultId: {
      type: String,
      unique: true,
      trim: true,
      uppercase: true,
      default: function () {
        const rand = Math.floor(10000 + Math.random() * 90000);
        return `KISTRES${String(rand).padStart(5, '0')}`;
      },
    },

    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: [true, 'Student reference is required'],
      index: true,
    },

    programId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Program',
      required: [true, 'Program reference is required'],
      index: true,
    },

    branchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Branch',
      required: [true, 'Branch reference is required'],
      index: true,
    },

    academicYearId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicYear',
      required: [true, 'Academic Year reference is required'],
      index: true,
    },

    semesterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Semester',
      required: [true, 'Semester reference is required'],
      index: true,
    },

    examinationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Examination',
      default: null,
      index: true,
    },

    totalCredits: {
      type: Number,
      required: [true, 'Total credits are required'],
      min: [0, 'Total credits cannot be negative'],
      default: 0,
    },

    earnedCredits: {
      type: Number,
      required: [true, 'Earned credits are required'],
      min: [0, 'Earned credits cannot be negative'],
      default: 0,
    },

    totalMarks: {
      type: Number,
      required: [true, 'Total marks are required'],
      min: [0, 'Total marks cannot be negative'],
      default: 0,
    },

    maximumMarks: {
      type: Number,
      required: [true, 'Maximum marks are required'],
      min: [0, 'Maximum marks cannot be negative'],
      default: 0,
    },

    percentage: {
      type: Number,
      default: 0,
      min: [0, 'Percentage cannot be negative'],
      max: [100, 'Percentage cannot exceed 100%'],
    },

    sgpa: {
      type: Number,
      required: [true, 'SGPA is required'],
      min: [0, 'SGPA cannot be negative'],
      max: [10, 'SGPA cannot exceed 10.00'],
      default: 0.0,
    },

    resultStatus: {
      type: String,
      enum: {
        values: Object.values(RESULT_STATUSES),
        message: '{VALUE} is not a valid semester result status',
      },
      default: RESULT_STATUSES.PASS,
      index: true,
    },

    backlogCount: {
      type: Number,
      default: 0,
      min: [0, 'Backlog count cannot be negative'],
    },

    subjectResults: [
      {
        subjectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject' },
        subjectCode: String,
        subjectName: String,
        credits: Number,
        totalMarks: Number,
        maximumMarks: Number,
        grade: String,
        gradePoint: Number,
        resultStatus: String,
      },
    ],

    publicationStatus: {
      type: String,
      enum: {
        values: Object.values(PUBLICATION_STATUSES),
        message: '{VALUE} is not a valid publication status',
      },
      default: PUBLICATION_STATUSES.GENERATED,
      index: true,
    },

    publishedAt: {
      type: Date,
      default: null,
    },

    generatedAt: {
      type: Date,
      default: Date.now,
    },

    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },

    remarks: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

semesterResultSchema.statics.generateResultId = function () {
  const rand = Math.floor(10000 + Math.random() * 90000);
  return `KISTRES${String(rand).padStart(5, '0')}`;
};

// Ensure uniqueness per student and semester
semesterResultSchema.index(
  { studentId: 1, semesterId: 1 },
  { unique: true, name: 'idx_unique_student_semester_result' }
);

semesterResultSchema.index({ programId: 1, branchId: 1, semesterId: 1, publicationStatus: 1 });
semesterResultSchema.index({ studentId: 1, publicationStatus: 1 });

semesterResultSchema.pre('validate', function (next) {
  if (!this.resultId) {
    this.resultId = this.constructor.generateResultId();
  }
  if (typeof next === 'function') next();
});

const SemesterResult = mongoose.model('SemesterResult', semesterResultSchema);
module.exports = SemesterResult;
