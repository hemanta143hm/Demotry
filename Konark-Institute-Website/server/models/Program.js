const mongoose = require('mongoose');

/**
 * Konark Institute of Science and Technology (KIST)
 * Program Model - Phase 4 Academic Program / Department / Branch Management
 */
const programSchema = new mongoose.Schema(
  {
    // Institutional Identification
    programId: {
      type: String,
      required: [true, 'Program ID is required'],
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
    },

    // Program Names
    name: {
      type: String,
      required: [true, 'Program name is required'],
      unique: true,
      trim: true,
    },

    shortName: {
      type: String,
      required: [true, 'Program short name is required'],
      unique: true,
      trim: true,
      uppercase: true,
    },

    // Academic Level
    level: {
      type: String,
      enum: {
        values: ['UNDERGRADUATE', 'POSTGRADUATE', 'DIPLOMA', 'INTEGRATED', 'OTHER'],
        message: '{VALUE} is not a valid academic level',
      },
      required: [true, 'Program level is required'],
      default: 'UNDERGRADUATE',
    },

    // Duration & Structure
    durationYears: {
      type: Number,
      required: [true, 'Duration in years is required'],
      min: [1, 'Duration must be at least 1 year'],
      max: [6, 'Duration cannot exceed 6 years'],
      default: 4,
    },

    totalSemesters: {
      type: Number,
      required: [true, 'Total semesters count is required'],
      min: [1, 'Total semesters must be at least 1'],
      max: [12, 'Total semesters cannot exceed 12'],
      default: 8,
    },

    university: {
      type: String,
      trim: true,
      default: 'Biju Patnaik University of Technology (BPUT)',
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

programSchema.index({ name: 'text', shortName: 'text', programId: 'text' });

module.exports = mongoose.model('Program', programSchema);
