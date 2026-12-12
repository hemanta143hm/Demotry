const LibraryBook = require('../models/LibraryBook');
const LibraryTransaction = require('../models/LibraryTransaction');
const Student = require('../models/Student');
const Faculty = require('../models/Faculty');
const User = require('../models/User');
const libraryConfig = require('../config/libraryConfig');
const { validateBookInput, validateIssueInput } = require('../validators/libraryValidator');
const { createSingleNotification } = require('../services/notificationService');

/**
 * GET /api/library/books
 * Search and filter catalog with pagination
 * Access: Public to authenticated users (STUDENT, TEACHER, OWNER)
 */
exports.getBooks = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 12));
    const skip = (page - 1) * limit;

    const { search, category, language, availability, author, status } = req.query;

    const query = {};

    // By default hide archived books for non-owners unless explicitly requested
    if (req.user && req.user.role === 'OWNER') {
      if (status) query.status = status;
    } else {
      query.status = { $ne: 'ARCHIVED' };
    }

    if (category && category !== 'ALL') {
      query.category = new RegExp(`^${category.trim()}$`, 'i');
    }

    if (language && language !== 'ALL') {
      query.language = new RegExp(`^${language.trim()}$`, 'i');
    }

    if (author) {
      query.author = { $regex: author.trim(), $options: 'i' };
    }

    if (availability === 'AVAILABLE') {
      query.availableCopies = { $gt: 0 };
    } else if (availability === 'UNAVAILABLE') {
      query.availableCopies = { $lte: 0 };
    }

    if (search && search.trim()) {
      const s = search.trim();
      query.$or = [
        { title: { $regex: s, $options: 'i' } },
        { author: { $regex: s, $options: 'i' } },
        { isbn: { $regex: s, $options: 'i' } },
        { category: { $regex: s, $options: 'i' } },
        { publisher: { $regex: s, $options: 'i' } },
        { bookId: { $regex: s, $options: 'i' } },
      ];
    }

    const [books, total] = await Promise.all([
      LibraryBook.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      LibraryBook.countDocuments(query),
    ]);

    res.status(200).json({
      success: true,
      data: books,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/library/books/:id
 * Retrieve single book by bookId or MongoDB ObjectId
 */
exports.getBookById = async (req, res, next) => {
  try {
    const { id } = req.params;
    let book = null;

    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      book = await LibraryBook.findById(id).lean();
    }
    if (!book) {
      book = await LibraryBook.findOne({ bookId: id.toUpperCase() }).lean();
    }

    if (!book) {
      return res.status(404).json({
        success: false,
        message: `Book '${id}' not found.`,
      });
    }

    res.status(200).json({
      success: true,
      data: book,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/library/books
 * Add new book to catalog
 * Access: OWNER only
 */
exports.createBook = async (req, res, next) => {
  try {
    const { isValid, errors } = validateBookInput(req.body);
    if (!isValid) {
      return res.status(400).json({
        success: false,
        message: errors.join(' '),
        errors,
      });
    }

    const {
      isbn,
      title,
      author,
      publisher,
      edition,
      year,
      category,
      language,
      description,
      coverImage,
      totalCopies,
      availableCopies,
      shelfLocation,
      rackNumber,
      shelfNumber,
      location,
    } = req.body;

    const trimmedIsbn = isbn.trim();

    // Check duplicate ISBN
    const existing = await LibraryBook.findOne({ isbn: trimmedIsbn });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: `A book with ISBN '${trimmedIsbn}' already exists in the catalog (${existing.title}).`,
      });
    }

    const bookId = await LibraryBook.generateBookId();
    const totCopies = parseInt(totalCopies) || 1;
    const availCopies =
      availableCopies !== undefined ? parseInt(availableCopies) : totCopies;

    const book = new LibraryBook({
      bookId,
      isbn: trimmedIsbn,
      title: title.trim(),
      author: author.trim(),
      publisher: (publisher || '').trim(),
      edition: (edition || '1st Edition').trim(),
      year: year ? parseInt(year) : new Date().getFullYear(),
      category: category.trim(),
      language: (language || 'English').trim(),
      description: (description || '').trim(),
      coverImage: (coverImage || '').trim(),
      totalCopies: totCopies,
      availableCopies: Math.min(availCopies, totCopies),
      shelfLocation: (shelfLocation || rackNumber || location || '').trim(),
      rackNumber: (rackNumber || '').trim(),
      shelfNumber: (shelfNumber || '').trim(),
      location: (location || shelfLocation || '').trim(),
      status: availCopies > 0 ? 'AVAILABLE' : 'UNAVAILABLE',
    });

    await book.save();

    res.status(201).json({
      success: true,
      message: 'Book successfully added to library catalog.',
      data: book,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/library/books/:id
 * Update book metadata
 * Access: OWNER only
 */
exports.updateBook = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { isValid, errors } = validateBookInput(req.body, true);
    if (!isValid) {
      return res.status(400).json({
        success: false,
        message: errors.join(' '),
        errors,
      });
    }

    let book = await LibraryBook.findOne({
      $or: [{ bookId: id.toUpperCase() }, ...(id.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: id }] : [])],
    });

    if (!book) {
      return res.status(404).json({
        success: false,
        message: `Book '${id}' not found.`,
      });
    }

    if (req.body.isbn && req.body.isbn.trim() !== book.isbn) {
      const duplicate = await LibraryBook.findOne({ isbn: req.body.isbn.trim() });
      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: `ISBN '${req.body.isbn.trim()}' is already used by another book.`,
        });
      }
      book.isbn = req.body.isbn.trim();
    }

    const fields = [
      'title',
      'author',
      'publisher',
      'edition',
      'year',
      'category',
      'language',
      'description',
      'coverImage',
      'shelfLocation',
      'rackNumber',
      'shelfNumber',
      'location',
    ];

    fields.forEach((f) => {
      if (req.body[f] !== undefined) book[f] = req.body[f];
    });

    if (req.body.totalCopies !== undefined) {
      const newTotal = parseInt(req.body.totalCopies);
      const diff = newTotal - book.totalCopies;
      book.totalCopies = newTotal;
      book.availableCopies = Math.max(0, Math.min(newTotal, book.availableCopies + diff));
    }

    if (req.body.status !== undefined) {
      book.status = req.body.status;
    } else {
      book.status = book.availableCopies > 0 ? 'AVAILABLE' : 'UNAVAILABLE';
    }

    await book.save();

    res.status(200).json({
      success: true,
      message: 'Book updated successfully.',
      data: book,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/library/books/:id/status
 * Change book status (AVAILABLE, UNAVAILABLE, ARCHIVED)
 * Access: OWNER only
 */
exports.updateBookStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!['AVAILABLE', 'UNAVAILABLE', 'ARCHIVED'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be 'AVAILABLE', 'UNAVAILABLE', or 'ARCHIVED'.",
      });
    }

    const book = await LibraryBook.findOne({
      $or: [{ bookId: id.toUpperCase() }, ...(id.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: id }] : [])],
    });

    if (!book) {
      return res.status(404).json({
        success: false,
        message: `Book '${id}' not found.`,
      });
    }

    book.status = status;
    await book.save();

    res.status(200).json({
      success: true,
      message: `Book status updated to '${status}'.`,
      data: book,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/library/transactions/issue
 * Issue a book to a student or faculty
 * Access: OWNER only
 */
exports.issueBook = async (req, res, next) => {
  try {
    const { isValid, errors } = validateIssueInput(req.body);
    if (!isValid) {
      return res.status(400).json({
        success: false,
        message: errors.join(' '),
        errors,
      });
    }

    const { bookId, studentId, facultyId, userId, loanPeriodDays } = req.body;

    // 1. Locate Book
    const book = await LibraryBook.findOne({
      $or: [
        { bookId: bookId.trim().toUpperCase() },
        ...(bookId.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: bookId }] : []),
      ],
    });

    if (!book) {
      return res.status(404).json({
        success: false,
        message: `Book '${bookId}' not found in catalog.`,
      });
    }

    if (book.status === 'ARCHIVED') {
      return res.status(400).json({
        success: false,
        message: 'Archived books cannot be issued.',
      });
    }

    if (book.availableCopies <= 0) {
      return res.status(400).json({
        success: false,
        message: `No available copies of '${book.title}' (0 of ${book.totalCopies} available).`,
      });
    }

    // 2. Resolve target borrower
    let targetUser = null;
    let targetStudent = null;
    let targetFaculty = null;

    if (studentId) {
      targetStudent = await Student.findOne({ studentId: studentId.trim().toUpperCase() });
      if (targetStudent) {
        targetUser = await User.findOne({ userId: targetStudent.userId });
      }
    } else if (facultyId) {
      targetFaculty = await Faculty.findOne({ facultyId: facultyId.trim().toUpperCase() });
      if (targetFaculty) {
        targetUser = await User.findOne({ userId: targetFaculty.userId });
      }
    } else if (userId) {
      targetUser = await User.findOne({ userId: userId.trim() });
      if (targetUser) {
        if (targetUser.role === 'STUDENT') {
          targetStudent = await Student.findOne({ userId: targetUser.userId });
        } else if (targetUser.role === 'TEACHER') {
          targetFaculty = await Faculty.findOne({ userId: targetUser.userId });
        }
      }
    }

    if (!targetUser) {
      return res.status(404).json({
        success: false,
        message: 'Target borrower not found in user database.',
      });
    }

    if (['INACTIVE', 'SUSPENDED'].includes(targetUser.status)) {
      return res.status(400).json({
        success: false,
        message: `Borrower account is ${targetUser.status}. Cannot issue books.`,
      });
    }

    const resolvedUserId = targetUser.userId;
    const resolvedStudentId = targetStudent ? targetStudent.studentId : null;
    const resolvedFacultyId = targetFaculty ? targetFaculty.facultyId : null;

    // 3. Check if same book is already actively issued to this user
    const existingActive = await LibraryTransaction.findOne({
      bookId: book.bookId,
      userId: resolvedUserId,
      status: { $in: ['ISSUED', 'OVERDUE'] },
    });

    if (existingActive) {
      return res.status(400).json({
        success: false,
        message: `Borrower already has an active issue of '${book.title}' (Txn: ${existingActive.transactionId}).`,
      });
    }

    // 4. Create transaction
    const periodDays = parseInt(loanPeriodDays) || libraryConfig.LOAN_PERIOD_DAYS;
    const issueDate = new Date();
    const dueDate = new Date(issueDate.getTime() + periodDays * 24 * 60 * 60 * 1000);
    const transactionId = await LibraryTransaction.generateTransactionId();

    const transaction = new LibraryTransaction({
      transactionId,
      bookId: book.bookId,
      userId: resolvedUserId,
      studentId: resolvedStudentId,
      facultyId: resolvedFacultyId,
      issueDate,
      dueDate,
      status: 'ISSUED',
      issuedBy: req.user.userId,
    });

    // 5. Decrement availableCopies
    book.availableCopies = Math.max(0, book.availableCopies - 1);
    if (book.availableCopies === 0) {
      book.status = 'UNAVAILABLE';
    }

    await Promise.all([transaction.save(), book.save()]);

    // 6. Notify borrower
    createSingleNotification({
      userId: resolvedUserId,
      title: 'Library Book Issued',
      message: `"${book.title}" (ID: ${book.bookId}) has been issued to you. Due date: ${dueDate.toLocaleDateString()}.`,
      notificationType: 'LIBRARY',
      priority: 'NORMAL',
      actionUrl: targetStudent ? 'library.html' : 'library.html',
    }).catch(() => {});

    res.status(201).json({
      success: true,
      message: `Book '${book.title}' successfully issued. Due date: ${dueDate.toDateString()}.`,
      data: {
        transaction,
        book: {
          bookId: book.bookId,
          title: book.title,
          availableCopies: book.availableCopies,
          totalCopies: book.totalCopies,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/library/transactions/:id/return
 * Accept book return and compute fine
 * Access: OWNER only
 */
exports.returnBook = async (req, res, next) => {
  try {
    const { id } = req.params;

    const transaction = await LibraryTransaction.findOne({
      $or: [
        { transactionId: id.toUpperCase() },
        ...(id.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: id }] : []),
      ],
    });

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: `Transaction '${id}' not found.`,
      });
    }

    if (transaction.status === 'RETURNED') {
      return res.status(400).json({
        success: false,
        message: `Book was already returned on ${new Date(transaction.returnDate).toLocaleDateString()}.`,
      });
    }

    const returnDate = new Date();
    const fineAmount = libraryConfig.calculateFine(transaction.dueDate, returnDate);

    transaction.returnDate = returnDate;
    transaction.status = 'RETURNED';
    transaction.fineAmount = fineAmount;
    transaction.returnedTo = req.user.userId;

    // Restore book availability
    const book = await LibraryBook.findOne({ bookId: transaction.bookId });
    if (book) {
      book.availableCopies = Math.min(book.totalCopies, book.availableCopies + 1);
      if (book.status === 'UNAVAILABLE' && book.availableCopies > 0) {
        book.status = 'AVAILABLE';
      }
      await book.save();
    }

    await transaction.save();

    // Notify user
    createSingleNotification({
      userId: transaction.userId,
      title: 'Library Book Returned',
      message: `"${book ? book.title : transaction.bookId}" was marked as returned. ${
        fineAmount > 0 ? `Late fee fine: ₹${fineAmount}.` : 'No outstanding fine.'
      }`,
      notificationType: 'LIBRARY',
      priority: fineAmount > 0 ? 'HIGH' : 'LOW',
      actionUrl: 'library.html',
    }).catch(() => {});

    res.status(200).json({
      success: true,
      message: 'Book successfully returned.',
      data: {
        transaction,
        fineAmount,
        book: book
          ? {
              bookId: book.bookId,
              title: book.title,
              availableCopies: book.availableCopies,
            }
          : null,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/library/transactions/:id/renew
 * Extend loan period if eligible
 * Access: OWNER or Borrower
 */
exports.renewBook = async (req, res, next) => {
  try {
    const { id } = req.params;

    const transaction = await LibraryTransaction.findOne({
      $or: [
        { transactionId: id.toUpperCase() },
        ...(id.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: id }] : []),
      ],
    });

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: `Transaction '${id}' not found.`,
      });
    }

    // Role check: If not owner, user must be the borrower
    if (req.user.role !== 'OWNER' && transaction.userId !== req.user.userId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You can only renew your own book loans.',
      });
    }

    if (transaction.status !== 'ISSUED') {
      return res.status(400).json({
        success: false,
        message: `Cannot renew book with status '${transaction.status}'.`,
      });
    }

    if (libraryConfig.isOverdue(transaction.dueDate)) {
      return res.status(400).json({
        success: false,
        message: 'Cannot renew overdue books. Please return the book and clear pending fines.',
      });
    }

    if (transaction.renewalCount >= libraryConfig.MAX_RENEWALS) {
      return res.status(400).json({
        success: false,
        message: `Maximum renewal limit of ${libraryConfig.MAX_RENEWALS} reached for this loan.`,
      });
    }

    // Extend due date by loan period
    const currentDue = new Date(transaction.dueDate).getTime();
    transaction.dueDate = new Date(currentDue + libraryConfig.LOAN_PERIOD_DAYS * 24 * 60 * 60 * 1000);
    transaction.renewalCount += 1;

    await transaction.save();

    res.status(200).json({
      success: true,
      message: `Book loan renewed successfully. New due date: ${transaction.dueDate.toLocaleDateString()}. (Renewal ${transaction.renewalCount}/${libraryConfig.MAX_RENEWALS})`,
      data: transaction,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/library/transactions
 * Institutional transaction log
 * Access: OWNER only
 */
exports.getAllTransactions = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 20));
    const skip = (page - 1) * limit;

    const { status, studentId, bookId, overdueOnly } = req.query;

    const query = {};
    if (status && status !== 'ALL') query.status = status;
    if (studentId) query.studentId = { $regex: studentId.trim(), $options: 'i' };
    if (bookId) query.bookId = { $regex: bookId.trim(), $options: 'i' };

    if (overdueOnly === 'true') {
      query.status = { $in: ['ISSUED', 'OVERDUE'] };
      query.dueDate = { $lt: new Date() };
    }

    const [transactions, total] = await Promise.all([
      LibraryTransaction.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      LibraryTransaction.countDocuments(query),
    ]);

    // Enhance transactions with book titles and current fines
    const enhanced = await Promise.all(
      transactions.map(async (txn) => {
        const book = await LibraryBook.findOne({ bookId: txn.bookId }).select('title author isbn').lean();
        const liveFine =
          txn.status === 'ISSUED' && libraryConfig.isOverdue(txn.dueDate)
            ? libraryConfig.calculateFine(txn.dueDate)
            : txn.fineAmount;

        return {
          ...txn,
          bookTitle: book ? book.title : 'Unknown Book',
          bookAuthor: book ? book.author : '',
          currentFine: liveFine,
          isOverdue: libraryConfig.isOverdue(txn.dueDate, txn.returnDate),
        };
      })
    );

    res.status(200).json({
      success: true,
      data: enhanced,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/library/transactions/me
 * User's own borrowing history
 * Access: Authenticated STUDENT / TEACHER
 */
exports.getMyTransactions = async (req, res, next) => {
  try {
    const currentUserId = req.user.userId;

    const transactions = await LibraryTransaction.find({ userId: currentUserId })
      .sort({ createdAt: -1 })
      .lean();

    const enhanced = await Promise.all(
      transactions.map(async (txn) => {
        const book = await LibraryBook.findOne({ bookId: txn.bookId })
          .select('title author coverImage isbn category')
          .lean();

        const liveFine =
          txn.status === 'ISSUED' && libraryConfig.isOverdue(txn.dueDate)
            ? libraryConfig.calculateFine(txn.dueDate)
            : txn.fineAmount;

        return {
          ...txn,
          bookTitle: book ? book.title : 'Unknown Book',
          bookAuthor: book ? book.author : '',
          bookCover: book ? book.coverImage : '',
          bookCategory: book ? book.category : '',
          currentFine: liveFine,
          isOverdue: libraryConfig.isOverdue(txn.dueDate, txn.returnDate),
        };
      })
    );

    res.status(200).json({
      success: true,
      data: enhanced,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/library/stats
 * Real database statistics for dashboards
 * Access: All authenticated users (returns institutional for owner, personal for others)
 */
exports.getStats = async (req, res, next) => {
  try {
    if (req.user.role === 'OWNER') {
      const now = new Date();
      const [totalBooks, copiesAgg, activeLoans, overdueLoans, returnedCount] = await Promise.all([
        LibraryBook.countDocuments({ status: { $ne: 'ARCHIVED' } }),
        LibraryBook.aggregate([
          { $match: { status: { $ne: 'ARCHIVED' } } },
          {
            $group: {
              _id: null,
              totalCopies: { $sum: '$totalCopies' },
              availableCopies: { $sum: '$availableCopies' },
            },
          },
        ]),
        LibraryTransaction.countDocuments({ status: { $in: ['ISSUED', 'OVERDUE'] } }),
        LibraryTransaction.countDocuments({
          status: { $in: ['ISSUED', 'OVERDUE'] },
          dueDate: { $lt: now },
        }),
        LibraryTransaction.countDocuments({ status: 'RETURNED' }),
      ]);

      const totCopies = copiesAgg[0] ? copiesAgg[0].totalCopies : 0;
      const availCopies = copiesAgg[0] ? copiesAgg[0].availableCopies : 0;

      return res.status(200).json({
        success: true,
        data: {
          totalBooks,
          totalCopies: totCopies,
          availableCopies: availCopies,
          issuedBooks: activeLoans,
          overdueBooks: overdueLoans,
          returnedBooks: returnedCount,
        },
      });
    }

    // Student or Faculty view
    const now = new Date();
    const myLoans = await LibraryTransaction.find({ userId: req.user.userId }).lean();

    let activeLoans = 0;
    let overdueCount = 0;
    let totalFine = 0;

    myLoans.forEach((txn) => {
      if (['ISSUED', 'OVERDUE'].includes(txn.status)) {
        activeLoans++;
        if (new Date(txn.dueDate) < now) {
          overdueCount++;
          totalFine += libraryConfig.calculateFine(txn.dueDate);
        }
      } else {
        totalFine += txn.fineAmount || 0;
      }
    });

    res.status(200).json({
      success: true,
      data: {
        myBooks: myLoans.length,
        activeLoans,
        overdueCount,
        currentFine: totalFine,
      },
    });
  } catch (error) {
    next(error);
  }
};
