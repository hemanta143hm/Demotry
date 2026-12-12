/**
 * Konark Institute of Science and Technology (KIST)
 * Phase 5 Curriculum, Subject, Semester & Academic Year Validator
 */

const validateAcademicYearInput = (data, isUpdate = false) => {
  const errors = [];

  if (!isUpdate || data.name !== undefined) {
    if (!data.name || typeof data.name !== 'string' || !data.name.trim()) {
      errors.push('Academic year name is required (e.g. 2026-27).');
    } else if (!/^\d{4}-\d{2}$/.test(data.name.trim())) {
      errors.push('Academic year name must follow format YYYY-YY (e.g. 2026-27).');
    }
  }

  if (!isUpdate || data.startDate !== undefined) {
    if (!data.startDate || isNaN(Date.parse(data.startDate))) {
      errors.push('Start date is required and must be valid.');
    }
  }

  if (!isUpdate || data.endDate !== undefined) {
    if (!data.endDate || isNaN(Date.parse(data.endDate))) {
      errors.push('End date is required and must be valid.');
    }
  }

  if (data.startDate && data.endDate) {
    const start = new Date(data.startDate);
    const end = new Date(data.endDate);
    if (start >= end) {
      errors.push('End date must be chronologically after start date.');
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

const validateSemesterInput = (data, isUpdate = false) => {
  const errors = [];

  if (!isUpdate || data.programId !== undefined) {
    if (!data.programId || typeof data.programId !== 'string' || !data.programId.trim()) {
      errors.push('Associated Program is required.');
    }
  }

  if (!isUpdate || data.academicYearId !== undefined) {
    if (!data.academicYearId || typeof data.academicYearId !== 'string' || !data.academicYearId.trim()) {
      errors.push('Associated Academic Year is required.');
    }
  }

  if (!isUpdate || data.semesterNumber !== undefined) {
    const sem = parseInt(data.semesterNumber, 10);
    if (isNaN(sem) || sem < 1 || sem > 12) {
      errors.push('Semester number must be an integer between 1 and 12.');
    }
  }

  if (data.yearNumber !== undefined) {
    const yr = parseInt(data.yearNumber, 10);
    if (isNaN(yr) || yr < 1 || yr > 6) {
      errors.push('Year number must be an integer between 1 and 6.');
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

const validateSemesterBatchGenerate = (data) => {
  const errors = [];
  if (!data.programId || typeof data.programId !== 'string' || !data.programId.trim()) {
    errors.push('Associated Program is required.');
  }
  if (!data.academicYearId || typeof data.academicYearId !== 'string' || !data.academicYearId.trim()) {
    errors.push('Associated Academic Year is required.');
  }
  return {
    isValid: errors.length === 0,
    errors,
    message: errors.length > 0 ? errors[0] : null,
  };
};

const validateSubjectInput = (data, isUpdate = false) => {
  const errors = [];

  if (!isUpdate || data.subjectName !== undefined) {
    if (!data.subjectName || typeof data.subjectName !== 'string' || !data.subjectName.trim()) {
      errors.push('Subject name is required.');
    }
  }

  if (!isUpdate || data.subjectCode !== undefined) {
    if (!data.subjectCode || typeof data.subjectCode !== 'string' || !data.subjectCode.trim()) {
      errors.push('Subject code is required (e.g. CS501).');
    }
  }

  if (!isUpdate || data.programId !== undefined) {
    if (!data.programId || typeof data.programId !== 'string' || !data.programId.trim()) {
      errors.push('Associated Program is required.');
    }
  }

  if (!isUpdate || data.branchId !== undefined) {
    if (!data.branchId || typeof data.branchId !== 'string' || !data.branchId.trim()) {
      errors.push('Associated Branch is required.');
    }
  }

  const validTypes = [
    'THEORY',
    'PRACTICAL',
    'LAB',
    'PROJECT',
    'SEMINAR',
    'ELECTIVE',
    'OPEN_ELECTIVE',
    'OTHER',
  ];

  if (!isUpdate || data.subjectType !== undefined) {
    if (!data.subjectType || !validTypes.includes(String(data.subjectType).toUpperCase().trim())) {
      errors.push(`Subject type must be one of: ${validTypes.join(', ')}.`);
    }
  }

  if (!isUpdate || data.credits !== undefined) {
    const credits = parseFloat(data.credits);
    if (isNaN(credits) || credits < 0) {
      errors.push('Credits cannot be negative and must be a valid number.');
    }
  }

  const checkHour = (val, name) => {
    if (val !== undefined && val !== null && val !== '') {
      const num = parseFloat(val);
      if (isNaN(num) || num < 0) {
        errors.push(`${name} cannot be negative.`);
      }
    }
  };

  checkHour(data.lectureHours, 'Lecture hours');
  checkHour(data.tutorialHours, 'Tutorial hours');
  checkHour(data.practicalHours, 'Practical hours');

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

const validateCurriculumInput = (data, isUpdate = false) => {
  const errors = [];

  if (!isUpdate || data.programId !== undefined) {
    if (!data.programId || typeof data.programId !== 'string' || !data.programId.trim()) {
      errors.push('Associated Program is required.');
    }
  }

  if (!isUpdate || data.branchId !== undefined) {
    if (!data.branchId || typeof data.branchId !== 'string' || !data.branchId.trim()) {
      errors.push('Associated Branch is required.');
    }
  }

  if (!isUpdate || data.academicYearId !== undefined) {
    if (!data.academicYearId || typeof data.academicYearId !== 'string' || !data.academicYearId.trim()) {
      errors.push('Associated Academic Year is required.');
    }
  }

  if (!isUpdate || data.semesterId !== undefined) {
    if (!data.semesterId || typeof data.semesterId !== 'string' || !data.semesterId.trim()) {
      errors.push('Associated Semester is required.');
    }
  }

  if (!isUpdate || data.subjects !== undefined) {
    if (!Array.isArray(data.subjects) || data.subjects.length === 0) {
      errors.push('At least one subject is required in curriculum scheme.');
    }
  }

  if (data.version !== undefined) {
    const ver = parseInt(data.version, 10);
    if (isNaN(ver) || ver < 1) {
      errors.push('Curriculum version must be at least 1.');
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

const validateCurriculumDuplicate = (data) => {
  const errors = [];
  if (data.newVersion !== undefined) {
    const ver = parseInt(data.newVersion, 10);
    if (isNaN(ver) || ver < 1) {
      errors.push('New version must be an integer >= 1.');
    }
  }
  return {
    isValid: errors.length === 0,
    errors,
    message: errors.length > 0 ? errors[0] : null,
  };
};

const validateAcademicStatusUpdate = (data) => {
  const validStatuses = ['ACTIVE', 'INACTIVE'];
  if (!data.status || !validStatuses.includes(String(data.status).toUpperCase().trim())) {
    return {
      isValid: false,
      errors: ['Status must be either ACTIVE or INACTIVE.'],
      message: 'Status must be either ACTIVE or INACTIVE.',
    };
  }
  return { isValid: true, errors: [] };
};

module.exports = {
  validateAcademicYearInput,
  validateSemesterInput,
  validateSemesterBatchGenerate,
  validateSubjectInput,
  validateCurriculumInput,
  validateCurriculumDuplicate,
  validateAcademicStatusUpdate,
  validateStatusUpdate: validateAcademicStatusUpdate,
};
