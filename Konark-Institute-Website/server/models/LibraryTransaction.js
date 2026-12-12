const mongoose = require('mongoose');

/**
 * Konark Institute of Science and Technology (KIST)
 * LibraryTransaction Model — Phase 15 Library Management
 */

const TRANSACTION_STATUSES = ['ISSUED', 'RETURNED', 'OVERDUE', 'LOST', 'CANCELLED'];

const libraryTransactionSchema = new mongoose.Schema(
  {
    transactionId: {
      type: String,
      required: [true, 'Transaction ID is required'],
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
    },
    bookId: {
      type: String,
      required: [true, 'Book ID is required'],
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
    issueDate: {
      type: Date,
      default: Date.now,
      index: true,
    },
    dueDate: {
      type: Date,
      required: [true, 'Due date is required'],
      index: true,
    },
    returnDate: {
      type: Date,
      default: null,
    },
    renewalCount: {
      type: Number,
      default: 0,
      min: [0, 'Renewal count cannot be negative'],
    },
    fineAmount: {
      type: Number,
      default: 0,
      min: [0, 'Fine amount cannot be negative'],
    },
    finePaid: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: {
        values: TRANSACTION_STATUSES,
        message: '{VALUE} is not a valid transaction status',
      },
      default: 'ISSUED',
      index: true,
    },
    issuedBy: {
      type: String,
      required: [true, 'Issued by authority ID is required'],
      trim: true,
    },
    returnedTo: {
      type: String,
      trim: true,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

libraryTransactionSchema.index({ userId: 1, status: 1 });
libraryTransactionSchema.index({ bookId: 1, status: 1 });
libraryTransactionSchema.index({ dueDate: 1, status: 1 });

/**
 * Generate sequential unique transaction ID e.g. KISTLTX00001
 */
libraryTransactionSchema.statics.generateTransactionId = async function () {
  const TxnModel = mongoose.models.LibraryTransaction || this;
  if (mongoose.connection.readyState !== 1) {
    const rand = Math.floor(10000 + Math.random() * 90000);
    return `KISTLTX${rand}`;
  }

  let unique = false;
  let attempts = 0;
  while (!unique && attempts < 15) {
    attempts++;
    let count = 0;
    try {
      count = await TxnModel.countDocuments();
    } catch (_) {
      count = 0;
    }
    const num = count + attempts;
    const padded = String(num).padStart(5, '0');
    const candidateId = `KISTLTX${padded}`;
    const exists = await TxnModel.exists({ transactionId: candidateId });
    if (!exists) {
      return candidateId;
    }
  }
  const rand = Math.floor(10000 + Math.random() * 90000);
  return `KISTLTX${rand}`;
};

const LibraryTransaction =
  mongoose.models.LibraryTransaction ||
  mongoose.model('LibraryTransaction', libraryTransactionSchema);

module.exports = LibraryTransaction;
