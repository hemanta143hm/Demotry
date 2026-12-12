const Faculty = require('../models/Faculty');
const Program = require('../models/Program');
const Branch = require('../models/Branch');
const AcademicYear = require('../models/AcademicYear');
const Semester = require('../models/Semester');
const Subject = require('../models/Subject');
const Curriculum = require('../models/Curriculum');
const TeachingAssignment = require('../models/TeachingAssignment');

/**
 * Validates input syntax for Teaching Assignment
 */
const validateTeachingAssignmentInput = (data, isUpdate = false) => {
  const errors = [];

  if (!isUpdate || data.facultyId !== undefined) {
    if (!data.facultyId || typeof data.facultyId !== 'string' || !data.facultyId.trim()) {
      errors.push('Faculty selection is required.');
    }
  }

  if (!isUpdate || data.programId !== undefined) {
    if (!data.programId || typeof data.programId !== 'string' || !data.programId.trim()) {
      errors.push('Program selection is required.');
    }
  }

  if (!isUpdate || data.branchId !== undefined) {
    if (!data.branchId || typeof data.branchId !== 'string' || !data.branchId.trim()) {
      errors.push('Branch selection is required.');
    }
  }

  if (!isUpdate || data.academicYearId !== undefined) {
    if (!data.academicYearId || typeof data.academicYearId !== 'string' || !data.academicYearId.trim()) {
      errors.push('Academic Year selection is required.');
    }
  }

  if (!isUpdate || data.semesterId !== undefined) {
    if (!data.semesterId || typeof data.semesterId !== 'string' || !data.semesterId.trim()) {
      errors.push('Semester selection is required.');
    }
  }

  if (!isUpdate || data.subjectId !== undefined) {
    if (!data.subjectId || typeof data.subjectId !== 'string' || !data.subjectId.trim()) {
      errors.push('Subject selection is required.');
    }
  }

  if (!isUpdate || data.section !== undefined) {
    if (!data.section || typeof data.section !== 'string' || !data.section.trim()) {
      errors.push('Class Section is required (e.g. A, B, C).');
    }
  }

  if (data.component !== undefined) {
    const validComponents = ['THEORY', 'LAB', 'PRACTICAL', 'TUTORIAL', 'PROJECT', 'SEMINAR'];
    if (!validComponents.includes(String(data.component).toUpperCase().trim())) {
      errors.push(`Component must be one of: ${validComponents.join(', ')}.`);
    }
  }

  if (data.status !== undefined) {
    const validStatuses = ['ACTIVE', 'INACTIVE', 'COMPLETED'];
    if (!validStatuses.includes(String(data.status).toUpperCase().trim())) {
      errors.push(`Status must be one of: ${validStatuses.join(', ')}.`);
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    message: errors.length > 0 ? errors[0] : null,
  };
};

/**
 * Validates deep academic relationships and integrity:
 * - Faculty exists and is ACTIVE
 * - Program, Branch, AcademicYear, Semester exist
 * - Branch belongs to Program
 * - Subject belongs to Branch or to the active Curriculum for Program + Branch + Semester
 * - Duplicate assignment prevention
 */
const validateAcademicIntegrity = async (data, excludeId = null) => {
  const errors = [];

  // 1. Validate Faculty
  let faculty = null;
  if (data.facultyId) {
    faculty = await Faculty.findById(data.facultyId);
    if (!faculty) {
      errors.push('Selected faculty record does not exist in the database.');
    } else if (faculty.status !== 'ACTIVE') {
      errors.push(`Cannot assign teaching duties to faculty with status: ${faculty.status}.`);
    }
  }

  // 2. Validate Program
  let program = null;
  if (data.programId) {
    program = await Program.findById(data.programId);
    if (!program) {
      errors.push('Selected Academic Program does not exist.');
    }
  }

  // 3. Validate Branch & verify it belongs to Program
  let branch = null;
  if (data.branchId) {
    branch = await Branch.findById(data.branchId);
    if (!branch) {
      errors.push('Selected Branch does not exist.');
    } else if (program && branch.programId && branch.programId.toString() !== program._id.toString()) {
      errors.push(`Branch '${branch.name}' does not belong to Program '${program.name}'.`);
    }
  }

  // Cross-branch check: Reject CSE faculty assigned to Mechanical branch/subject
  if (faculty && branch) {
    if (faculty.branchId && faculty.branchId.toString() !== branch._id.toString()) {
      errors.push(`Faculty belongs to a different branch and cannot be assigned to '${branch.name}'.`);
    } else if (faculty.branch && branch.name) {
      const facB = faculty.branch.toLowerCase().trim();
      const brB = branch.name.toLowerCase().trim();
      const brShort = (branch.shortName || '').toLowerCase().trim();
      const brCode = (branch.code || '').toLowerCase().trim();
      const isMatch =
        facB === brB ||
        (brShort && (facB.includes(brShort) || brShort.includes(facB))) ||
        (brCode && (facB.includes(brCode) || brCode.includes(facB))) ||
        facB.includes(brB) ||
        brB.includes(facB);
      if (!isMatch) {
        errors.push(`Faculty from '${faculty.branch}' cannot be assigned to '${branch.name}' subjects.`);
      }
    }
  }

  // 4. Validate Academic Year
  let academicYear = null;
  if (data.academicYearId) {
    academicYear = await AcademicYear.findById(data.academicYearId);
    if (!academicYear) {
      errors.push('Selected Academic Year does not exist.');
    } else if (academicYear.status && academicYear.status === 'INACTIVE') {
      errors.push(`Cannot assign teaching duties in an inactive Academic Year (${academicYear.name}).`);
    }
  }

  // 5. Validate Semester
  let semester = null;
  if (data.semesterId) {
    semester = await Semester.findById(data.semesterId);
    if (!semester) {
      errors.push('Selected Semester does not exist.');
    } else if (program && semester.programId && semester.programId.toString() !== program._id.toString()) {
      errors.push(`Semester does not belong to Program '${program.name}'.`);
    } else if (academicYear && semester.academicYearId && semester.academicYearId.toString() !== academicYear._id.toString()) {
      errors.push(`Selected Semester does not match Academic Year '${academicYear.name}'.`);
    }
  }

  // 6. Validate Subject and its academic connection to Branch/Curriculum
  let subject = null;
  if (data.subjectId) {
    subject = await Subject.findById(data.subjectId);
    if (!subject) {
      errors.push('Selected Subject does not exist.');
    } else if (subject.status && subject.status === 'INACTIVE') {
      errors.push(`Cannot assign inactive subject '${subject.subjectName} (${subject.subjectCode})'.`);
    } else {
      // Check semester match if subject defines a specific semester
      if (subject.semesterId && semester && subject.semesterId.toString() !== semester._id.toString()) {
        errors.push(
          `Subject '${subject.subjectName}' belongs to a different semester scheme and cannot be assigned to Semester ${semester.semesterNumber || ''}.`
        );
      }

      // Check subject association:
      // A) Direct branch match
      const branchMatches = branch && subject.branchId && subject.branchId.toString() === branch._id.toString();

      // B) Or check Curriculum for program + branch + semester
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

      // If neither branch nor curriculum matches, reject
      if (!branchMatches && !curriculumMatches) {
        errors.push(
          `Subject '${subject.subjectName} (${subject.subjectCode})' does not belong to the selected Branch or active Curriculum semester scheme.`
        );
      }
    }
  }

  // 7. Duplicate Check: identical active assignment for same faculty, subject, semester, academic year, section, component
  if (
    errors.length === 0 &&
    data.facultyId &&
    data.subjectId &&
    data.semesterId &&
    data.academicYearId
  ) {
    const section = (data.section || 'A').toUpperCase().trim();
    const component = (data.component || 'THEORY').toUpperCase().trim();

    const dupQuery = {
      facultyId: data.facultyId,
      subjectId: data.subjectId,
      semesterId: data.semesterId,
      academicYearId: data.academicYearId,
      section: section,
      component: component,
      status: 'ACTIVE',
    };

    if (excludeId) {
      dupQuery._id = { $ne: excludeId };
    }

    const existing = await TeachingAssignment.findOne(dupQuery);
    if (existing) {
      errors.push(
        `This faculty is already actively assigned to '${subject.subjectName}' for Section ${section} (${component}) in this academic semester.`
      );
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    message: errors.length > 0 ? errors[0] : null,
    entities: {
      faculty,
      program,
      branch,
      academicYear,
      semester,
      subject,
    },
  };
};

module.exports = {
  validateTeachingAssignmentInput,
  validateAcademicIntegrity,
};
