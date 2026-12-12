const mongoose = require('mongoose');

/**
 * Konark Institute of Science and Technology (KIST)
 * Discussion Model - Phase 14 Step 1
 * Academic Student ↔ Faculty Subject Discussion Foundation
 */

const DISCUSSION_STATUSES = ['OPEN', 'ANSWERED', 'CLOSED', 'ARCHIVED'];
const PRIORITIES = ['LOW', 'NORMAL', 'HIGH'];
const USER_ROLES = ['STUDENT', 'TEACHER', 'FACULTY', 'OWNER', 'ADMIN'];

const discussionSchema = new mongoose.Schema(
  {
    discussionId: {
      type: String,
      unique: true,
      index: true,
      uppercase: true,
      trim: true,
    },

    title: {
      type: String,
      required: [true, 'Discussion title is required'],
      trim: true,
      maxlength: [200, 'Discussion title cannot exceed 200 characters'],
    },

    content: {
      type: String,
      required: [true, 'Initial discussion content is required'],
      trim: true,
      maxlength: [5000, 'Content cannot exceed 5000 characters'],
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Creator User reference is required'],
      index: true,
    },

    createdByRole: {
      type: String,
      enum: USER_ROLES,
      default: 'STUDENT',
      index: true,
    },

    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: [true, 'Student profile reference is required'],
      index: true,
    },

    facultyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Faculty',
      default: null,
      index: true,
    },

    // Academic Hierarchy References
    programId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Program',
      default: null,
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
      default: null,
      index: true,
    },

    semesterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Semester',
      default: null,
      index: true,
    },

    sectionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Section',
      default: null,
    },

    section: {
      type: String,
      trim: true,
      uppercase: true,
      default: 'A',
    },

    subjectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subject',
      required: [true, 'Subject reference is required'],
      index: true,
    },

    status: {
      type: String,
      enum: DISCUSSION_STATUSES,
      default: 'OPEN',
      index: true,
    },

    priority: {
      type: String,
      enum: PRIORITIES,
      default: 'NORMAL',
      index: true,
    },

    lastMessageAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Static generator for institutional unique Discussion ID (e.g. KISTDISC00001)
discussionSchema.statics.generateDiscussionId = async function () {
  const DiscussionModel = mongoose.models.Discussion || this;
  if (mongoose.connection.readyState !== 1) {
    return 'KISTDISC00001';
  }
  let attempts = 0;
  const maxAttempts = 10;

  while (attempts < maxAttempts) {
    attempts++;
    let count = 0;
    try {
      count = await DiscussionModel.countDocuments();
    } catch (_) {
      count = 0;
    }

    const num = count + attempts;
    const candidateId = `KISTDISC${String(num).padStart(5, '0')}`;
    try {
      const existing = await DiscussionModel.findOne({ discussionId: candidateId });
      if (!existing) {
        return candidateId;
      }
    } catch (_) {
      return candidateId;
    }

    const rand = Math.floor(10000 + Math.random() * 90000);
    const fallbackId = `KISTDISC${rand}`;
    try {
      const existingFallback = await DiscussionModel.findOne({ discussionId: fallbackId });
      if (!existingFallback) {
        return fallbackId;
      }
    } catch (_) {
      return fallbackId;
    }
  }

  return `KISTDISC${Date.now().toString().slice(-5)}`;
};

// Pre-save hook: Automatically generate unique sequential KISTDISC ID
discussionSchema.pre('save', async function (next) {
  if (!this.discussionId) {
    this.discussionId = await mongoose.model('Discussion').generateDiscussionId();
  }
  next();
});

// Secondary compound indexes for performant querying and filtering
discussionSchema.index({ studentId: 1, status: 1 });
discussionSchema.index({ facultyId: 1, status: 1 });
discussionSchema.index({ subjectId: 1, status: 1 });
discussionSchema.index({ programId: 1, branchId: 1, semesterId: 1 });
discussionSchema.index({ status: 1, lastMessageAt: -1 });
discussionSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Discussion', discussionSchema);
module.exports.DISCUSSION_STATUSES = DISCUSSION_STATUSES;
module.exports.PRIORITIES = PRIORITIES;
