const mongoose = require('mongoose');

/**
 * Konark Institute of Science and Technology (KIST)
 * Department Model - Phase 4 Academic Program / Department / Branch Management
 */
const departmentSchema = new mongoose.Schema(
  {
    // Department Identification
    departmentId: {
      type: String,
      required: [true, 'Department ID is required'],
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
    },

    name: {
      type: String,
      required: [true, 'Department name is required'],
      unique: true,
      trim: true,
    },

    shortName: {
      type: String,
      required: [true, 'Department short name is required'],
      trim: true,
      uppercase: true,
    },

    description: {
      type: String,
      trim: true,
      default: '',
    },

    // Associated Programs (A department may serve one or more programs, e.g. B.Tech, M.Tech)
    programIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Program',
      },
    ],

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

departmentSchema.index({ name: 'text', shortName: 'text', departmentId: 'text' });

module.exports = mongoose.model('Department', departmentSchema);
