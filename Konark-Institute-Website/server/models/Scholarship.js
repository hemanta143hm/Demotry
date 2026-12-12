const mongoose = require('mongoose');

/**
 * Konark Institute of Science and Technology (KIST)
 * Scholarship Model — Phase 15 Scholarship Management
 */

const SCHOLARSHIP_CATEGORIES = [
  'MERIT',
  'NEED_BASED',
  'GOVERNMENT',
  'INSTITUTIONAL',
  'SPORTS',
  'OTHER',
];

const SCHOLARSHIP_STATUSES = ['ACTIVE', 'CLOSED', 'ARCHIVED'];

const scholarshipSchema = new mongoose.Schema(
  {
    scholarshipId: {
      type: String,
      required: [true, 'Scholarship ID is required'],
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Scholarship name is required'],
      trim: true,
      index: true,
    },
    provider: {
      type: String,
      required: [true, 'Scholarship provider is required'],
      trim: true,
      index: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    eligibility: {
      type: String,
      trim: true,
      default: '',
    },
    category: {
      type: String,
      enum: {
        values: SCHOLARSHIP_CATEGORIES,
        message: '{VALUE} is not a valid scholarship category',
      },
      default: 'MERIT',
      index: true,
    },
    amount: {
      type: Number,
      required: [true, 'Scholarship amount is required'],
      min: [0, 'Amount cannot be negative'],
    },
    deadline: {
      type: Date,
      required: [true, 'Application deadline is required'],
      index: true,
    },
    requiredDocuments: {
      type: [String],
      default: ['Academic Marksheet', 'Income Certificate', 'Aadhaar Card'],
    },
    status: {
      type: String,
      enum: {
        values: SCHOLARSHIP_STATUSES,
        message: '{VALUE} is not a valid status',
      },
      default: 'ACTIVE',
      index: true,
    },
    createdBy: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

scholarshipSchema.index({ status: 1, deadline: 1 });
scholarshipSchema.index({ name: 'text', provider: 'text' });

/**
 * Generate sequential unique scholarship ID e.g. KISTSCH00001
 */
scholarshipSchema.statics.generateScholarshipId = async function () {
  const ScholModel = mongoose.models.Scholarship || this;
  if (mongoose.connection.readyState !== 1) {
    const rand = Math.floor(10000 + Math.random() * 90000);
    return `KISTSCH${rand}`;
  }

  let unique = false;
  let attempts = 0;
  while (!unique && attempts < 15) {
    attempts++;
    let count = 0;
    try {
      count = await ScholModel.countDocuments();
    } catch (_) {
      count = 0;
    }
    const num = count + attempts;
    const padded = String(num).padStart(5, '0');
    const candidateId = `KISTSCH${padded}`;
    const exists = await ScholModel.exists({ scholarshipId: candidateId });
    if (!exists) {
      return candidateId;
    }
  }
  const rand = Math.floor(10000 + Math.random() * 90000);
  return `KISTSCH${rand}`;
};

const Scholarship =
  mongoose.models.Scholarship || mongoose.model('Scholarship', scholarshipSchema);

module.exports = Scholarship;
