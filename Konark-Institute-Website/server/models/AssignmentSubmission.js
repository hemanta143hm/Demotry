const mongoose = require('mongoose');

const SUBMISSION_STATUSES = [
  'DRAFT',
  'SUBMITTED',
  'LATE',
  'EVALUATED',
  'RETURNED',
  'RESUBMITTED',
];

const assignmentSubmissionSchema = new mongoose.Schema(
  {
    submissionId: {
      type: String,
      unique: true,
      index: true,
    },
    assignmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Assignment',
      required: [true, 'Assignment ID is required'],
      index: true,
    },
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: [true, 'Student ID is required'],
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true,
    },
    subjectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subject',
      required: [true, 'Subject ID is required'],
      index: true,
    },
    facultyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Faculty',
      required: [true, 'Faculty ID is required'],
      index: true,
    },
    attempt: {
      type: Number,
      default: 1,
      min: 1,
    },
    fileName: {
      type: String,
      trim: true,
    },
    fileUrl: {
      type: String,
      trim: true,
    },
    storageReference: {
      type: String,
      trim: true,
    },
    storageProvider: {
      type: String,
      enum: ['firebase', 'local', 'LOCAL_TERMUX_STORAGE', 'REMOTE_TERMUX_STORAGE', 'termux'],
      default: 'REMOTE_TERMUX_STORAGE',
    },
    storagePath: {
      type: String,
      trim: true,
      default: '',
    },
    fileSize: {
      type: Number, // in bytes
      default: 0,
    },
    mimeType: {
      type: String,
      trim: true,
    },
    externalLink: {
      type: String,
      trim: true,
    },
    textResponse: {
      type: String,
      trim: true,
    },
    submittedAt: {
      type: Date,
      default: Date.now,
    },
    status: {
      type: String,
      enum: SUBMISSION_STATUSES,
      default: 'SUBMITTED',
      index: true,
    },
    marks: {
      type: Number,
      min: 0,
      default: null,
    },
    feedback: {
      type: String,
      trim: true,
      default: '',
    },
    evaluatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Faculty',
    },
    evaluatedAt: {
      type: Date,
    },
    lateSubmission: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// Auto-generate submissionId
assignmentSubmissionSchema.pre('save', async function (next) {
  if (!this.submissionId) {
    const timestamp = Date.now().toString().slice(-6);
    const random = Math.floor(1000 + Math.random() * 9000);
    this.submissionId = `SUB-${timestamp}-${random}`;
  }
  next();
});

// Compound index for student submission attempts per assignment
assignmentSubmissionSchema.index(
  { assignmentId: 1, studentId: 1, attempt: 1 },
  { unique: true }
);

// Indexes for query optimization
assignmentSubmissionSchema.index({ facultyId: 1, status: 1 });
assignmentSubmissionSchema.index({ studentId: 1, submittedAt: -1 });
assignmentSubmissionSchema.index({ submittedAt: -1 });

module.exports = mongoose.model('AssignmentSubmission', assignmentSubmissionSchema);
module.exports.SUBMISSION_STATUSES = SUBMISSION_STATUSES;
