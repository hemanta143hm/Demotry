const mongoose = require('mongoose');

/**
 * Konark Institute of Science and Technology (KIST)
 * AdmissionApplication Model — Phase 20.3 Public Admissions
 *
 * Stores prospective student admission applications submitted without login.
 * Applications are managed exclusively by OWNER / ADMIN.
 * Does NOT automatically create student or user accounts.
 */

const ADMISSION_STATUSES = ['SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED'];

const admissionApplicationSchema = new mongoose.Schema(
  {
    applicationId: {
      type: String,
      required: [true, 'Application ID is required'],
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
    },
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      maxlength: 120,
    },
    email: {
      type: String,
      required: [true, 'Email address is required'],
      trim: true,
      lowercase: true,
      match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,})+$/, 'Please provide a valid email address'],
      index: true,
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
      maxlength: 20,
    },
    dateOfBirth: {
      type: String,
      trim: true,
      default: '',
    },
    gender: {
      type: String,
      enum: ['Male', 'Female', 'Other', ''],
      default: '',
    },
    program: {
      type: String,
      required: [true, 'Program is required (e.g. B.Tech, M.Tech, MBA)'],
      trim: true,
      index: true,
    },
    branch: {
      type: String,
      required: [true, 'Branch or Specialization is required'],
      trim: true,
      index: true,
    },
    tenthPercentage: {
      type: Number,
      min: 0,
      max: 100,
      default: null,
    },
    twelfthPercentage: {
      type: Number,
      min: 0,
      max: 100,
      default: null,
    },
    entranceExam: {
      type: String,
      trim: true,
      default: 'None',
    },
    entranceScore: {
      type: String,
      trim: true,
      default: '',
    },
    guardianName: {
      type: String,
      trim: true,
      default: '',
    },
    guardianPhone: {
      type: String,
      trim: true,
      default: '',
    },
    address: {
      city: { type: String, trim: true, default: '' },
      state: { type: String, trim: true, default: '' },
      pincode: { type: String, trim: true, default: '' },
    },
    status: {
      type: String,
      enum: {
        values: ADMISSION_STATUSES,
        message: '{VALUE} is not a valid admission application status',
      },
      default: 'SUBMITTED',
      index: true,
    },
    adminNotes: {
      type: String,
      trim: true,
      default: '',
    },
    reviewedBy: {
      type: String,
      trim: true,
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    ipAddress: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

admissionApplicationSchema.methods.toSafeObject = function () {
  return {
    id: this._id,
    applicationId: this.applicationId,
    fullName: this.fullName,
    email: this.email,
    phone: this.phone,
    dateOfBirth: this.dateOfBirth,
    gender: this.gender,
    program: this.program,
    branch: this.branch,
    tenthPercentage: this.tenthPercentage,
    twelfthPercentage: this.twelfthPercentage,
    entranceExam: this.entranceExam,
    entranceScore: this.entranceScore,
    guardianName: this.guardianName,
    guardianPhone: this.guardianPhone,
    address: this.address || {},
    status: this.status,
    adminNotes: this.adminNotes,
    reviewedBy: this.reviewedBy,
    reviewedAt: this.reviewedAt,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

module.exports = mongoose.model('AdmissionApplication', admissionApplicationSchema);
