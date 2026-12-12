/**
 * Konark Institute of Science and Technology (KIST)
 * Library Validator — Phase 15
 */

function validateBookInput(data, isUpdate = false) {
  const errors = [];

  if (!isUpdate || data.isbn !== undefined) {
    if (!data.isbn || typeof data.isbn !== 'string' || !data.isbn.trim()) {
      errors.push('Valid ISBN is required.');
    }
  }

  if (!isUpdate || data.title !== undefined) {
    if (!data.title || typeof data.title !== 'string' || !data.title.trim()) {
      errors.push('Book title is required.');
    }
  }

  if (!isUpdate || data.author !== undefined) {
    if (!data.author || typeof data.author !== 'string' || !data.author.trim()) {
      errors.push('Author name is required.');
    }
  }

  if (!isUpdate || data.category !== undefined) {
    if (!data.category || typeof data.category !== 'string' || !data.category.trim()) {
      errors.push('Category is required.');
    }
  }

  if (data.totalCopies !== undefined) {
    const num = Number(data.totalCopies);
    if (isNaN(num) || num < 1 || !Number.isInteger(num)) {
      errors.push('Total copies must be an integer of at least 1.');
    }
  }

  if (data.availableCopies !== undefined) {
    const num = Number(data.availableCopies);
    if (isNaN(num) || num < 0 || !Number.isInteger(num)) {
      errors.push('Available copies must be a non-negative integer.');
    }
    if (data.totalCopies !== undefined && num > Number(data.totalCopies)) {
      errors.push('Available copies cannot exceed total copies.');
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

function validateIssueInput(data) {
  const errors = [];

  if (!data.bookId || typeof data.bookId !== 'string' || !data.bookId.trim()) {
    errors.push('Valid Book ID is required.');
  }

  if (!data.studentId && !data.userId && !data.facultyId) {
    errors.push('Borrower identification (studentId, facultyId, or userId) is required.');
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

module.exports = {
  validateBookInput,
  validateIssueInput,
};
