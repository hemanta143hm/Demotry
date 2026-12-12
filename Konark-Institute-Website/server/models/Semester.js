const mongoose = require('mongoose');

/**
 * Konark Institute of Science and Technology (KIST)
 * Semester Model - Phase 5
 * Links Program + Branch + Academic Year + Semester Number + Year Number
 */
const semesterSchema = new mongoose.Schema(
  {
    // Institutional Identification
    semesterId: {
      type: String,
      required: [true, 'Semester ID is required'],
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
      default: null,
      index: true,
    },

    academicYearId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicYear',
      required: [true, 'Associated Academic Year is required'],
      index: true,
    },

    // Sequence & Academic Numbers
    semesterNumber: {
      type: Number,
      required: [true, 'Semester number is required'],
      min: [1, 'Semester number must be at least 1'],
      max: [12, 'Semester number cannot exceed 12'],
      index: true,
    },

    semesterName: {
      type: String,
      required: [true, 'Semester name is required (e.g. Semester 1)'],
      trim: true,
    },

    yearNumber: {
      type: Number,
      required: [true, 'Year number is required (e.g. 1 to 4)'],
      min: [1, 'Year number must be at least 1'],
      max: [6, 'Year number cannot exceed 6'],
      index: true,
    },

    status: {
      type: String,
      enum: {
        values: ['ACTIVE', 'INACTIVE'],
        message: '{VALUE} is not a valid semester status',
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

// Compound index to ensure uniqueness of semester within a program, branch, and academic year
semesterSchema.index(
  { programId: 1, branchId: 1, academicYearId: 1, semesterNumber: 1 },
  { unique: true }
);

/**
 * Strips internal and sensitive keys from JSON responses
 */
semesterSchema.methods.toSafeObject = function () {
  const obj = this.toObject();
  delete obj.__v;
  return obj;
};

const Semester = mongoose.model('Semester', semesterSchema);

module.exports = Semester;
