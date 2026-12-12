/**
 * Konark Institute of Science and Technology (KIST)
 * Phase 11 - Grade & Evaluation System Configuration
 *
 * Configurable institutional evaluation scheme based on standard technical university
 * (e.g. BPUT / AICTE guidelines). The scheme is configurable and not hardcoded across files.
 */

const DEFAULT_GRADE_SCALE = [
  { grade: 'O', gradePoint: 10, minPercentage: 90, maxPercentage: 100, description: 'Outstanding', isPass: true },
  { grade: 'E', gradePoint: 9,  minPercentage: 80, maxPercentage: 89.999, description: 'Excellent', isPass: true },
  { grade: 'A', gradePoint: 8,  minPercentage: 70, maxPercentage: 79.999, description: 'Very Good', isPass: true },
  { grade: 'B', gradePoint: 7,  minPercentage: 60, maxPercentage: 69.999, description: 'Good', isPass: true },
  { grade: 'C', gradePoint: 6,  minPercentage: 50, maxPercentage: 59.999, description: 'Fair', isPass: true },
  { grade: 'D', gradePoint: 5,  minPercentage: 40, maxPercentage: 49.999, description: 'Pass', isPass: true },
  { grade: 'F', gradePoint: 0,  minPercentage: 0,  maxPercentage: 39.999, description: 'Fail / Backlog', isPass: false },
];

const PASS_CRITERIA = {
  minPassPercentage: 40, // Overall percentage needed to pass
  failGrade: 'F',
  minExternalPercentage: 30, // Minimum % required in external component if applicable
};

const MARK_STATUSES = {
  DRAFT: 'DRAFT',
  SUBMITTED: 'SUBMITTED',
  VERIFIED: 'VERIFIED',
  PUBLISHED: 'PUBLISHED',
  REJECTED: 'REJECTED',
};

const RESULT_STATUSES = {
  PASS: 'PASS',
  FAIL: 'FAIL',
  PENDING: 'PENDING',
  WITHHELD: 'WITHHELD',
};

const PUBLICATION_STATUSES = {
  DRAFT: 'DRAFT',
  GENERATED: 'GENERATED',
  VERIFIED: 'VERIFIED',
  PUBLISHED: 'PUBLISHED',
  CANCELLED: 'CANCELLED',
};

const BACKLOG_STATUSES = {
  ACTIVE: 'ACTIVE',
  CLEARED: 'CLEARED',
  CANCELLED: 'CANCELLED',
};

const MAX_INTERNAL_MARKS = 30;
const MAX_PRACTICAL_MARKS = 20;
const MAX_EXTERNAL_MARKS = 50;
const PASSING_PERCENTAGE = PASS_CRITERIA.minPassPercentage;
const MINIMUM_PASSING_GRADE_POINT = 5;

// Global configurable state allowing institutional runtime or admin override
let activeGradeScale = [...DEFAULT_GRADE_SCALE];
let activePassCriteria = { ...PASS_CRITERIA };

module.exports = {
  DEFAULT_GRADE_SCALE,
  PASS_CRITERIA,
  PASSING_PERCENTAGE,
  MINIMUM_PASSING_GRADE_POINT,
  MAX_INTERNAL_MARKS,
  MAX_PRACTICAL_MARKS,
  MAX_EXTERNAL_MARKS,
  MARK_STATUSES,
  RESULT_STATUSES,
  PUBLICATION_STATUSES,
  BACKLOG_STATUSES,

  getGradeScale: () => activeGradeScale,
  setGradeScale: (newScale) => {
    if (Array.isArray(newScale) && newScale.length > 0) {
      activeGradeScale = newScale;
    }
  },
  resetGradeScale: () => {
    activeGradeScale = [...DEFAULT_GRADE_SCALE];
  },

  getPassCriteria: () => activePassCriteria,
  setPassCriteria: (newCriteria) => {
    activePassCriteria = { ...activePassCriteria, ...newCriteria };
  },
  resetPassCriteria: () => {
    activePassCriteria = { ...PASS_CRITERIA };
  },
};
