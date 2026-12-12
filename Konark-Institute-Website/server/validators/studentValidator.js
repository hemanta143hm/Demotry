/**
 * Student Form & API Input Validation
 */

const ACADEMIC_CONFIG = require('../config/academicConfig');

const validateStudentInput = (data, isUpdate = false) => {
  const errors = [];

  // 1. Name validation
  if (!isUpdate || data.name !== undefined) {
    if (!data.name || typeof data.name !== 'string' || data.name.trim().length < 2) {
      errors.push('Full Name is required and must be at least 2 characters.');
    }
  }

  // 2. Email validation
  if (!isUpdate || data.email !== undefined) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!data.email || !emailRegex.test(data.email.trim())) {
      errors.push('Please enter a valid email address.');
    }
  }

  // 3. Mobile Number validation
  if (!isUpdate || data.phone !== undefined) {
    const phoneRegex = /^[0-9+\-\s]{10,15}$/;
    if (!data.phone || !phoneRegex.test(data.phone.trim().replace(/\s+/g, ''))) {
      errors.push('Please enter a valid mobile number (10-15 digits).');
    }
  }

  // 4. Academic Program & Branch
  const program = data.program || 'B.Tech';
  if (!isUpdate || data.program !== undefined) {
    if (!program || typeof program !== 'string') {
      errors.push('Program is required (e.g. B.Tech).');
    }
  }

  if (!isUpdate || data.branch !== undefined) {
    if (!data.branch || typeof data.branch !== 'string' || data.branch.trim().length < 2) {
      errors.push('Branch is required.');
    }
  }

  // 5. Semester validation (1 to 8 for B.Tech)
  if (!isUpdate || data.currentSemester !== undefined) {
    const semester = parseInt(data.currentSemester, 10);
    if (isNaN(semester) || semester < 1 || semester > 8) {
      errors.push('Current semester must be a number between 1 and 8.');
    }
  }

  // 6. Admission Year & Batch
  if (!isUpdate || data.admissionYear !== undefined) {
    const year = parseInt(data.admissionYear, 10);
    const currentCalendarYear = new Date().getFullYear();
    if (isNaN(year) || year < 2000 || year > currentCalendarYear + 1) {
      errors.push(`Admission year must be between 2000 and ${currentCalendarYear + 1}.`);
    }
  }

  if (!isUpdate || data.batch !== undefined) {
    if (!data.batch || typeof data.batch !== 'string') {
      errors.push('Batch is required (e.g. 2024-2028).');
    }
  }

  // 7. PIN Code (optional, but if provided must be 6 digits)
  if (data.pincode) {
    const pinRegex = /^[0-9]{6}$/;
    if (!pinRegex.test(data.pincode.toString().trim())) {
      errors.push('PIN code must be a 6-digit number.');
    }
  }

  // 8. Date of Birth (optional, but if provided must be valid date)
  if (data.dateOfBirth) {
    const dob = new Date(data.dateOfBirth);
    if (isNaN(dob.getTime())) {
      errors.push('Date of Birth must be a valid date.');
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    message: errors[0] || null,
  };
};

module.exports = {
  validateStudentInput,
};
