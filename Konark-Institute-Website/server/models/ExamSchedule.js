const mongoose = require('mongoose');

/**
 * Konark Institute of Science and Technology (KIST)
 * Exam Schedule Model - Phase 10
 * Represents an individual scheduled examination slot for a specific Subject, Date, Time & Room
 */
const examScheduleSchema = new mongoose.Schema(
  {
    // Institutional Schedule ID (e.g. KISTSCHD00001)
    scheduleId: {
      type: String,
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
      default: function () {
        const rand = Math.floor(10000 + Math.random() * 90000);
        return `KISTSCHD${String(rand).padStart(5, '0')}`;
      },
    },

    // Reference to the Examination Cycle
    examination: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Examination',
      index: true,
    },

    examinationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Examination',
      index: true,
    },

    // Academic Structure References
    program: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Program',
      index: true,
    },

    programId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Program',
      index: true,
    },

    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
      index: true,
    },

    branch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Branch',
      index: true,
    },

    branchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Branch',
      index: true,
    },

    academicYear: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicYear',
      index: true,
    },

    academicYearId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicYear',
      index: true,
    },

    semester: {
      type: mongoose.Schema.Types.Mixed,
      index: true,
    },

    semesterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Semester',
      index: true,
    },

    // Subject Reference
    subject: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subject',
      index: true,
    },

    subjectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subject',
      index: true,
    },

    // Section (e.g. "ALL", "A", "B")
    section: {
      type: String,
      trim: true,
      uppercase: true,
      default: 'ALL',
    },

    // Schedule Date (normalized to midnight UTC for clean date comparisons)
    examDate: {
      type: Date,
      required: [true, 'Exam Date is required'],
      index: true,
    },

    // Time slots (24-hour format "HH:mm" e.g. "09:00", "12:00")
    startTime: {
      type: String,
      required: [true, 'Start Time is required'],
      match: [/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/, 'startTime must match HH:mm format'],
      trim: true,
    },

    endTime: {
      type: String,
      required: [true, 'End Time is required'],
      match: [/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/, 'endTime must match HH:mm format'],
      trim: true,
    },

    reportingTime: {
      type: String,
      trim: true,
      default: '',
    },

    // Room Allocation
    room: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ExamRoom',
      index: true,
    },

    roomId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ExamRoom',
      index: true,
    },

    roomName: {
      type: String,
      trim: true,
      default: 'Exam Hall',
    },

    // Exam Mode
    examMode: {
      type: String,
      enum: ['OFFLINE', 'ONLINE', 'HYBRID'],
      default: 'OFFLINE',
    },

    // Student / Invigilator Instructions
    instructions: {
      type: String,
      trim: true,
      default: '',
    },

    // Schedule Status
    status: {
      type: String,
      enum: ['DRAFT', 'PUBLISHED', 'COMPLETED', 'CANCELLED'],
      default: 'DRAFT',
      index: true,
    },

    // Audit Fields
    createdBy: {
      type: String,
      default: 'OWNER',
      trim: true,
    },

    updatedBy: {
      type: String,
      default: 'OWNER',
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

examScheduleSchema.pre('validate', function (next) {
  if (this.examination && !this.examinationId) this.examinationId = this.examination;
  if (this.examinationId && !this.examination) this.examination = this.examinationId;
  if (this.subject && !this.subjectId) this.subjectId = this.subject;
  if (this.subjectId && !this.subject) this.subject = this.subjectId;
  if (this.program && !this.programId) this.programId = this.program;
  if (this.programId && !this.program) this.program = this.programId;
  if (this.branch && !this.branchId) this.branchId = this.branch;
  if (this.branchId && !this.branch) this.branch = this.branchId;
  if (this.academicYear && !this.academicYearId) this.academicYearId = this.academicYear;
  if (this.academicYearId && !this.academicYear) this.academicYear = this.academicYearId;
  if (this.room && !this.roomId) this.roomId = this.room;
  if (this.roomId && !this.room) this.room = this.roomId;
  if (!this.roomName) this.roomName = 'Exam Hall';
  if (!this.scheduleId) this.scheduleId = this.constructor.generateScheduleId();
  if (typeof next === 'function') next();
});

// Compound indexes for conflict detection and timetable lookups
examScheduleSchema.index(
  { examination: 1, subject: 1, branch: 1, section: 1 },
  { unique: true, name: 'idx_sched_unique_exam_subject_branch_sec' }
);
examScheduleSchema.index(
  { roomId: 1, examDate: 1, status: 1 },
  { name: 'idx_sched_room_date_status' }
);
examScheduleSchema.index(
  { examinationId: 1, subjectId: 1, branchId: 1, semesterId: 1, section: 1 },
  { name: 'idx_sched_subject_dup_check' }
);
examScheduleSchema.index(
  { programId: 1, branchId: 1, semesterId: 1, examDate: 1 },
  { name: 'idx_sched_student_view' }
);

/**
 * Static generator for continuous, unique institutional Schedule IDs (KISTSCHD00001)
 */
examScheduleSchema.statics.generateScheduleId = function () {
  const rand = Math.floor(10000 + Math.random() * 90000);
  return `KISTSCHD${String(rand).padStart(5, '0')}`;
};

/**
 * Safe client serialization without internal Mongoose fields
 */
examScheduleSchema.methods.toSafeObject = function () {
  const obj = this.toObject();
  delete obj.__v;
  return obj;
};

module.exports = mongoose.model('ExamSchedule', examScheduleSchema);
