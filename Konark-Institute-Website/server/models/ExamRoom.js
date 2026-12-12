const mongoose = require('mongoose');

/**
 * Konark Institute of Science and Technology (KIST)
 * Exam Room Model - Phase 10
 * Represents Examination Rooms, Halls, Labs, and Auditoriums
 */
const examRoomSchema = new mongoose.Schema(
  {
    // Institutional Room ID (e.g. KISTROOM00001)
    roomId: {
      type: String,
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
      default: function () {
        const rand = Math.floor(10000 + Math.random() * 90000);
        return `KISTROOM${String(rand).padStart(5, '0')}`;
      },
    },

    // Room Name/Number (e.g. "Room 204", "Newton Exam Hall", "Computing Lab 3")
    roomName: {
      type: String,
      trim: true,
    },

    roomNumber: {
      type: String,
      trim: true,
    },

    // Building / Block (e.g. "Main Academic Block", "Aryabhatta Block", "Mechanical Workshop Block")
    building: {
      type: String,
      required: [true, 'Building name is required'],
      trim: true,
    },

    // Floor (e.g. "Ground Floor", "1st Floor", "2nd Floor")
    floor: {
      type: String,
      trim: true,
      default: 'Ground Floor',
    },

    // Seating Capacity for examination
    capacity: {
      type: Number,
      required: [true, 'Room capacity is required'],
      min: [1, 'Capacity must be at least 1'],
    },

    // Room Type
    roomType: {
      type: String,
      enum: ['CLASSROOM', 'LAB', 'HALL', 'AUDITORIUM', 'OTHER'],
      default: 'CLASSROOM',
      index: true,
    },

    // Facilities (e.g. CCTV, AC, Projector, Network/LAN, Audio System)
    facilities: [
      {
        type: String,
        trim: true,
      },
    ],

    isActive: {
      type: Boolean,
      default: true,
    },

    // Operational Status (Inactive rooms cannot be assigned to new exams)
    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE'],
      default: 'ACTIVE',
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

examRoomSchema.pre('validate', function (next) {
  if (this.roomNumber && !this.roomName) this.roomName = this.roomNumber;
  if (this.roomName && !this.roomNumber) this.roomNumber = this.roomName;
  if (this.isActive !== undefined) {
    this.status = this.isActive ? 'ACTIVE' : 'INACTIVE';
  } else if (this.status !== undefined) {
    this.isActive = this.status === 'ACTIVE';
  }
  if (!this.roomId) this.roomId = this.constructor.generateRoomId();
  if (typeof next === 'function') next();
});

// Indexes
examRoomSchema.index({ status: 1, capacity: -1 }, { name: 'idx_room_status_cap' });

/**
 * Static generator for continuous, unique institutional Room IDs (KISTROOM00001)
 */
examRoomSchema.statics.generateRoomId = function () {
  const rand = Math.floor(10000 + Math.random() * 90000);
  return `KISTROOM${String(rand).padStart(5, '0')}`;
};

/**
 * Safe client serialization without internal Mongoose fields
 */
examRoomSchema.methods.toSafeObject = function () {
  const obj = this.toObject();
  delete obj.__v;
  return obj;
};

module.exports = mongoose.model('ExamRoom', examRoomSchema);
