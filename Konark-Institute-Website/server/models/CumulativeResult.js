const mongoose = require('mongoose');

/**
 * Konark Institute of Science and Technology (KIST)
 * Cumulative Result Model (CGPA & Academic Standing) - Phase 11
 */
const cumulativeResultSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: [true, 'Student is required'],
      unique: true,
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

    completedSemesters: [
      {
        semesterId: { type: mongoose.Schema.Types.ObjectId, ref: 'Semester' },
        semesterNumber: Number,
        sgpa: Number,
        totalCredits: Number,
        earnedCredits: Number,
        resultStatus: String,
        publishedAt: Date,
      },
    ],

    totalCredits: {
      type: Number,
      required: true,
      default: 0,
      min: [0, 'Total credits cannot be negative'],
    },

    earnedCredits: {
      type: Number,
      required: true,
      default: 0,
      min: [0, 'Earned credits cannot be negative'],
    },

    cgpa: {
      type: Number,
      required: true,
      default: 0.0,
      min: [0, 'CGPA cannot be negative'],
      max: [10, 'CGPA cannot exceed 10.00'],
    },

    overallStatus: {
      type: String,
      enum: ['PASS', 'FAIL', 'ACTIVE', 'INCOMPLETE', 'WITHHELD'],
      default: 'ACTIVE',
      index: true,
    },

    activeBacklogCount: {
      type: Number,
      default: 0,
      min: [0, 'Backlog count cannot be negative'],
    },

    clearedBacklogCount: {
      type: Number,
      default: 0,
      min: [0, 'Cleared backlog count cannot be negative'],
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

cumulativeResultSchema.index({ programId: 1, branchId: 1, cgpa: -1 });

const CumulativeResult = mongoose.model('CumulativeResult', cumulativeResultSchema);
module.exports = CumulativeResult;
