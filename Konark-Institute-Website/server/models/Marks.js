const mongoose = require('mongoose');
const { MARK_STATUSES, RESULT_STATUSES } = require('../config/gradeConfig');

/**
 * Konark Institute of Science and Technology (KIST)
 * Marks Model - Phase 11 Evaluation System
 */
const marksSchema = new mongoose.Schema(
  {
    marksId: {
      type: String,
      unique: true,
      trim: true,
      uppercase: true,
      default: function () {
        const rand = Math.floor(10000 + Math.random() * 90000);
        return `KISTMRK${String(rand).padStart(5, '0')}`;
      },
    },

    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: [true, 'Student is required'],
      index: true,
    },

    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },

    examinationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Examination',
      required: [true, 'Examination is required'],
      index: true,
    },

    examScheduleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ExamSchedule',
      default: null,
      index: true,
    },

    programId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Program',
      required: [true, 'Program is required'],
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

    facultyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Faculty',
      default: null,
      index: true,
    },

    assignmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TeachingAssignment',
      default: null,
      index: true,
    },

    section: {
      type: String,
      trim: true,
      uppercase: true,
      default: 'A',
    },

    // Evaluation Component Breakdown
    internalMarks: {
      type: Number,
      default: 0,
      min: [0, 'Internal marks cannot be negative'],
    },

    practicalMarks: {
      type: Number,
      default: 0,
      min: [0, 'Practical marks cannot be negative'],
    },

    externalMarks: {
      type: Number,
      default: 0,
      min: [0, 'External marks cannot be negative'],
    },

    totalMarks: {
      type: Number,
      required: [true, 'Total marks are required'],
      min: [0, 'Total marks cannot be negative'],
    },

    maximumMarks: {
      type: Number,
      required: [true, 'Maximum marks are required'],
      min: [1, 'Maximum marks must be greater than zero'],
      default: 100,
    },

    percentage: {
      type: Number,
      required: [true, 'Percentage is required'],
      min: [0, 'Percentage cannot be negative'],
      max: [100, 'Percentage cannot exceed 100%'],
    },

    grade: {
      type: String,
      required: [true, 'Grade is required'],
      trim: true,
      uppercase: true,
    },

    gradePoint: {
      type: Number,
      required: [true, 'Grade point is required'],
      min: [0, 'Grade point cannot be negative'],
      max: [10, 'Grade point cannot exceed 10'],
    },

    resultStatus: {
      type: String,
      enum: {
        values: Object.values(RESULT_STATUSES),
        message: '{VALUE} is not a valid result status',
      },
      default: RESULT_STATUSES.PASS,
      index: true,
    },

    attempt: {
      type: Number,
      default: 1,
      min: [1, 'Attempt number must be at least 1'],
    },

    remarks: {
      type: String,
      trim: true,
      default: '',
      maxlength: [500, 'Remarks cannot exceed 500 characters'],
    },

    status: {
      type: String,
      enum: {
        values: Object.values(MARK_STATUSES),
        message: '{VALUE} is not a valid marks lifecycle status',
      },
      default: MARK_STATUSES.DRAFT,
      index: true,
    },

    enteredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },

    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },

    publishedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Static generator
marksSchema.statics.generateMarksId = function () {
  const rand = Math.floor(10000 + Math.random() * 90000);
  return `KISTMRK${String(rand).padStart(5, '0')}`;
};

// Ensure uniqueness per student, exam, subject, and attempt
marksSchema.index(
  { studentId: 1, examinationId: 1, subjectId: 1, attempt: 1 },
  { unique: true, name: 'idx_marks_student_exam_subject_attempt' }
);

// Performance search indexes
marksSchema.index({ programId: 1, branchId: 1, semesterId: 1, academicYearId: 1 });
marksSchema.index({ examinationId: 1, subjectId: 1, status: 1 });
marksSchema.index({ studentId: 1, status: 1 });
marksSchema.index({ facultyId: 1, examinationId: 1 });

marksSchema.pre('validate', function (next) {
  if (!this.marksId) {
    this.marksId = this.constructor.generateMarksId();
  }

  // Ensure totalMarks <= maximumMarks validation
  if (this.totalMarks !== undefined && this.maximumMarks !== undefined) {
    if (this.totalMarks > this.maximumMarks) {
      return next(new Error(`Total marks (${this.totalMarks}) cannot exceed maximum marks (${this.maximumMarks})`));
    }
  }

  if (typeof next === 'function') next();
});

const Marks = mongoose.model('Marks', marksSchema);
module.exports = Marks;
