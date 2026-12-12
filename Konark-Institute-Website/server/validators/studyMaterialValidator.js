const mongoose = require('mongoose');
const TeachingAssignment = require('../models/TeachingAssignment');
const StudyMaterial = require('../models/StudyMaterial');
const Subject = require('../models/Subject');
const Faculty = require('../models/Faculty');

const { MATERIAL_TYPES, VISIBILITY_OPTIONS } = require('../models/StudyMaterial');

/**
 * Validates input fields for creating or updating study material.
 */
function validateStudyMaterialInput(data, isUpdate = false) {
  const errors = [];

  if (!data || typeof data !== 'object') {
    return {
      isValid: false,
      errors: ['Request payload must be a JSON object.'],
    };
  }

  // Title validation
  if (!isUpdate || data.title !== undefined) {
    if (!data.title || typeof data.title !== 'string' || data.title.trim().length < 2) {
      errors.push('Material title is required and must be at least 2 characters long.');
    } else if (data.title.trim().length > 200) {
      errors.push('Material title must not exceed 200 characters.');
    }
  }

  // Subject ID validation (required on creation)
  if (!isUpdate) {
    if (!data.subjectId) {
      errors.push('Subject ID is required.');
    }
  }

  // Material Type validation
  if (!isUpdate || data.materialType !== undefined) {
    if (data.materialType && !MATERIAL_TYPES.includes(data.materialType)) {
      errors.push(`Invalid material type '${data.materialType}'. Must be one of: ${MATERIAL_TYPES.join(', ')}.`);
    }
  }

  // Visibility validation
  if (data.visibility !== undefined) {
    if (!VISIBILITY_OPTIONS.includes(data.visibility)) {
      errors.push(`Invalid visibility '${data.visibility}'. Must be one of: ${VISIBILITY_OPTIONS.join(', ')}.`);
    }
  }

  // Status validation
  if (data.status !== undefined) {
    const validStatuses = ['ACTIVE', 'INACTIVE'];
    if (!validStatuses.includes(data.status)) {
      errors.push(`Invalid status '${data.status}'. Must be ACTIVE or INACTIVE.`);
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validates that the faculty is legitimately authorized to upload study material
 * for the subject through an active TeachingAssignment.
 */
async function validateFacultyTeachingAssignment(facultyUserId, subjectId) {
  const errors = [];

  // Find faculty profile from authenticated User ID
  let faculty = await Faculty.findOne({ userId: facultyUserId });
  if (!faculty) {
    // If facultyUserId is already faculty _id
    faculty = await Faculty.findById(facultyUserId);
  }

  if (!faculty) {
    return {
      isValid: false,
      errors: ['No faculty profile associated with the authenticated account.'],
      faculty: null,
      assignment: null,
    };
  }

  if (faculty.status === 'INACTIVE' || faculty.status === 'RETIRED' || faculty.status === 'RESIGNED') {
    return {
      isValid: false,
      errors: [`Faculty account is ${faculty.status}. Cannot manage study materials.`],
      faculty,
      assignment: null,
    };
  }

  // Find active teaching assignment for this faculty and subject
  const assignment = await TeachingAssignment.findOne({
    facultyId: faculty._id,
    subjectId: subjectId,
    status: 'ACTIVE',
  }).populate('programId branchId academicYearId semesterId');

  if (!assignment) {
    return {
      isValid: false,
      errors: ['Faculty is not assigned to this subject through any active teaching assignment.'],
      faculty,
      assignment: null,
    };
  }

  return {
    isValid: true,
    errors: [],
    faculty,
    assignment,
  };
}

/**
 * Checks for accidental duplicate materials (same title + subject + faculty + active status).
 */
async function checkDuplicateMaterial({ title, subjectId, facultyId, excludeMaterialId = null }) {
  if (!title || !subjectId || !facultyId) {
    return { isDuplicate: false };
  }

  const query = {
    title: { $regex: new RegExp(`^${title.trim()}$`, 'i') },
    subjectId,
    facultyId,
    status: 'ACTIVE',
  };

  if (excludeMaterialId) {
    query._id = { $ne: excludeMaterialId };
  }

  const existing = await StudyMaterial.findOne(query);
  if (existing) {
    return {
      isDuplicate: true,
      existingId: existing.materialId,
      message: `A study material with the title "${title.trim()}" already exists for this subject (${existing.materialId}).`,
    };
  }

  return { isDuplicate: false };
}

module.exports = {
  validateStudyMaterialInput,
  validateFacultyTeachingAssignment,
  checkDuplicateMaterial,
};
