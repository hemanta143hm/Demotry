const mongoose = require('mongoose');

const MATERIAL_TYPES = [
  'PDF',
  'DOCUMENT',
  'PRESENTATION',
  'VIDEO',
  'LINK',
  'NOTES',
  'QUESTION_BANK',
  'OTHER',
];

const VISIBILITY_OPTIONS = ['PUBLISHED', 'DRAFT', 'ARCHIVED'];

const studyMaterialSchema = new mongoose.Schema(
  {
    materialId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    materialType: {
      type: String,
      enum: MATERIAL_TYPES,
      default: 'PDF',
      required: true,
      index: true,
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
    storageReference: {
      type: String,
      trim: true,
      default: '',
    },
    storageProvider: {
      type: String,
      enum: ['firebase', 'local', 'external', 'LOCAL_TERMUX_STORAGE', 'REMOTE_TERMUX_STORAGE', 'termux'],
      default: 'REMOTE_TERMUX_STORAGE',
    },
    storagePath: {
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
    programId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Program',
      required: true,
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
      required: true,
      index: true,
    },
    academicYearId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicYear',
      required: true,
      index: true,
    },
    semesterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Semester',
      required: true,
      index: true,
    },
    subjectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subject',
      required: true,
      index: true,
    },
    facultyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Faculty',
      required: true,
      index: true,
    },
    assignmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TeachingAssignment',
      index: true,
    },
    unitId: {
      type: String,
      trim: true,
      default: '',
    },
    visibility: {
      type: String,
      enum: VISIBILITY_OPTIONS,
      default: 'PUBLISHED',
      index: true,
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE'],
      default: 'ACTIVE',
      index: true,
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for common academic queries
studyMaterialSchema.index({ subjectId: 1, visibility: 1, status: 1 });
studyMaterialSchema.index({ facultyId: 1, status: 1 });
studyMaterialSchema.index({ programId: 1, branchId: 1, semesterId: 1, visibility: 1 });

module.exports = mongoose.model('StudyMaterial', studyMaterialSchema);
module.exports.MATERIAL_TYPES = MATERIAL_TYPES;
module.exports.VISIBILITY_OPTIONS = VISIBILITY_OPTIONS;
