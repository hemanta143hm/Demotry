const mongoose = require('mongoose');

/**
 * Konark Institute of Science and Technology (KIST)
 * Student Model - Phase 2 Academic Admission System
 * BPUT Affiliated Engineering College
 */
const studentSchema = new mongoose.Schema(
  {
    // Link to User Authentication Record
    userId: {
      type: String,
      required: [true, 'Linked User ID is required'],
      unique: true,
      trim: true,
      index: true,
    },

    // Institutional Identification
    studentId: {
      type: String,
      required: [true, 'Student ID is required'],
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
    },

    admissionNumber: {
      type: String,
      trim: true,
      default: '',
    },

    universityRegistrationNumber: {
      type: String,
      trim: true,
      default: '',
    },

    rollNumber: {
      type: String,
      trim: true,
      default: '',
    },

    // Personal Information
    name: {
      type: String,
      required: [true, 'Student full name is required'],
      trim: true,
    },

    email: {
      type: String,
      required: [true, 'Student email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address'],
      index: true,
    },

    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
    },

    alternatePhone: {
      type: String,
      trim: true,
      default: '',
    },

    profilePhoto: {
      type: String,
      default: '',
    },

    dateOfBirth: {
      type: Date,
      default: null,
    },

    gender: {
      type: String,
      enum: ['MALE', 'FEMALE', 'OTHER'],
      default: 'MALE',
    },

    bloodGroup: {
      type: String,
      trim: true,
      default: '',
    },

    nationality: {
      type: String,
      trim: true,
      default: 'Indian',
    },

    category: {
      type: String,
      enum: ['GEN', 'OBC', 'SC', 'ST', 'EWS', 'OTHER'],
      default: 'GEN',
    },

    // Residential Address
    address: {
      type: String,
      trim: true,
      default: '',
    },

    city: {
      type: String,
      trim: true,
      default: '',
    },

    district: {
      type: String,
      trim: true,
      default: '',
    },

    state: {
      type: String,
      trim: true,
      default: 'Odisha',
    },

    pincode: {
      type: String,
      trim: true,
      default: '',
    },

    // Guardian Information
    fatherName: {
      type: String,
      trim: true,
      default: '',
    },

    motherName: {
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

    guardianEmail: {
      type: String,
      trim: true,
      default: '',
    },

    guardianOccupation: {
      type: String,
      trim: true,
      default: '',
    },

    // Academic Information
    program: {
      type: String,
      required: [true, 'Program is required'],
      default: 'B.Tech',
      trim: true,
    },

    branch: {
      type: String,
      required: [true, 'Branch is required'],
      trim: true,
    },

    department: {
      type: String,
      trim: true,
      default: '',
    },

    // Phase 4 Academic Hierarchy References (Optional for backward compatibility)
    programId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Program',
      default: null,
    },

    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
    },

    branchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Branch',
      default: null,
    },

    // Phase 5 Academic Year & Semester References (Optional for backward compatibility)
    academicYearId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicYear',
      default: null,
    },

    semesterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Semester',
      default: null,
    },

    university: {
      type: String,
      trim: true,
      default: 'Biju Patnaik University of Technology (BPUT)',
    },

    admissionYear: {
      type: Number,
      required: [true, 'Admission year is required'],
      default: () => new Date().getFullYear(),
    },

    batch: {
      type: String,
      required: [true, 'Batch is required'],
      trim: true,
    },

    admissionDate: {
      type: Date,
      default: Date.now,
    },

    currentYear: {
      type: Number,
      min: 1,
      max: 4,
      default: 1,
    },

    currentSemester: {
      type: Number,
      min: 1,
      max: 8,
      required: [true, 'Current semester (1-8) is required'],
      default: 1,
    },

    section: {
      type: String,
      trim: true,
      default: 'A',
    },

    studentStatus: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE', 'SUSPENDED', 'GRADUATED', 'TRANSFERRED'],
      default: 'ACTIVE',
      index: true,
    },

    // Documents (Metadata / file URLs)
    documents: {
      photo: { type: String, default: '' },
      identityDocument: { type: String, default: '' },
      admissionDocument: { type: String, default: '' },
      otherDocument: { type: String, default: '' },
    },

    // Top-level document compatibility
    photo: { type: String, default: '' },
    identityDocument: { type: String, default: '' },
    admissionDocument: { type: String, default: '' },
    otherDocument: { type: String, default: '' },

    // System Status
    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE', 'SUSPENDED', 'GRADUATED', 'TRANSFERRED'],
      default: 'ACTIVE',
      index: true,
    },

    createdBy: {
      type: String,
      default: 'SYSTEM',
    },

    updatedBy: {
      type: String,
      default: 'SYSTEM',
    },
  },
  {
    timestamps: true, // Automatically manages createdAt and updatedAt
  }
);

// Helpful index combinations for quick search & filtering
studentSchema.index({ name: 'text', studentId: 'text', rollNumber: 'text', email: 'text' });
studentSchema.index({ program: 1, branch: 1, currentSemester: 1, batch: 1 });

/**
 * Safe representation of Student profile
 */
studentSchema.methods.toSafeObject = function () {
  const obj = this.toObject();
  return obj;
};

module.exports = mongoose.model('Student', studentSchema);
