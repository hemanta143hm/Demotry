const mongoose = require('mongoose');
const Program = require('../models/Program');
const Branch = require('../models/Branch');
const AcademicYear = require('../models/AcademicYear');
const Semester = require('../models/Semester');
const Subject = require('../models/Subject');
const Curriculum = require('../models/Curriculum');
const Syllabus = require('../models/Syllabus');

/**
 * Validates raw payload fields for syllabus creation and update.
 */
function validateSyllabusInput(data, isUpdate = false) {
  const errors = [];

  if (!data || typeof data !== 'object') {
    return {
      isValid: false,
      errors: ['Request payload must be a JSON object.'],
    };
  }

  // On creation, required academic reference fields
  if (!isUpdate) {
    if (!data.programId) errors.push('Program ID is required.');
    if (!data.branchId) errors.push('Branch ID is required.');
    if (!data.academicYearId) errors.push('Academic Year ID is required.');
    if (!data.semesterId) errors.push('Semester ID is required.');
    if (!data.subjectId) errors.push('Subject ID is required.');
  }

  // Title validation
  if (!isUpdate || data.title !== undefined) {
    if (!data.title || typeof data.title !== 'string' || data.title.trim().length < 2) {
      errors.push('Syllabus title is required and must be at least 2 characters long.');
    } else if (data.title.trim().length > 200) {
      errors.push('Syllabus title must not exceed 200 characters.');
    }
  }

  // Version validation
  if (data.version !== undefined) {
    const v = Number(data.version);
    if (!Number.isInteger(v) || v < 1) {
      errors.push('Syllabus version must be a positive integer (e.g. 1, 2, 3).');
    }
  }

  // Status validation
  if (data.status !== undefined) {
    const validStatuses = ['ACTIVE', 'INACTIVE', 'ARCHIVED'];
    if (!validStatuses.includes(data.status)) {
      errors.push(`Status must be one of: ${validStatuses.join(', ')}.`);
    }
  }

  // Units validation (configurable units)
  if (data.units !== undefined) {
    if (!Array.isArray(data.units)) {
      errors.push('Units must be an array of unit objects.');
    } else {
      data.units.forEach((unit, idx) => {
        if (!unit || typeof unit !== 'object') {
          errors.push(`Unit at index ${idx} must be an object.`);
        } else {
          if (!unit.unitNumber || isNaN(Number(unit.unitNumber)) || Number(unit.unitNumber) < 1) {
            errors.push(`Unit at index ${idx} must have a valid unitNumber >= 1.`);
          }
          if (!unit.title || typeof unit.title !== 'string' || unit.title.trim().length === 0) {
            errors.push(`Unit at index ${idx} requires a title.`);
          }
        }
      });
    }
  }

  // Reference Books validation
  if (data.referenceBooks !== undefined) {
    if (!Array.isArray(data.referenceBooks)) {
      errors.push('Reference books must be an array.');
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validates academic integrity and cross-entity relationships for a syllabus.
 */
async function validateSyllabusIntegrity(data, excludeSyllabusId = null) {
  const errors = [];

  // 1. Verify Program
  let program = null;
  if (data.programId) {
    program = await Program.findById(data.programId);
    if (!program) {
      errors.push('Selected Program does not exist.');
    }
  }

  // 2. Verify Branch
  let branch = null;
  if (data.branchId) {
    branch = await Branch.findById(data.branchId);
    if (!branch) {
      errors.push('Selected Branch does not exist.');
    } else if (program && branch.programId && branch.programId.toString() !== program._id.toString()) {
      errors.push(`Branch '${branch.name}' does not belong to Program '${program.name}'.`);
    }
  }

  // 3. Verify Academic Year
  let academicYear = null;
  if (data.academicYearId) {
    academicYear = await AcademicYear.findById(data.academicYearId);
    if (!academicYear) {
      errors.push('Selected Academic Year does not exist.');
    } else if (academicYear.status === 'INACTIVE') {
      errors.push(`Cannot link syllabus to an inactive Academic Year (${academicYear.name}).`);
    }
  }

  // 4. Verify Semester
  let semester = null;
  if (data.semesterId) {
    semester = await Semester.findById(data.semesterId);
    if (!semester) {
      errors.push('Selected Semester does not exist.');
    } else if (program && semester.programId && semester.programId.toString() !== program._id.toString()) {
      errors.push(`Semester does not belong to Program '${program.name}'.`);
    }
  }

  // 5. Verify Subject
  let subject = null;
  if (data.subjectId) {
    subject = await Subject.findById(data.subjectId);
    if (!subject) {
      errors.push('Selected Subject does not exist.');
    } else {
      // Semester match check
      if (subject.semesterId && semester && subject.semesterId.toString() !== semester._id.toString()) {
        errors.push(
          `Subject '${subject.subjectName}' is defined under a different semester and does not match Semester ${semester.semesterNumber || ''}.`
        );
      }

      // Branch match check: either direct branch match or listed in active Curriculum
      const branchMatches = branch && subject.branchId && subject.branchId.toString() === branch._id.toString();

      let curriculumMatches = false;
      if (!branchMatches && branch && semester) {
        const matchingCurriculums = await Curriculum.find({
          branchId: branch._id,
          semesterId: semester._id,
          status: 'ACTIVE',
        });

        for (const curr of matchingCurriculums) {
          if (curr.subjects && curr.subjects.some((sId) => sId.toString() === subject._id.toString())) {
            curriculumMatches = true;
            break;
          }
        }
      }

      if (!branchMatches && !curriculumMatches) {
        errors.push(
          `Subject '${subject.subjectName} (${subject.subjectCode})' does not belong to Branch '${branch ? branch.name : ''}' or its active curriculum.`
        );
      }
    }
  }

  // 6. Duplicate Version Prevention:
  // Program + Branch + Academic Year + Semester + Subject + Version
  if (
    errors.length === 0 &&
    data.programId &&
    data.branchId &&
    data.academicYearId &&
    data.semesterId &&
    data.subjectId
  ) {
    const versionToCheck = Number(data.version) || 1;
    const dupQuery = {
      programId: data.programId,
      branchId: data.branchId,
      academicYearId: data.academicYearId,
      semesterId: data.semesterId,
      subjectId: data.subjectId,
      version: versionToCheck,
    };

    if (excludeSyllabusId) {
      dupQuery._id = { $ne: excludeSyllabusId };
    }

    const existing = await Syllabus.findOne(dupQuery);
    if (existing) {
      errors.push(
        `A syllabus already exists for this Subject, Academic Year, and Semester at Version ${versionToCheck} (${existing.syllabusId}). Please increment the version.`
      );
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    entities: { program, branch, academicYear, semester, subject },
  };
}

module.exports = {
  validateSyllabusInput,
  validateSyllabusIntegrity,
};
