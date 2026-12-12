const mongoose = require('mongoose');

const INTERNSHIP_TYPES = [
  'SUMMER',
  'WINTER',
  'ACADEMIC',
  'INDUSTRIAL',
  'RESEARCH',
  'OTHER',
];

const INTERNSHIP_STATUSES = [
  'PLANNED',
  'ONGOING',
  'COMPLETED',
  'ARCHIVED',
];

const VERIFICATION_STATUSES = [
  'PENDING',
  'VERIFIED',
  'REJECTED',
];

const internshipSchema = new mongoose.Schema(
  {
    internshipId: {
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
    companyName: {
      type: String,
      required: [true, 'Company name is required'],
      trim: true,
      maxlength: [200, 'Company name cannot exceed 200 characters'],
      index: true,
    },
    companyWebsite: {
      type: String,
      trim: true,
      default: '',
    },
    role: {
      type: String,
      required: [true, 'Internship role is required'],
      trim: true,
      maxlength: [150, 'Role cannot exceed 150 characters'],
    },
    domain: {
      type: String,
      required: [true, 'Domain is required'],
      trim: true,
      maxlength: [150, 'Domain cannot exceed 150 characters'],
    },
    location: {
      type: String,
      trim: true,
      default: '',
      maxlength: [200, 'Location cannot exceed 200 characters'],
    },
    internshipType: {
      type: String,
      enum: INTERNSHIP_TYPES,
      required: [true, 'Internship type is required'],
      default: 'SUMMER',
      index: true,
    },
    startDate: {
      type: Date,
      required: [true, 'Start date is required'],
      index: true,
    },
    endDate: {
      type: Date,
      required: [true, 'End date is required'],
      index: true,
    },
    duration: {
      type: String,
      trim: true,
      default: '',
    },
    mentorName: {
      type: String,
      trim: true,
      default: '',
      maxlength: [120, 'Industry mentor name cannot exceed 120 characters'],
    },
    mentorFacultyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Faculty',
      default: null,
      index: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: [5000, 'Description cannot exceed 5000 characters'],
    },
    certificateReference: {
      type: String,
      trim: true,
      default: '',
    },
    offerLetterReference: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: INTERNSHIP_STATUSES,
      default: 'PLANNED',
      index: true,
    },
    verificationStatus: {
      type: String,
      enum: VERIFICATION_STATUSES,
      default: 'PENDING',
      index: true,
    },
    verificationRemarks: {
      type: String,
      trim: true,
      default: '',
      maxlength: [2000, 'Verification remarks cannot exceed 2000 characters'],
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    verifiedAt: {
      type: Date,
      default: null,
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

// Pre-save hook: Automatically generate unique sequential KISTINT ID
internshipSchema.pre('save', async function (next) {
  if (!this.internshipId) {
    let unique = false;
    let attempts = 0;
    while (!unique && attempts < 10) {
      attempts++;
      const count = await mongoose.model('Internship').countDocuments();
      const num = count + attempts;
      const candidateId = `KISTINT${String(num).padStart(5, '0')}`;
      const existing = await mongoose.model('Internship').findOne({ internshipId: candidateId });
      if (!existing) {
        this.internshipId = candidateId;
        unique = true;
      } else {
        const rand = Math.floor(10000 + Math.random() * 90000);
        const fallbackId = `KISTINT${rand}`;
        const existingFallback = await mongoose.model('Internship').findOne({ internshipId: fallbackId });
        if (!existingFallback) {
          this.internshipId = fallbackId;
          unique = true;
        }
      }
    }
  }
  next();
});

// Indexes for performance and reporting
internshipSchema.index({ studentId: 1, status: 1 });
internshipSchema.index({ mentorFacultyId: 1, verificationStatus: 1 });
internshipSchema.index({ programId: 1, branchId: 1, semesterId: 1 });
internshipSchema.index({ companyName: 1, internshipType: 1 });
internshipSchema.index({ startDate: 1, endDate: 1 });
internshipSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Internship', internshipSchema);
module.exports.INTERNSHIP_TYPES = INTERNSHIP_TYPES;
module.exports.INTERNSHIP_STATUSES = INTERNSHIP_STATUSES;
module.exports.VERIFICATION_STATUSES = VERIFICATION_STATUSES;
