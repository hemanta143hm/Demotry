const mongoose = require('mongoose');

const ASSIGNMENT_TYPES = [
  'HOMEWORK',
  'LAB',
  'QUIZ',
  'PROJECT',
  'PRESENTATION',
  'CASE_STUDY',
  'OTHER',
];

const ASSIGNMENT_STATUSES = [
  'DRAFT',
  'PUBLISHED',
  'CLOSED',
  'ARCHIVED',
];

const assignmentSchema = new mongoose.Schema(
  {
    assignmentId: {
      type: String,
      unique: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Assignment title is required'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    instructions: {
      type: String,
      trim: true,
      default: '',
    },
    programId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Program',
      required: [true, 'Program ID is required'],
      index: true,
    },
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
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
    teachingAssignmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TeachingAssignment',
      index: true,
    },
    section: {
      type: String,
      required: [true, 'Section is required'],
      trim: true,
      uppercase: true,
      index: true,
    },
    assignmentType: {
      type: String,
      enum: ASSIGNMENT_TYPES,
      default: 'HOMEWORK',
    },
    startDate: {
      type: Date,
      required: [true, 'Start date is required'],
    },
    dueDate: {
      type: Date,
      required: [true, 'Due date is required'],
      index: true,
    },
    maximumMarks: {
      type: Number,
      required: [true, 'Maximum marks is required'],
      min: [0, 'Maximum marks cannot be negative'],
      default: 100,
    },
    allowedFileTypes: {
      type: [String],
      default: ['.pdf', '.doc', '.docx', '.zip', '.txt'],
    },
    maxFileSize: {
      type: Number, // in bytes
      default: 25 * 1024 * 1024, // 25 MB default
    },
    submissionAllowed: {
      type: Boolean,
      default: true,
    },
    lateSubmissionAllowed: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ASSIGNMENT_STATUSES,
      default: 'DRAFT',
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
  }
);

// Auto-generate assignmentId
assignmentSchema.pre('save', async function (next) {
  if (!this.assignmentId) {
    const timestamp = Date.now().toString().slice(-6);
    const random = Math.floor(1000 + Math.random() * 9000);
    this.assignmentId = `ASGN-${timestamp}-${random}`;
  }
  next();
});

// Compound index for academic querying and duplicate detection
assignmentSchema.index(
  { facultyId: 1, subjectId: 1, section: 1, academicYearId: 1, semesterId: 1, title: 1 },
  { unique: true }
);

module.exports = mongoose.model('Assignment', assignmentSchema);
module.exports.ASSIGNMENT_TYPES = ASSIGNMENT_TYPES;
module.exports.ASSIGNMENT_STATUSES = ASSIGNMENT_STATUSES;
