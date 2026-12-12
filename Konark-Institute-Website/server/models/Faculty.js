const mongoose = require('mongoose');

/**
 * Konark Institute of Science and Technology (KIST)
 * Faculty Model - Phase 3 Faculty Admission & Management System
 */
const facultySchema = new mongoose.Schema(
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
    facultyId: {
      type: String,
      required: [true, 'Faculty ID is required'],
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
    },

    employeeId: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },

    // Personal Information
    name: {
      type: String,
      required: [true, 'Faculty full name is required'],
      trim: true,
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
      enum: {
        values: ['MALE', 'FEMALE', 'OTHER'],
        message: '{VALUE} is not a valid gender option',
      },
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

    // Contact Information
    email: {
      type: String,
      required: [true, 'Faculty email is required'],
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

    // Professional Information
    designation: {
      type: String,
      required: [true, 'Designation is required'],
      trim: true,
    },

    department: {
      type: String,
      required: [true, 'Department is required'],
      trim: true,
    },

    branch: {
      type: String,
      trim: true,
      default: '',
    },

    // Phase 4 Academic References (Optional for future academic assignment)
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

    // Phase 5 Academic Preparation (For future assignment)
    semesterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Semester',
      default: null,
    },

    qualification: {
      type: String,
      required: [true, 'Highest qualification is required'],
      trim: true,
    },

    specialization: {
      type: String,
      trim: true,
      default: '',
    },

    experience: {
      type: String,
      trim: true,
      default: '',
    },

    previousInstitution: {
      type: String,
      trim: true,
      default: '',
    },

    joiningDate: {
      type: Date,
      default: Date.now,
    },

    employmentType: {
      type: String,
      trim: true,
      default: 'Full Time',
    },

    facultyType: {
      type: String,
      trim: true,
      default: 'Teaching Faculty',
    },

    // Academic Association
    teachingPrograms: {
      type: [String],
      default: ['B.Tech'],
    },

    teachingBranches: {
      type: [String],
      default: [],
    },

    academicYear: {
      type: String,
      trim: true,
      default: '2026-2027',
    },

    // Future-Ready Data Structures (Subjects & Classes assigned in future phases)
    assignedSubjects: {
      type: [String],
      default: [],
    },

    assignedClasses: {
      type: [String],
      default: [],
    },

    // Status
    status: {
      type: String,
      enum: {
        values: ['ACTIVE', 'INACTIVE', 'SUSPENDED', 'RETIRED', 'RESIGNED'],
        message: '{VALUE} is not a valid faculty status',
      },
      default: 'ACTIVE',
      index: true,
    },

    // Audit Metadata
    createdBy: {
      type: String,
      default: 'ADMIN',
    },

    updatedBy: {
      type: String,
      default: 'ADMIN',
    },
  },
  {
    timestamps: true,
  }
);

/**
 * Strips internal and sensitive database keys from JSON responses
 */
facultySchema.methods.toSafeObject = function () {
  const obj = this.toObject();
  delete obj.__v;
  return obj;
};

const Faculty = mongoose.model('Faculty', facultySchema);

module.exports = Faculty;
