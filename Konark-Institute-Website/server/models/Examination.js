const mongoose = require('mongoose');

/**
 * Konark Institute of Science and Technology (KIST)
 * Examination Model - Phase 10
 * Represents an Examination Cycle (e.g. Mid-Sem, End-Sem, Internal, Backlog)
 */
const examinationSchema = new mongoose.Schema(
  {
    // Institutional Identification (e.g. KISTEXAM00001)
    examinationId: {
      type: String,
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
      default: function () {
        const rand = Math.floor(10000 + Math.random() * 90000);
        return `KISTEXAM${String(rand).padStart(5, '0')}`;
      },
    },

    examId: {
      type: String,
      trim: true,
      uppercase: true,
    },

    // Examination Name (e.g. "B.Tech CSE 5th Semester Mid-Term Examination 2026")
    name: {
      type: String,
      required: [true, 'Examination Name is required'],
      trim: true,
    },

    // Exam Type
    examType: {
      type: String,
      required: [true, 'Examination Type is required'],
      enum: {
        values: [
          'MID_SEM',
          'END_SEM',
          'INTERNAL_1',
          'INTERNAL_2',
          'MID_SEMESTER',
          'INTERNAL',
          'PRACTICAL',
          'SEMESTER_END',
          'BACKLOG',
          'SPECIAL',
          'SPECIAL_BACKLOG',
          'OTHER',
        ],
        message: '{VALUE} is not a valid exam type',
      },
      index: true,
    },

    // Academic Structure References
    program: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Program',
      required: [true, 'Program is required'],
      index: true,
    },

    programId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Program',
      index: true,
    },

    academicYear: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicYear',
      required: [true, 'Academic Year is required'],
      index: true,
    },

    academicYearId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicYear',
      index: true,
    },

    semester: {
      type: mongoose.Schema.Types.Mixed,
      required: [true, 'Semester is required'],
    },

    semesterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Semester',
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
      index: true,
    },

    branch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Branch',
      index: true,
    },

    // Schedule Period
    startDate: {
      type: Date,
      required: [true, 'Start date is required'],
      index: true,
    },

    endDate: {
      type: Date,
      required: [true, 'End date is required'],
      index: true,
    },

    description: {
      type: String,
      trim: true,
      default: '',
    },

    // Examination Lifecycle Status
    status: {
      type: String,
      enum: ['DRAFT', 'PUBLISHED', 'ONGOING', 'COMPLETED', 'CANCELLED'],
      default: 'DRAFT',
      index: true,
    },

    // Audit Fields
    createdBy: {
      type: String,
      default: 'OWNER',
      trim: true,
    },

    updatedBy: {
      type: String,
      default: 'OWNER',
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

examinationSchema.pre('validate', function (next) {
  if (this.program && !this.programId) this.programId = this.program;
  if (this.programId && !this.program) this.program = this.programId;
  if (this.academicYear && !this.academicYearId) this.academicYearId = this.academicYear;
  if (this.academicYearId && !this.academicYear) this.academicYear = this.academicYearId;
  if (this.branch && !this.branchId) this.branchId = this.branch;
  if (this.branchId && !this.branch) this.branch = this.branchId;
  if (this.examId && !this.examinationId) this.examinationId = this.examId;
  if (this.examinationId && !this.examId) this.examId = this.examinationId;
  if (typeof next === 'function') next();
});

// Compound indexes for rapid lookups and query optimization
examinationSchema.index(
  { programId: 1, branchId: 1, academicYearId: 1, semesterId: 1, status: 1 },
  { name: 'idx_exam_academic_status' }
);
examinationSchema.index({ startDate: 1, endDate: 1 }, { name: 'idx_exam_dates' });

/**
 * Static generator for continuous, unique institutional Examination IDs (KISTEXAM00001)
 */
examinationSchema.statics.generateExamId = function () {
  const rand = Math.floor(10000 + Math.random() * 90000);
  return `KISTEXAM${String(rand).padStart(5, '0')}`;
};
examinationSchema.statics.generateExaminationId = examinationSchema.statics.generateExamId;

/**
 * Safe client serialization without internal Mongoose fields
 */
examinationSchema.methods.toSafeObject = function () {
  const obj = this.toObject();
  delete obj.__v;
  return obj;
};

module.exports = mongoose.model('Examination', examinationSchema);
