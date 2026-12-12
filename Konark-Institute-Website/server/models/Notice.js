const mongoose = require('mongoose');

const NOTICE_TYPES = [
  'GENERAL',
  'ACADEMIC',
  'EXAMINATION',
  'RESULT',
  'ATTENDANCE',
  'ASSIGNMENT',
  'PROJECT',
  'INTERNSHIP',
  'ADMISSION',
  'PLACEMENT',
  'EVENT',
  'HOLIDAY',
  'EMERGENCY',
  'OTHER',
];

const TARGET_TYPES = [
  'ALL',
  'STUDENTS',
  'FACULTY',
  'PROGRAM',
  'BRANCH',
  'ACADEMIC_YEAR',
  'SEMESTER',
  'SECTION',
  'STUDENT_SPECIFIC',
  'FACULTY_SPECIFIC',
];

const PRIORITIES = ['LOW', 'NORMAL', 'HIGH', 'URGENT'];

const NOTICE_STATUSES = ['DRAFT', 'SCHEDULED', 'PUBLISHED', 'EXPIRED', 'ARCHIVED'];

const noticeSchema = new mongoose.Schema(
  {
    noticeId: {
      type: String,
      unique: true,
      index: true,
      uppercase: true,
      trim: true,
    },
    title: {
      type: String,
      required: [true, 'Notice title is required'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },
    summary: {
      type: String,
      trim: true,
      default: '',
      maxlength: [500, 'Summary cannot exceed 500 characters'],
    },
    content: {
      type: String,
      required: [true, 'Notice content is required'],
      trim: true,
    },
    noticeType: {
      type: String,
      enum: {
        values: NOTICE_TYPES,
        message: '{VALUE} is not a valid notice type',
      },
      default: 'GENERAL',
      required: [true, 'Notice type is required'],
      index: true,
    },
    targetType: {
      type: String,
      enum: {
        values: TARGET_TYPES,
        message: '{VALUE} is not a valid target audience type',
      },
      default: 'ALL',
      required: [true, 'Target audience type is required'],
      index: true,
    },
    targetProgramId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Program',
      default: null,
      index: true,
    },
    targetBranchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Branch',
      default: null,
      index: true,
    },
    targetAcademicYearId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicYear',
      default: null,
      index: true,
    },
    targetSemesterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Semester',
      default: null,
      index: true,
    },
    targetSection: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },
    targetStudentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      default: null,
      index: true,
    },
    targetFacultyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Faculty',
      default: null,
      index: true,
    },
    attachmentReference: {
      type: String,
      trim: true,
      default: '',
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
    fileName: {
      type: String,
      trim: true,
      default: '',
    },
    fileUrl: {
      type: String,
      trim: true,
      default: '',
    },
    fileSize: {
      type: Number,
      default: 0,
    },
    mimeType: {
      type: String,
      trim: true,
      default: '',
    },
    publishedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Creator user is required'],
      index: true,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    publishAt: {
      type: Date,
      default: null,
      index: true,
    },
    expiryAt: {
      type: Date,
      default: null,
      index: true,
    },
    priority: {
      type: String,
      enum: {
        values: PRIORITIES,
        message: '{VALUE} is not a valid notice priority',
      },
      default: 'NORMAL',
      required: [true, 'Notice priority is required'],
      index: true,
    },
    status: {
      type: String,
      enum: {
        values: NOTICE_STATUSES,
        message: '{VALUE} is not a valid notice status',
      },
      default: 'DRAFT',
      required: [true, 'Notice status is required'],
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Static helper: Generate unique sequential KISTNOTICE ID
noticeSchema.statics.generateNoticeId = async function () {
  const NoticeModel = mongoose.models.Notice || this;
  if (mongoose.connection.readyState !== 1) {
    return 'KISTNOTICE00001';
  }
  let unique = false;
  let attempts = 0;
  while (!unique && attempts < 10) {
    attempts++;
    let count = 0;
    try {
      count = await NoticeModel.countDocuments();
    } catch (_) {
      count = 0;
    }
    const num = count + attempts;
    const candidateId = `KISTNOTICE${String(num).padStart(5, '0')}`;
    try {
      const existing = await NoticeModel.findOne({ noticeId: candidateId });
      if (!existing) {
        return candidateId;
      }
    } catch (_) {
      return candidateId;
    }
    const rand = Math.floor(10000 + Math.random() * 90000);
    const fallbackId = `KISTNOTICE${rand}`;
    try {
      const existingFallback = await NoticeModel.findOne({ noticeId: fallbackId });
      if (!existingFallback) {
        return fallbackId;
      }
    } catch (_) {
      return fallbackId;
    }
  }
  return `KISTNOTICE${Date.now().toString().slice(-5)}`;
};

// Pre-save hook: Automatically generate unique sequential KISTNOTICE ID
noticeSchema.pre('save', async function (next) {
  if (!this.noticeId) {
    this.noticeId = await mongoose.model('Notice').generateNoticeId();
  }
  next();
});

// Composite indexes
noticeSchema.index({ status: 1, publishAt: -1 });
noticeSchema.index({ targetType: 1, status: 1 });
noticeSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Notice', noticeSchema);
module.exports.NOTICE_TYPES = NOTICE_TYPES;
module.exports.TARGET_TYPES = TARGET_TYPES;
module.exports.PRIORITIES = PRIORITIES;
module.exports.NOTICE_STATUSES = NOTICE_STATUSES;
