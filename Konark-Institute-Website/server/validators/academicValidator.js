/**
 * Konark Institute of Science and Technology (KIST)
 * Academic Validator - Phase 4 Program, Department, Branch Validations
 */

const validateProgramInput = (data, isUpdate = false) => {
  const errors = [];

  if (!isUpdate || data.name !== undefined) {
    if (!data.name || typeof data.name !== 'string' || !data.name.trim()) {
      errors.push('Program name is required.');
    }
  }

  if (!isUpdate || data.shortName !== undefined) {
    if (!data.shortName || typeof data.shortName !== 'string' || !data.shortName.trim()) {
      errors.push('Program short name is required (e.g. B.Tech, M.Tech).');
    }
  }

  const validLevels = ['UNDERGRADUATE', 'POSTGRADUATE', 'DIPLOMA', 'INTEGRATED', 'OTHER'];
  if (!isUpdate || data.level !== undefined) {
    if (!data.level || !validLevels.includes(String(data.level).toUpperCase().trim())) {
      errors.push(`Program level must be one of: ${validLevels.join(', ')}.`);
    }
  }

  if (!isUpdate || data.durationYears !== undefined) {
    const duration = parseInt(data.durationYears, 10);
    if (isNaN(duration) || duration < 1 || duration > 10) {
      errors.push('Duration must be a valid number of years (1 to 10).');
    }
  }

  if (!isUpdate || data.totalSemesters !== undefined) {
    const semesters = parseInt(data.totalSemesters, 10);
    if (isNaN(semesters) || semesters < 1 || semesters > 20) {
      errors.push('Total semesters must be a valid number (1 to 20).');
    }
  }

  if (data.status !== undefined) {
    const validStatuses = ['ACTIVE', 'INACTIVE'];
    if (!validStatuses.includes(String(data.status).toUpperCase().trim())) {
      errors.push('Status must be either ACTIVE or INACTIVE.');
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    message: errors.length > 0 ? errors[0] : null,
  };
};

const validateDepartmentInput = (data, isUpdate = false) => {
  const errors = [];

  if (!isUpdate || data.name !== undefined) {
    if (!data.name || typeof data.name !== 'string' || !data.name.trim()) {
      errors.push('Department name is required.');
    }
  }

  if (!isUpdate || data.shortName !== undefined) {
    if (!data.shortName || typeof data.shortName !== 'string' || !data.shortName.trim()) {
      errors.push('Department short name is required (e.g. CSE, ME).');
    }
  }

  if (data.status !== undefined) {
    const validStatuses = ['ACTIVE', 'INACTIVE'];
    if (!validStatuses.includes(String(data.status).toUpperCase().trim())) {
      errors.push('Status must be either ACTIVE or INACTIVE.');
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    message: errors.length > 0 ? errors[0] : null,
  };
};

const validateBranchInput = (data, isUpdate = false) => {
  const errors = [];

  if (!isUpdate || data.name !== undefined) {
    if (!data.name || typeof data.name !== 'string' || !data.name.trim()) {
      errors.push('Branch name is required.');
    }
  }

  if (!isUpdate || data.shortName !== undefined) {
    if (!data.shortName || typeof data.shortName !== 'string' || !data.shortName.trim()) {
      errors.push('Branch short name is required (e.g. CSE).');
    }
  }

  if (!isUpdate || data.code !== undefined) {
    if (!data.code || typeof data.code !== 'string' || !data.code.trim()) {
      errors.push('Branch code is required (e.g. CSE).');
    }
  }

  if (!isUpdate || data.programId !== undefined) {
    if (!data.programId || typeof data.programId !== 'string' || !data.programId.trim()) {
      errors.push('Associated Program is required.');
    }
  }

  if (!isUpdate || data.departmentId !== undefined) {
    if (!data.departmentId || typeof data.departmentId !== 'string' || !data.departmentId.trim()) {
      errors.push('Associated Department is required.');
    }
  }

  if (data.status !== undefined) {
    const validStatuses = ['ACTIVE', 'INACTIVE'];
    if (!validStatuses.includes(String(data.status).toUpperCase().trim())) {
      errors.push('Status must be either ACTIVE or INACTIVE.');
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    message: errors.length > 0 ? errors[0] : null,
  };
};

const validateAcademicStatusUpdate = (data) => {
  const errors = [];
  const validStatuses = ['ACTIVE', 'INACTIVE'];
  if (!data || !data.status || !validStatuses.includes(String(data.status).toUpperCase().trim())) {
    errors.push('Status must be either ACTIVE or INACTIVE.');
  }

  return {
    isValid: errors.length === 0,
    errors,
    message: errors.length > 0 ? errors[0] : null,
  };
};

module.exports = {
  validateProgramInput,
  validateDepartmentInput,
  validateBranchInput,
  validateAcademicStatusUpdate,
};
