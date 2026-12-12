/**
 * Faculty Form & API Input Validation
 * Phase 3 Faculty Admission & Management System
 */

const validateFacultyInput = (data, isUpdate = false) => {
  const errors = [];

  // 1. Full Name validation (Required)
  if (!isUpdate || data.name !== undefined) {
    if (!data.name || typeof data.name !== 'string' || data.name.trim().length < 2) {
      errors.push('Full Name is required and must be at least 2 characters.');
    }
  }

  // 2. Email validation (Required)
  if (!isUpdate || data.email !== undefined) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!data.email || !emailRegex.test(data.email.trim())) {
      errors.push('Please enter a valid email address.');
    }
  }

  // 3. Mobile Number validation (Required)
  if (!isUpdate || data.phone !== undefined) {
    const phoneRegex = /^[0-9+\-\s]{10,15}$/;
    if (!data.phone || !phoneRegex.test(data.phone.trim().replace(/\s+/g, ''))) {
      errors.push('Please enter a valid mobile number (10-15 digits).');
    }
  }

  // 4. Alternate Phone validation (Optional)
  if (data.alternatePhone && data.alternatePhone.trim()) {
    const phoneRegex = /^[0-9+\-\s]{10,15}$/;
    if (!phoneRegex.test(data.alternatePhone.trim().replace(/\s+/g, ''))) {
      errors.push('Alternate mobile number must be valid (10-15 digits).');
    }
  }

  // 5. Designation validation (Required)
  if (!isUpdate || data.designation !== undefined) {
    if (!data.designation || typeof data.designation !== 'string' || data.designation.trim().length < 2) {
      errors.push('Designation is required (e.g. Assistant Professor, Associate Professor, Professor).');
    }
  }

  // 6. Department validation (Required)
  if (!isUpdate || data.department !== undefined) {
    if (!data.department || typeof data.department !== 'string' || data.department.trim().length < 2) {
      errors.push('Department is required (e.g. Computer Science & Engineering).');
    }
  }

  // 7. Highest Qualification validation (Required)
  if (!isUpdate || data.qualification !== undefined) {
    if (!data.qualification || typeof data.qualification !== 'string' || data.qualification.trim().length < 2) {
      errors.push('Highest Qualification is required (e.g. Ph.D., M.Tech, B.Tech, M.Sc).');
    }
  }

  // 8. PIN code validation (Optional)
  if (data.pincode && data.pincode.toString().trim()) {
    const pinRegex = /^[0-9]{6}$/;
    if (!pinRegex.test(data.pincode.toString().trim())) {
      errors.push('PIN code must be a 6-digit numeric code.');
    }
  }

  // 9. Date validation: dateOfBirth & joiningDate
  if (data.dateOfBirth) {
    const dob = new Date(data.dateOfBirth);
    if (isNaN(dob.getTime())) {
      errors.push('Please provide a valid Date of Birth.');
    } else {
      const now = new Date();
      if (dob > now) {
        errors.push('Date of Birth cannot be in the future.');
      }
    }
  }

  if (data.joiningDate) {
    const joining = new Date(data.joiningDate);
    if (isNaN(joining.getTime())) {
      errors.push('Please provide a valid Joining Date.');
    }
  }

  // 10. Status validation
  if (data.status) {
    const validStatuses = ['ACTIVE', 'INACTIVE', 'SUSPENDED', 'RETIRED', 'RESIGNED'];
    if (!validStatuses.includes(data.status.toUpperCase().trim())) {
      errors.push(`Status must be one of: ${validStatuses.join(', ')}.`);
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    message: errors.length > 0 ? errors[0] : null,
  };
};

const validateStatusUpdate = (data) => {
  const errors = [];
  const validStatuses = ['ACTIVE', 'INACTIVE', 'SUSPENDED', 'RETIRED', 'RESIGNED'];
  if (!data || !data.status || !validStatuses.includes(data.status.toUpperCase().trim())) {
    errors.push(`Status must be one of: ${validStatuses.join(', ')}.`);
  }

  return {
    isValid: errors.length === 0,
    errors,
    message: errors.length > 0 ? errors[0] : null,
  };
};

const validatePasswordReset = (data) => {
  const errors = [];
  if (!data || !data.newPassword || typeof data.newPassword !== 'string' || data.newPassword.length < 8) {
    errors.push('New password must be at least 8 characters long.');
  }

  return {
    isValid: errors.length === 0,
    errors,
    message: errors.length > 0 ? errors[0] : null,
  };
};

module.exports = {
  validateFacultyInput,
  validateStatusUpdate,
  validatePasswordReset,
};
