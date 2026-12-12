const TeachingAssignment = require('../models/TeachingAssignment');

/**
 * Generates unique KIST Teaching Assignment ID
 * Format: KIST-TA-00001, KIST-TA-00002, etc.
 */
async function generateTeachingAssignmentId() {
  try {
    const latest = await TeachingAssignment.findOne({
      assignmentId: { $regex: /^KIST-TA-\d{5}$/i },
    })
      .sort({ assignmentId: -1 })
      .select('assignmentId');

    let nextNumber = 1;

    if (latest && latest.assignmentId) {
      const match = latest.assignmentId.match(/\d+$/);
      if (match) {
        nextNumber = parseInt(match[0], 10) + 1;
      }
    } else {
      const count = await TeachingAssignment.countDocuments();
      if (count > 0) {
        nextNumber = count + 1;
      }
    }

    let candidateId = `KIST-TA-${String(nextNumber).padStart(5, '0')}`;

    while (await TeachingAssignment.findOne({ assignmentId: candidateId })) {
      nextNumber++;
      candidateId = `KIST-TA-${String(nextNumber).padStart(5, '0')}`;
    }

    return candidateId;
  } catch (error) {
    const fallback = Math.floor(10000 + Math.random() * 90000);
    return `KIST-TA-${fallback}`;
  }
}

module.exports = {
  generateTeachingAssignmentId,
};
