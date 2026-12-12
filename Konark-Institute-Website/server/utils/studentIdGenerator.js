const Student = require('../models/Student');
const User = require('../models/User');

/**
 * Generate next unique KIST Student ID
 * Format: KISTSTU00001, KISTSTU00002, etc.
 */
async function generateStudentId() {
  try {
    // Find the latest student sorted by studentId descending that matches KISTSTU prefix
    const latestStudent = await Student.findOne({
      studentId: { $regex: /^KISTSTU\d{5}$/i },
    })
      .sort({ studentId: -1 })
      .select('studentId');

    let nextNumber = 1;

    if (latestStudent && latestStudent.studentId) {
      const match = latestStudent.studentId.match(/\d+$/);
      if (match) {
        nextNumber = parseInt(match[0], 10) + 1;
      }
    } else {
      // Also check total student count as a fallback safety
      const count = await Student.countDocuments();
      if (count > 0) {
        nextNumber = count + 1;
      }
    }

    let candidateId = `KISTSTU${String(nextNumber).padStart(5, '0')}`;

    // Loop check to guarantee absolute uniqueness against both User and Student
    while (
      (await Student.findOne({ studentId: candidateId })) ||
      (await User.findOne({ userId: candidateId }))
    ) {
      nextNumber++;
      candidateId = `KISTSTU${String(nextNumber).padStart(5, '0')}`;
    }

    return candidateId;
  } catch (error) {
    // Safe fallback if database isn't ready or during initialization
    const fallbackNum = Math.floor(10000 + Math.random() * 90000);
    return `KISTSTU${fallbackNum}`;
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
  for (let i = 0; i < 4; i++) {
    randNums += nums.charAt(Math.floor(Math.random() * nums.length));
  }
  return `Kist@${randChars}${randNums}`;
}

module.exports = {
  generateStudentId,
  generateTemporaryPassword,
};
