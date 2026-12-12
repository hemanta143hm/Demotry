const mongoose = require('mongoose');

/**
 * Konark Institute of Science and Technology (KIST)
 * LibraryBook Model — Phase 15 Library Management
 */

const BOOK_STATUSES = ['AVAILABLE', 'UNAVAILABLE', 'ARCHIVED'];

const libraryBookSchema = new mongoose.Schema(
  {
    bookId: {
      type: String,
      required: [true, 'Book ID is required'],
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
    },
    isbn: {
      type: String,
      required: [true, 'ISBN is required'],
      unique: true,
      trim: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Book title is required'],
      trim: true,
      index: true,
    },
    author: {
      type: String,
      required: [true, 'Author name is required'],
      trim: true,
      index: true,
    },
    publisher: {
      type: String,
      trim: true,
      default: '',
    },
    edition: {
      type: String,
      trim: true,
      default: '1st Edition',
    },
    year: {
      type: Number,
      default: () => new Date().getFullYear(),
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
      index: true,
    },
    language: {
      type: String,
      trim: true,
      default: 'English',
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    coverImage: {
      type: String,
      trim: true,
      default: '',
    },
    totalCopies: {
      type: Number,
      required: [true, 'Total copies count is required'],
      min: [1, 'Total copies must be at least 1'],
      default: 1,
    },
    availableCopies: {
      type: Number,
      required: [true, 'Available copies count is required'],
      min: [0, 'Available copies cannot be negative'],
      default: 1,
    },
    shelfLocation: {
      type: String,
      trim: true,
      default: '',
    },
    rackNumber: {
      type: String,
      trim: true,
      default: '',
    },
    shelfNumber: {
      type: String,
      trim: true,
      default: '',
    },
    location: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: {
        values: BOOK_STATUSES,
        message: '{VALUE} is not a valid book status',
      },
      default: 'AVAILABLE',
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Search indexes for title, author, isbn, publisher, category
libraryBookSchema.index({ title: 'text', author: 'text', isbn: 'text', category: 'text' });
libraryBookSchema.index({ category: 1, status: 1 });

/**
 * Generate sequential unique book ID e.g. KISTBK00001
 */
libraryBookSchema.statics.generateBookId = async function () {
  const BookModel = mongoose.models.LibraryBook || this;
  if (mongoose.connection.readyState !== 1) {
    const rand = Math.floor(10000 + Math.random() * 90000);
    return `KISTBK${rand}`;
  }

  let unique = false;
  let attempts = 0;
  while (!unique && attempts < 15) {
    attempts++;
    let count = 0;
    try {
      count = await BookModel.countDocuments();
    } catch (_) {
      count = 0;
    }
    const num = count + attempts;
    const padded = String(num).padStart(5, '0');
    const candidateId = `KISTBK${padded}`;
    const exists = await BookModel.exists({ bookId: candidateId });
    if (!exists) {
      return candidateId;
    }
  }
  const rand = Math.floor(10000 + Math.random() * 90000);
  return `KISTBK${rand}`;
};

const LibraryBook = mongoose.models.LibraryBook || mongoose.model('LibraryBook', libraryBookSchema);

module.exports = LibraryBook;
