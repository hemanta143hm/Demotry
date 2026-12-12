const Syllabus = require('../models/Syllabus');

/**
 * Generates unique KIST Syllabus ID
 * Format: KIST-SYL-00001, KIST-SYL-00002, etc.
 */
async function generateSyllabusId() {
  try {
    const latest = await Syllabus.findOne({
      syllabusId: { $regex: /^KIST-SYL-\d{5}$/i },
    })
      .sort({ syllabusId: -1 })
      .select('syllabusId');

    let nextNumber = 1;

    if (latest && latest.syllabusId) {
      const match = latest.syllabusId.match(/\d+$/);
      if (match) {
        nextNumber = parseInt(match[0], 10) + 1;
      }
    } else {
      const count = await Syllabus.countDocuments();
      if (count > 0) {
        nextNumber = count + 1;
      }
    }

    let candidateId = `KIST-SYL-${String(nextNumber).padStart(5, '0')}`;

    while (await Syllabus.findOne({ syllabusId: candidateId })) {
      nextNumber++;
      candidateId = `KIST-SYL-${String(nextNumber).padStart(5, '0')}`;
    }

    return candidateId;
  } catch (error) {
    const fallback = Math.floor(10000 + Math.random() * 90000);
    return `KIST-SYL-${fallback}`;
  }
}

module.exports = {
  generateSyllabusId,
};
