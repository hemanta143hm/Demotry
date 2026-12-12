const StudyMaterial = require('../models/StudyMaterial');

/**
 * Generates unique KIST Study Material ID
 * Format: KIST-MAT-00001, KIST-MAT-00002, etc.
 */
async function generateMaterialId() {
  try {
    const latest = await StudyMaterial.findOne({
      materialId: { $regex: /^KIST-MAT-\d{5}$/i },
    })
      .sort({ materialId: -1 })
      .select('materialId');

    let nextNumber = 1;

    if (latest && latest.materialId) {
      const match = latest.materialId.match(/\d+$/);
      if (match) {
        nextNumber = parseInt(match[0], 10) + 1;
      }
    } else {
      const count = await StudyMaterial.countDocuments();
      if (count > 0) {
        nextNumber = count + 1;
      }
    }

    let candidateId = `KIST-MAT-${String(nextNumber).padStart(5, '0')}`;

    while (await StudyMaterial.findOne({ materialId: candidateId })) {
      nextNumber++;
      candidateId = `KIST-MAT-${String(nextNumber).padStart(5, '0')}`;
    }

    return candidateId;
  } catch (error) {
    const fallback = Math.floor(10000 + Math.random() * 90000);
    return `KIST-MAT-${fallback}`;
  }
}

module.exports = {
  generateMaterialId,
};
