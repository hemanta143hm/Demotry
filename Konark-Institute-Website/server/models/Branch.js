const mongoose = require('mongoose');

/**
 * Konark Institute of Science and Technology (KIST)
 * Branch Model - Phase 4 Academic Program / Department / Branch Management
 */
const branchSchema = new mongoose.Schema(
  {
    // Institutional Identification
    branchId: {
      type: String,
      required: [true, 'Branch ID is required'],
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
    },

    name: {
      type: String,
      required: [true, 'Branch name is required'],
      trim: true,
    },

    shortName: {
      type: String,
      required: [true, 'Branch short name is required'],
      trim: true,
    },

    code: {
      type: String,
      required: [true, 'Branch code is required'],
      trim: true,
      uppercase: true,
      index: true,
    },

    // Relational Hierarchy References
    programId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Program',
      required: [true, 'Associated Program is required'],
      index: true,
    },

    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: [true, 'Associated Department is required'],
      index: true,
    },

    description: {
      type: String,
      trim: true,
      default: '',
    },

    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE'],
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
    timestamps: true,
  }
);

// Ensure branch code is unique per program
branchSchema.index({ programId: 1, code: 1 }, { unique: true });
branchSchema.index({ name: 'text', code: 'text', branchId: 'text' });

module.exports = mongoose.model('Branch', branchSchema);
