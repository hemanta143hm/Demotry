const mongoose = require('mongoose');

/**
 * Konark Institute of Science and Technology (KIST)
 * EventRegistration Model — Phase 15 Campus Life & Events
 */

const REGISTRATION_STATUSES = ['REGISTERED', 'ATTENDED', 'CANCELLED'];

const eventRegistrationSchema = new mongoose.Schema(
  {
    registrationId: {
      type: String,
      required: [true, 'Registration ID is required'],
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
    },
    eventId: {
      type: String,
      required: [true, 'Event ID is required'],
      trim: true,
      index: true,
    },
    userId: {
      type: String,
      required: [true, 'User ID is required'],
      trim: true,
      index: true,
    },
    studentId: {
      type: String,
      trim: true,
      default: null,
      index: true,
    },
    facultyId: {
      type: String,
      trim: true,
      default: null,
      index: true,
    },
    role: {
      type: String,
      enum: ['STUDENT', 'TEACHER', 'OWNER'],
      default: 'STUDENT',
    },
    status: {
      type: String,
      enum: {
        values: REGISTRATION_STATUSES,
        message: '{VALUE} is not a valid status',
      },
      default: 'REGISTERED',
      index: true,
    },
    registeredAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate registrations for same user and event
eventRegistrationSchema.index({ eventId: 1, userId: 1 }, { unique: true });
eventRegistrationSchema.index({ userId: 1, status: 1 });

/**
 * Generate sequential unique registration ID e.g. KISTREG00001
 */
eventRegistrationSchema.statics.generateRegistrationId = async function () {
  const RegModel = mongoose.models.EventRegistration || this;
  if (mongoose.connection.readyState !== 1) {
    const rand = Math.floor(10000 + Math.random() * 90000);
    return `KISTREG${rand}`;
  }

  let unique = false;
  let attempts = 0;
  while (!unique && attempts < 15) {
    attempts++;
    let count = 0;
    try {
      count = await RegModel.countDocuments();
    } catch (_) {
      count = 0;
    }
    const num = count + attempts;
    const padded = String(num).padStart(5, '0');
    const candidateId = `KISTREG${padded}`;
    const exists = await RegModel.exists({ registrationId: candidateId });
    if (!exists) {
      return candidateId;
    }
  }
  const rand = Math.floor(10000 + Math.random() * 90000);
  return `KISTREG${rand}`;
};

const EventRegistration =
  mongoose.models.EventRegistration ||
  mongoose.model('EventRegistration', eventRegistrationSchema);

module.exports = EventRegistration;
