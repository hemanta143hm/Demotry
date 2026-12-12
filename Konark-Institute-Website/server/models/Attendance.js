const mongoose = require('mongoose');
const {
  ATTENDANCE_STATUS_VALUES,
  SESSION_STATUS_VALUES,
  normalizeAttendanceDate,
} = require('../config/attendanceConfig');

/**
 * Konark Institute of Science and Technology (KIST)
 * Attendance Model - Phase 9
 * "ONE ATTENDANCE RECORD = ONE STUDENT + ONE CLASS + ONE SUBJECT + ONE DATE"
 * BPUT Affiliated Engineering College
 */
const attendanceSchema = new mongoose.Schema(
  {
    // Institutional Attendance ID (e.g., KISTATT00000001)
    attendanceId: {
      type: String,
      required: [true, 'Attendance ID is required'],
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
    },

    // 1. Student Identity Link
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: [true, 'Student reference is required'],
      index: true,
    },

    // Student Authentication User ID (denormalized for fast JWT lookups)
    userId: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },

    // 2. Faculty / Teaching Assignment Links
    facultyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Faculty',
      required: [true, 'Faculty reference is required'],
      index: true,
    },

    assignmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TeachingAssignment',
      required: [true, 'Teaching assignment reference is required'],
      index: true,
    },

    // 3. Academic Structure Links
    programId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Program',
      required: [true, 'Program reference is required'],
      index: true,
    },

    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
      index: true,
    },

    branchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Branch',
      required: [true, 'Branch reference is required'],
      index: true,
    },

    academicYearId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicYear',
      required: [true, 'Academic Year reference is required'],
      index: true,
    },

    semesterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Semester',
      required: [true, 'Semester reference is required'],
      index: true,
    },

    subjectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subject',
      required: [true, 'Subject reference is required'],
      index: true,
    },

    // Class Section (e.g., 'A', 'B')
    section: {
      type: String,
      required: [true, 'Section is required'],
      trim: true,
      uppercase: true,
      index: true,
    },

    // Normalized Attendance Date (midnight UTC YYYY-MM-DD)
    attendanceDate: {
      type: Date,
      required: [true, 'Attendance date is required'],
      set: (val) => normalizeAttendanceDate(val),
      index: true,
    },

    // Attendance Status
    status: {
      type: String,
      enum: {
        values: ATTENDANCE_STATUS_VALUES,
        message: '{VALUE} is not a valid attendance status',
      },
      default: 'PRESENT',
      index: true,
    },

    // Optional Remarks/Notes (e.g., "Medical certificate provided")
    remarks: {
      type: String,
      trim: true,
      maxlength: [500, 'Remarks cannot exceed 500 characters'],
      default: '',
    },

    // Lock Status for Controlled Session Management
    sessionStatus: {
      type: String,
      enum: {
        values: SESSION_STATUS_VALUES,
        message: '{VALUE} is not a valid session status',
      },
      default: 'OPEN',
      index: true,
    },

    isLocked: {
      type: Boolean,
      default: false,
      index: true,
    },

    // Audit Trail Information
    markedAt: {
      type: Date,
      default: Date.now,
    },

    markedBy: {
      type: String,
      default: 'FACULTY',
      trim: true,
    },

    updatedBy: {
      type: String,
      default: '',
      trim: true,
    },

    correctionReason: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

/**
 * Pre-save middleware to guarantee date normalization and section formatting.
 */
attendanceSchema.pre('validate', function () {
  if (this.attendanceDate) {
    this.attendanceDate = normalizeAttendanceDate(this.attendanceDate);
  }
  if (this.section) {
    this.section = this.section.trim().toUpperCase();
  }
});

/**
 * CRITICAL COMPOUND UNIQUE STRATEGY
 * Enforces: Same Student + Same Subject + Same Section + Same Academic Year + Same Semester + Same Date
 */
attendanceSchema.index(
  {
    studentId: 1,
    subjectId: 1,
    section: 1,
    academicYearId: 1,
    semesterId: 1,
    attendanceDate: 1,
  },
  {
    unique: true,
    name: 'unique_student_subject_section_year_sem_date',
  }
);

// Secondary Compound Query Indexes
attendanceSchema.index(
  { facultyId: 1, assignmentId: 1, attendanceDate: 1 },
  { name: 'faculty_assignment_date_idx' }
);

attendanceSchema.index(
  { programId: 1, branchId: 1, semesterId: 1, section: 1, attendanceDate: 1 },
  { name: 'class_roster_date_idx' }
);

attendanceSchema.index(
  { studentId: 1, attendanceDate: -1 },
  { name: 'student_date_history_idx' }
);

/**
 * Static generator for continuous, unique institutional Attendance IDs (KISTATT00000001)
 * @returns {Promise<string>}
 */
attendanceSchema.statics.generateAttendanceId = async function () {
  try {
    if (mongoose.connection.readyState !== 1) {
      const rand = Math.floor(1000 + Math.random() * 9000);
      return `KISTATT${String(Date.now()).slice(-6)}${rand}`;
    }

    const count = await this.countDocuments();
    let candidateNumber = count + 1;
    let candidateId = `KISTATT${String(candidateNumber).padStart(8, '0')}`;

    // Ensure collision check against existing records
    let exists = await this.findOne({ attendanceId: candidateId });
    while (exists) {
      candidateNumber++;
      candidateId = `KISTATT${String(candidateNumber).padStart(8, '0')}`;
      exists = await this.findOne({ attendanceId: candidateId });
    }

    return candidateId;
  } catch (err) {
    // Safe fallback with timestamp entropy if database is offline/mocking
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `KISTATT${String(Date.now()).slice(-6)}${rand}`;
  }
};

/**
 * Strips internal and sensitive metadata before sending to clients
 */
attendanceSchema.methods.toSafeObject = function () {
  const obj = this.toObject();
  delete obj.__v;
  return obj;
};

const Attendance = mongoose.model('Attendance', attendanceSchema);

module.exports = Attendance;
