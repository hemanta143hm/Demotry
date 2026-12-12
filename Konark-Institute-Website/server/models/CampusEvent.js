const mongoose = require('mongoose');

/**
 * Konark Institute of Science and Technology (KIST)
 * CampusEvent Model — Phase 15 Campus Life & Events
 */

const EVENT_CATEGORIES = [
  'TECHNICAL',
  'CULTURAL',
  'SPORTS',
  'WORKSHOP',
  'SEMINAR',
  'ORIENTATION',
  'OTHER',
];

const EVENT_STATUSES = ['UPCOMING', 'ACTIVE', 'COMPLETED', 'CANCELLED'];

const campusEventSchema = new mongoose.Schema(
  {
    eventId: {
      type: String,
      required: [true, 'Event ID is required'],
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Event title is required'],
      trim: true,
      index: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    category: {
      type: String,
      enum: {
        values: EVENT_CATEGORIES,
        message: '{VALUE} is not a valid event category',
      },
      default: 'TECHNICAL',
      index: true,
    },
    organizer: {
      type: String,
      trim: true,
      default: 'KIST College',
    },
    venue: {
      type: String,
      required: [true, 'Venue is required'],
      trim: true,
    },
    startDate: {
      type: Date,
      required: [true, 'Start date is required'],
      index: true,
    },
    endDate: {
      type: Date,
      required: [true, 'End date is required'],
    },
    registrationDeadline: {
      type: Date,
      required: [true, 'Registration deadline is required'],
      index: true,
    },
    capacity: {
      type: Number,
      default: 100,
      min: [1, 'Capacity must be at least 1'],
    },
    registeredCount: {
      type: Number,
      default: 0,
      min: [0, 'Registered count cannot be negative'],
    },
    image: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: {
        values: EVENT_STATUSES,
        message: '{VALUE} is not a valid status',
      },
      default: 'UPCOMING',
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

campusEventSchema.index({ status: 1, startDate: 1 });
campusEventSchema.index({ title: 'text', description: 'text' });

/**
 * Generate sequential unique event ID e.g. KISTEVT00001
 */
campusEventSchema.statics.generateEventId = async function () {
  const EventModel = mongoose.models.CampusEvent || this;
  if (mongoose.connection.readyState !== 1) {
    const rand = Math.floor(10000 + Math.random() * 90000);
    return `KISTEVT${rand}`;
  }

  let unique = false;
  let attempts = 0;
  while (!unique && attempts < 15) {
    attempts++;
    let count = 0;
    try {
      count = await EventModel.countDocuments();
    } catch (_) {
      count = 0;
    }
    const num = count + attempts;
    const padded = String(num).padStart(5, '0');
    const candidateId = `KISTEVT${padded}`;
    const exists = await EventModel.exists({ eventId: candidateId });
    if (!exists) {
      return candidateId;
    }
  }
  const rand = Math.floor(10000 + Math.random() * 90000);
  return `KISTEVT${rand}`;
};

const CampusEvent =
  mongoose.models.CampusEvent || mongoose.model('CampusEvent', campusEventSchema);

module.exports = CampusEvent;
