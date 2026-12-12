const mongoose = require('mongoose');

/**
 * Konark Institute of Science and Technology (KIST)
 * Teaching Assignment Model - Phase 7
 * Central foundation connecting: Faculty + Program + Department + Branch + Academic Year + Semester + Subject + Class/Section
 * "STORED ONCE AND REUSED EVERYWHERE"
 */
const teachingAssignmentSchema = new mongoose.Schema(
  {
    // Institutional Identification (e.g. KIST-TA-00001)
    assignmentId: {
      type: String,
      required: [true, 'Teaching Assignment ID is required'],
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
    },

    // 1. Assigned Faculty
    facultyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Faculty',
      required: [true, 'Faculty reference is required'],
      index: true,
    },

    // 2. Academic Hierarchy References
    programId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Program',
      required: [true, 'Program reference is required'],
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

    // 3. Subject Reference
    subjectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subject',
      required: [true, 'Subject reference is required'],
      index: true,
    },

    // Optional Curriculum reference if mapped directly
    curriculumId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Curriculum',
      default: null,
    },

    // 4. Class / Section / Batch Details
    section: {
      type: String,
      required: [true, 'Class Section is required'],
      trim: true,
      uppercase: true,
      default: 'A',
    },

    batch: {
      type: String,
      trim: true,
      default: '', // e.g. 'Batch 1', 'Group A', or empty for entire section
    },

    component: {
      type: String,
      enum: {
        values: ['THEORY', 'LAB', 'PRACTICAL', 'TUTORIAL', 'PROJECT', 'SEMINAR'],
        message: '{VALUE} is not a valid teaching component',
      },
      default: 'THEORY',
      required: true,
    },

    // Denormalized readable academic year for quick search (e.g. '2026-2027')
    academicYear: {
      type: String,
      trim: true,
      default: '2026-2027',
    },

    assignedDate: {
      type: Date,
      default: Date.now,
    },

    notes: {
      type: String,
      trim: true,
      default: '',
    },

    // Lifecycle Status
    status: {
      type: String,
      enum: {
        values: ['ACTIVE', 'INACTIVE', 'COMPLETED'],
        message: '{VALUE} is not a valid assignment status',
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

// Compound index to optimize queries and avoid duplicate active assignments
teachingAssignmentSchema.index(
  { facultyId: 1, subjectId: 1, semesterId: 1, academicYearId: 1, section: 1, component: 1 },
  { unique: false }
);

teachingAssignmentSchema.methods.toSafeObject = function () {
  const obj = this.toObject();
  delete obj.__v;
  return obj;
};

const TeachingAssignment = mongoose.model('TeachingAssignment', teachingAssignmentSchema);

module.exports = TeachingAssignment;
