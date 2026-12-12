/**
 * Konark Institute of Science and Technology (KIST)
 * Library System Configuration — Phase 15
 */

const libraryConfig = {
  LOAN_PERIOD_DAYS: 14,
  FINE_PER_DAY: 2, // INR 2 per day of delay
  MAX_RENEWALS: 2,
  MAX_BOOKS_STUDENT: 3,
  MAX_BOOKS_FACULTY: 5,

  LOAN_RULES: {
    STUDENT: { maxBooks: 3, loanPeriodDays: 14, maxRenewals: 2 },
    FACULTY: { maxBooks: 5, loanPeriodDays: 30, maxRenewals: 3 },
  },

  /**
   * Calculate fine amount based on due date and return/current date
   * @param {Date} dueDate
   * @param {Date} [actualDate=new Date()]
   * @returns {number} fine in INR
   */
  calculateFine(dueDate, actualDate = new Date()) {
    if (!dueDate) return 0;
    const due = new Date(dueDate).getTime();
    const actual = new Date(actualDate).getTime();
    if (actual <= due) return 0;

    const diffTime = actual - due;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays * this.FINE_PER_DAY;
  },

  /**
   * Determine overdue status
   * @param {Date} dueDate
   * @param {Date} [returnDate]
   * @returns {boolean}
   */
  isOverdue(dueDate, returnDate = null) {
    if (!dueDate) return false;
    const targetTime = returnDate ? new Date(returnDate).getTime() : Date.now();
    return targetTime > new Date(dueDate).getTime();
  },
};

module.exports = libraryConfig;
