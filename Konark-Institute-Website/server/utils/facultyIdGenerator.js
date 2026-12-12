const Faculty = require('../models/Faculty');
const User = require('../models/User');

/**
 * Generate next unique KIST Faculty ID
 * Format: KISTFAC00001, KISTFAC00002, etc.
 */
async function generateFacultyId() {
  try {
    // Find the latest faculty sorted by facultyId descending that matches KISTFAC prefix
    const latestFaculty = await Faculty.findOne({
      facultyId: { $regex: /^KISTFAC\d{5}$/i },
    })
      .sort({ facultyId: -1 })
      .select('facultyId');

    let nextNumber = 1;

    if (latestFaculty && latestFaculty.facultyId) {
      const match = latestFaculty.facultyId.match(/\d+$/);
      if (match) {
        nextNumber = parseInt(match[0], 10) + 1;
      }
    } else {
      const count = await Faculty.countDocuments();
      if (count > 0) {
        nextNumber = count + 1;
      }
    }

    let candidateId = `KISTFAC${String(nextNumber).padStart(5, '0')}`;

    // Loop check to guarantee absolute uniqueness against both User and Faculty
    while (
      (await Faculty.findOne({ facultyId: candidateId })) ||
      (await User.findOne({ userId: candidateId }))
    ) {
      nextNumber++;
      candidateId = `KISTFAC${String(nextNumber).padStart(5, '0')}`;
    }

    return candidateId;
  } catch (error) {
    const fallbackNum = Math.floor(10000 + Math.random() * 90000);
    return `KISTFAC${fallbackNum}`;
  }
}

/**
 * Generate secure random temporary password
 * Example: Kist@928174
 */
function generateTemporaryPassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const nums = '23456789';
  let randChars = '';
  for (let i = 0; i < 3; i++) {
    randChars += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  let randNums = '';
  for (let i = 0; i < 6; i++) {
    randNums += nums.charAt(Math.floor(Math.random() * nums.length));
  }
  return `Kist@${randChars[0]}${randNums}`;
}

module.exports = {
  generateFacultyId,
  generateTemporaryPassword,
  generateTemporaryFacultyPassword: generateTemporaryPassword,
};
