const mongoose = require('mongoose');

const PROJECT_TYPES = [
  'MINI_PROJECT',
  'MAJOR_PROJECT',
  'CAPSTONE',
  'OTHER',
];

const PROJECT_STATUSES = [
  'PLANNED',
  'ONGOING',
  'SUBMITTED',
  'COMPLETED',
  'ARCHIVED',
];

const REVIEW_STATUSES = [
  'PENDING',
  'REVIEWED',
  'APPROVED',
  'NEEDS_REVISION',
];

const projectSchema = new mongoose.Schema(
  {
    projectId: {
      type: String,
      unique: true,
      index: true,
      uppercase: true,
      trim: true,
    },
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: [true, 'Student ID is required'],
      index: true,
    },
    userId: {
      type: String,
      required: [true, 'User ID is required'],
      index: true,
    },
    programId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Program',
      required: [true, 'Program ID is required'],
      index: true,
    },
    branchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Branch',
      required: [true, 'Branch ID is required'],
      index: true,
    },
    academicYearId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicYear',
      required: [true, 'Academic Year ID is required'],
      index: true,
    },
    semesterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Semester',
      required: [true, 'Semester ID is required'],
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Project title is required'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },
    description: {
      type: String,
      required: [true, 'Project description is required'],
      trim: true,
      maxlength: [5000, 'Description cannot exceed 5,000 characters'],
    },
    projectType: {
      type: String,
      enum: PROJECT_TYPES,
      required: [true, 'Project type is required'],
      default: 'MINI_PROJECT',
      index: true,
    },
    technologyStack: {
      type: [String],
      default: [],
    },
    githubUrl: {
      type: String,
      trim: true,
      default: '',
    },
    liveUrl: {
      type: String,
      trim: true,
      default: '',
    },
    documentationReference: {
      type: String,
      trim: true,
      default: '',
    },
    mentorFacultyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Faculty',
      default: null,
      index: true,
    },
    status: {
      type: String,
      enum: PROJECT_STATUSES,
      default: 'PLANNED',
      index: true,
    },
    startDate: {
      type: Date,
      default: null,
    },
    endDate: {
      type: Date,
      default: null,
    },

    // Embedded Mentor Review details
    mentorFeedback: {
      type: String,
      trim: true,
      default: '',
      maxlength: [3000, 'Mentor feedback cannot exceed 3,000 characters'],
    },
    reviewStatus: {
      type: String,
      enum: REVIEW_STATUSES,
      default: 'PENDING',
      index: true,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Faculty',
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    reviewRemarks: {
      type: String,
      trim: true,
      default: '',
    },

    createdBy: {
      type: String,
      default: '',
    },
    updatedBy: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

// Pre-save hook: Automatically generate unique sequential/randomized KISTPROJ ID
projectSchema.pre('save', async function (next) {
  if (!this.projectId) {
    let unique = false;
    let attempts = 0;
    while (!unique && attempts < 10) {
      attempts++;
      const count = await mongoose.model('Project').countDocuments();
      const num = count + attempts;
      const candidateId = `KISTPROJ${String(num).padStart(5, '0')}`;
      const existing = await mongoose.model('Project').findOne({ projectId: candidateId });
      if (!existing) {
        this.projectId = candidateId;
        unique = true;
      } else {
        const rand = Math.floor(10000 + Math.random() * 90000);
        const fallbackId = `KISTPROJ${rand}`;
        const existingFallback = await mongoose.model('Project').findOne({ projectId: fallbackId });
        if (!existingFallback) {
          this.projectId = fallbackId;
          unique = true;
        }
      }
    }
  }
  next();
});

// Indexes for performance and reporting
projectSchema.index({ studentId: 1, status: 1 });
projectSchema.index({ mentorFacultyId: 1, reviewStatus: 1 });
projectSchema.index({ programId: 1, branchId: 1, semesterId: 1 });
projectSchema.index({ createdAt: -1 });

// Soft duplicate prevention for student project in same semester and title
projectSchema.index(
  { studentId: 1, semesterId: 1, projectType: 1, title: 1 },
  { unique: false }
);

module.exports = mongoose.model('Project', projectSchema);
module.exports.PROJECT_TYPES = PROJECT_TYPES;
module.exports.PROJECT_STATUSES = PROJECT_STATUSES;
module.exports.REVIEW_STATUSES = REVIEW_STATUSES;
