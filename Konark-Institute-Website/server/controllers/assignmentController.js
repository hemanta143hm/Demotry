/**
 * Konark Institute of Science and Technology (KIST)
 * Assignment Controller - Phase 12 Foundation
 */

const mongoose = require('mongoose');
const Assignment = require('../models/Assignment');
const TeachingAssignment = require('../models/TeachingAssignment');
const Faculty = require('../models/Faculty');
const Student = require('../models/Student');
const Subject = require('../models/Subject');
const Program = require('../models/Program');
const Branch = require('../models/Branch');
const AcademicYear = require('../models/AcademicYear');
const Semester = require('../models/Semester');

const { validateAssignmentInput } = require('../validators/assignmentValidator');

/**
 * Helper to resolve logged-in faculty
 */
async function resolveFaculty(user) {
  if (!user) return null;
  return await Faculty.findOne({
    $or: [
      { userId: user.userId },
      { facultyId: user.userId },
      { email: (user.email || '').toLowerCase() },
    ],
  });
}

/**
 * Helper to resolve logged-in student
 */
async function resolveStudent(user) {
  if (!user) return null;
  return await Student.findOne({
    $or: [
      { userId: user.userId },
      { studentId: user.userId },
      { email: (user.email || '').toLowerCase() },
    ],
  });
}

/**
 * POST /api/assignments
 * Creates a new Assignment.
 * Faculty can ONLY create assignments for active TeachingAssignments assigned to them.
 * Owner can create assignments with full administrative control.
 */
async function createAssignment(req, res, next) {
  try {
    const isOwner = req.user.role === 'OWNER';
    const isTeacher = req.user.role === 'TEACHER';

    if (!isOwner && !isTeacher) {
      return res.status(403).json({
        success: false,
        message: 'Only faculty members or administration can create assignments.',
      });
    }

    const validation = validateAssignmentInput(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.errors[0],
        errors: validation.errors,
      });
    }

    let facultyDoc = null;
    let targetTeachingAssignment = null;

    if (isTeacher) {
      facultyDoc = await resolveFaculty(req.user);
      if (!facultyDoc) {
        return res.status(404).json({
          success: false,
          message: 'Faculty profile not found for authenticated user.',
        });
      }

      if (facultyDoc.status !== 'ACTIVE') {
        return res.status(403).json({
          success: false,
          message: 'Inactive faculty members cannot create assignments.',
        });
      }

      // Verify TeachingAssignment
      if (req.body.teachingAssignmentId) {
        if (!mongoose.Types.ObjectId.isValid(req.body.teachingAssignmentId)) {
          return res.status(400).json({
            success: false,
            message: 'Invalid teachingAssignmentId format.',
          });
        }
        targetTeachingAssignment = await TeachingAssignment.findById(req.body.teachingAssignmentId);
      } else if (req.body.subjectId && req.body.section) {
        targetTeachingAssignment = await TeachingAssignment.findOne({
          facultyId: facultyDoc._id,
          subjectId: req.body.subjectId,
          section: req.body.section.trim().toUpperCase(),
          status: 'ACTIVE',
        });
      } else {
        return res.status(400).json({
          success: false,
          message: 'teachingAssignmentId or (subjectId and section) is required.',
        });
      }

      if (!targetTeachingAssignment) {
        return res.status(403).json({
          success: false,
          message: 'No active teaching assignment found for the selected subject and section.',
        });
      }

      if (targetTeachingAssignment.status !== 'ACTIVE') {
        return res.status(403).json({
          success: false,
          message: 'Cannot create an assignment for an INACTIVE teaching assignment.',
        });
      }

      // Verify ownership of the teaching assignment
      const assignedFacultyId = targetTeachingAssignment.facultyId._id || targetTeachingAssignment.facultyId;
      if (assignedFacultyId.toString() !== facultyDoc._id.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Forbidden. You are not assigned to teach this subject/section.',
        });
      }
    } else if (isOwner) {
      // Owner creating assignment
      if (req.body.teachingAssignmentId) {
        targetTeachingAssignment = await TeachingAssignment.findById(req.body.teachingAssignmentId);
        if (!targetTeachingAssignment) {
          return res.status(404).json({
            success: false,
            message: 'Specified teaching assignment not found.',
          });
        }
        facultyDoc = await Faculty.findById(targetTeachingAssignment.facultyId);
      } else {
        // Explicit IDs provided
        if (!req.body.facultyId || !req.body.subjectId || !req.body.programId || !req.body.branchId || !req.body.academicYearId || !req.body.semesterId || !req.body.section) {
          return res.status(400).json({
            success: false,
            message: 'Missing required academic hierarchy or faculty fields.',
          });
        }
        facultyDoc = await Faculty.findById(req.body.facultyId);
        if (!facultyDoc) {
          return res.status(404).json({
            success: false,
            message: 'Specified faculty not found.',
          });
        }
      }
    }

    // Extract academic fields from TeachingAssignment or explicit body
    const programId = targetTeachingAssignment ? targetTeachingAssignment.programId : req.body.programId;
    const departmentId = targetTeachingAssignment ? targetTeachingAssignment.departmentId : req.body.departmentId;
    const branchId = targetTeachingAssignment ? targetTeachingAssignment.branchId : req.body.branchId;
    const academicYearId = targetTeachingAssignment ? targetTeachingAssignment.academicYearId : req.body.academicYearId;
    const semesterId = targetTeachingAssignment ? targetTeachingAssignment.semesterId : req.body.semesterId;
    const subjectId = targetTeachingAssignment ? targetTeachingAssignment.subjectId : req.body.subjectId;
    const section = (targetTeachingAssignment ? targetTeachingAssignment.section : req.body.section).trim().toUpperCase();
    const facultyId = facultyDoc._id;
    const teachingAssignmentId = targetTeachingAssignment ? targetTeachingAssignment._id : null;

    // Verify academic entities exist
    const [program, branch, academicYear, semester, subject] = await Promise.all([
      Program.findById(programId),
      Branch.findById(branchId),
      AcademicYear.findById(academicYearId),
      Semester.findById(semesterId),
      Subject.findById(subjectId),
    ]);

    if (!program || !branch || !academicYear || !semester || !subject) {
      return res.status(400).json({
        success: false,
        message: 'Invalid academic hierarchy: one or more academic entities do not exist.',
      });
    }

    // Check duplicate assignment
    const existingDuplicate = await Assignment.findOne({
      facultyId,
      subjectId,
      section,
      academicYearId,
      semesterId,
      title: req.body.title.trim(),
    });

    if (existingDuplicate) {
      return res.status(409).json({
        success: false,
        message: 'An assignment with this title already exists for this subject, section, and semester.',
      });
    }

    // Create assignment
    const assignment = new Assignment({
      title: req.body.title.trim(),
      description: req.body.description ? req.body.description.trim() : '',
      instructions: req.body.instructions ? req.body.instructions.trim() : '',
      programId,
      departmentId: departmentId || branch.departmentId || null,
      branchId,
      academicYearId,
      semesterId,
      subjectId,
      facultyId,
      teachingAssignmentId,
      section,
      assignmentType: req.body.assignmentType || 'HOMEWORK',
      startDate: new Date(req.body.startDate),
      dueDate: new Date(req.body.dueDate),
      maximumMarks: req.body.maximumMarks !== undefined ? Number(req.body.maximumMarks) : 100,
      allowedFileTypes: Array.isArray(req.body.allowedFileTypes) ? req.body.allowedFileTypes : ['.pdf', '.doc', '.docx', '.zip', '.txt'],
      maxFileSize: req.body.maxFileSize ? Number(req.body.maxFileSize) : 25 * 1024 * 1024,
      submissionAllowed: req.body.submissionAllowed !== undefined ? Boolean(req.body.submissionAllowed) : true,
      lateSubmissionAllowed: req.body.lateSubmissionAllowed !== undefined ? Boolean(req.body.lateSubmissionAllowed) : false,
      status: req.body.status || 'DRAFT',
      createdBy: req.user.id || null,
      updatedBy: req.user.id || null,
    });

    await assignment.save();

    return res.status(201).json({
      success: true,
      message: 'Assignment created successfully.',
      data: assignment,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/assignments
 * Retrieves assignments.
 * Faculty sees ONLY their assignments.
 * Owner can filter by any parameters.
 */
async function getAssignments(req, res, next) {
  try {
    const isOwner = req.user.role === 'OWNER';
    const isTeacher = req.user.role === 'TEACHER';

    const filter = {};

    if (isTeacher) {
      const faculty = await resolveFaculty(req.user);
      if (!faculty) {
        return res.status(404).json({
          success: false,
          message: 'Faculty profile not found.',
        });
      }
      filter.facultyId = faculty._id;
    } else if (isOwner) {
      if (req.query.facultyId) filter.facultyId = req.query.facultyId;
      if (req.query.programId) filter.programId = req.query.programId;
      if (req.query.branchId) filter.branchId = req.query.branchId;
      if (req.query.academicYearId) filter.academicYearId = req.query.academicYearId;
      if (req.query.semesterId) filter.semesterId = req.query.semesterId;
    } else {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Use /api/students/me/assignments for student view.',
      });
    }

    if (req.query.subjectId) filter.subjectId = req.query.subjectId;
    if (req.query.section) filter.section = req.query.section.trim().toUpperCase();
    if (req.query.status) filter.status = req.query.status;
    if (req.query.assignmentType) filter.assignmentType = req.query.assignmentType;

    const assignments = await Assignment.find(filter)
      .populate('subjectId', 'subjectCode subjectName type credits')
      .populate('facultyId', 'facultyId name email department')
      .populate('programId', 'name shortName code')
      .populate('branchId', 'name code')
      .populate('semesterId', 'semesterNumber semesterCode semesterName')
      .populate('academicYearId', 'name isCurrent')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: assignments.length,
      data: assignments,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/assignments/my
 * Dedicated endpoint for logged-in faculty to retrieve their assignments
 */
async function getMyAssignments(req, res, next) {
  try {
    const faculty = await resolveFaculty(req.user);
    if (!faculty) {
      return res.status(404).json({
        success: false,
        message: 'Faculty profile not found for authenticated user.',
      });
    }

    const filter = { facultyId: faculty._id };
    if (req.query.status) filter.status = req.query.status;
    if (req.query.subjectId) filter.subjectId = req.query.subjectId;
    if (req.query.section) filter.section = req.query.section.trim().toUpperCase();

    const assignments = await Assignment.find(filter)
      .populate('subjectId', 'subjectCode subjectName type credits')
      .populate('facultyId', 'facultyId name email department')
      .populate('programId', 'name shortName code')
      .populate('branchId', 'name code')
      .populate('semesterId', 'semesterNumber semesterCode semesterName')
      .populate('academicYearId', 'name isCurrent')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: assignments.length,
      data: assignments,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/students/me/assignments
 * Student retrieves applicable PUBLISHED and CLOSED assignments for their class
 */
async function getStudentAssignments(req, res, next) {
  try {
    const student = await resolveStudent(req.user);
    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student profile not found for authenticated user.',
      });
    }

    // Build academic query matching student's enrollment
    const filter = {
      status: { $in: ['PUBLISHED', 'CLOSED'] },
      section: (student.section || 'A').trim().toUpperCase(),
    };

    if (student.programId) {
      filter.programId = student.programId;
    }
    if (student.branchId) {
      filter.branchId = student.branchId;
    }
    if (student.semesterId) {
      filter.semesterId = student.semesterId;
    }
    if (student.academicYearId) {
      filter.academicYearId = student.academicYearId;
    }

    const assignments = await Assignment.find(filter)
      .populate('subjectId', 'subjectCode subjectName type credits')
      .populate('facultyId', 'facultyId name email department')
      .populate('semesterId', 'semesterNumber semesterCode semesterName')
      .populate('academicYearId', 'name')
      .sort({ dueDate: 1 });

    return res.status(200).json({
      success: true,
      count: assignments.length,
      data: assignments,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/assignments/:id
 * Fetches single assignment details.
 * Students can only view published/closed assignments for their class.
 * Faculty can only view their own assignments (unless Owner).
 */
async function getAssignmentById(req, res, next) {
  try {
    const { id } = req.params;
    let query;
    if (mongoose.Types.ObjectId.isValid(id)) {
      query = { _id: id };
    } else {
      query = { assignmentId: id };
    }

    const assignment = await Assignment.findOne(query)
      .populate('subjectId', 'subjectCode subjectName type credits')
      .populate('facultyId', 'facultyId name email department')
      .populate('programId', 'name shortName code')
      .populate('branchId', 'name code')
      .populate('semesterId', 'semesterNumber semesterCode semesterName')
      .populate('academicYearId', 'name isCurrent');

    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: 'Assignment not found.',
      });
    }

    const isOwner = req.user.role === 'OWNER';
    const isTeacher = req.user.role === 'TEACHER';
    const isStudent = req.user.role === 'STUDENT';

    if (isTeacher) {
      const faculty = await resolveFaculty(req.user);
      if (!faculty || assignment.facultyId._id.toString() !== faculty._id.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You do not own this assignment.',
        });
      }
    } else if (isStudent) {
      if (!['PUBLISHED', 'CLOSED'].includes(assignment.status)) {
        return res.status(403).json({
          success: false,
          message: 'Assignment is not currently accessible to students.',
        });
      }

      const student = await resolveStudent(req.user);
      if (!student) {
        return res.status(404).json({
          success: false,
          message: 'Student profile not found.',
        });
      }

      // Check section and academic match
      const studentSection = (student.section || 'A').trim().toUpperCase();
      if (assignment.section !== studentSection) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. This assignment belongs to a different section.',
        });
      }

      if (student.branchId && assignment.branchId._id.toString() !== student.branchId.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. This assignment belongs to a different branch.',
        });
      }

      if (student.semesterId && assignment.semesterId._id.toString() !== student.semesterId.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. This assignment belongs to a different semester.',
        });
      }
    }

    return res.status(200).json({
      success: true,
      data: assignment,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /api/assignments/:id
 * Updates an assignment
 */
async function updateAssignment(req, res, next) {
  try {
    const { id } = req.params;
    const assignment = await Assignment.findById(id);

    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: 'Assignment not found.',
      });
    }

    const isOwner = req.user.role === 'OWNER';
    const isTeacher = req.user.role === 'TEACHER';

    if (isTeacher) {
      const faculty = await resolveFaculty(req.user);
      if (!faculty || assignment.facultyId.toString() !== faculty._id.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You can only edit your own assignments.',
        });
      }
    } else if (!isOwner) {
      return res.status(403).json({
        success: false,
        message: 'Access denied.',
      });
    }

    // Validate update fields if present
    if (req.body.title !== undefined) {
      if (!req.body.title.trim() || req.body.title.trim().length > 200) {
        return res.status(400).json({
          success: false,
          message: 'Assignment title must be between 1 and 200 characters.',
        });
      }
      assignment.title = req.body.title.trim();
    }

    if (req.body.description !== undefined) assignment.description = req.body.description.trim();
    if (req.body.instructions !== undefined) assignment.instructions = req.body.instructions.trim();

    const start = req.body.startDate ? new Date(req.body.startDate) : assignment.startDate;
    const due = req.body.dueDate ? new Date(req.body.dueDate) : assignment.dueDate;

    if (start >= due) {
      return res.status(400).json({
        success: false,
        message: 'Start date must be strictly before due date.',
      });
    }

    if (req.body.startDate) assignment.startDate = start;
    if (req.body.dueDate) assignment.dueDate = due;

    if (req.body.maximumMarks !== undefined) {
      const marks = Number(req.body.maximumMarks);
      if (isNaN(marks) || marks < 0) {
        return res.status(400).json({
          success: false,
          message: 'Maximum marks must be a non-negative number (>= 0).',
        });
      }
      assignment.maximumMarks = marks;
    }

    if (req.body.allowedFileTypes && Array.isArray(req.body.allowedFileTypes)) {
      assignment.allowedFileTypes = req.body.allowedFileTypes;
    }

    if (req.body.maxFileSize !== undefined) {
      assignment.maxFileSize = Number(req.body.maxFileSize);
    }

    if (req.body.submissionAllowed !== undefined) {
      assignment.submissionAllowed = Boolean(req.body.submissionAllowed);
    }

    if (req.body.lateSubmissionAllowed !== undefined) {
      assignment.lateSubmissionAllowed = Boolean(req.body.lateSubmissionAllowed);
    }

    if (req.body.status !== undefined) {
      const validStatuses = ['DRAFT', 'PUBLISHED', 'CLOSED', 'ARCHIVED'];
      if (!validStatuses.includes(req.body.status)) {
        return res.status(400).json({
          success: false,
          message: `Invalid status. Must be one of: ${validStatuses.join(', ')}`,
        });
      }
      assignment.status = req.body.status;
    }

    assignment.updatedBy = req.user.id || null;
    await assignment.save();

    return res.status(200).json({
      success: true,
      message: 'Assignment updated successfully.',
      data: assignment,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/assignments/:id/status
 * Updates status of an assignment (e.g. DRAFT -> PUBLISHED -> CLOSED -> ARCHIVED)
 */
async function updateAssignmentStatus(req, res, next) {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const validStatuses = ['DRAFT', 'PUBLISHED', 'CLOSED', 'ARCHIVED'];
    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Must be one of: ${validStatuses.join(', ')}`,
      });
    }

    const assignment = await Assignment.findById(id);
    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: 'Assignment not found.',
      });
    }

    const isOwner = req.user.role === 'OWNER';
    const isTeacher = req.user.role === 'TEACHER';

    if (isTeacher) {
      const faculty = await resolveFaculty(req.user);
      if (!faculty || assignment.facultyId.toString() !== faculty._id.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You can only update your own assignments.',
        });
      }
    } else if (!isOwner) {
      return res.status(403).json({
        success: false,
        message: 'Access denied.',
      });
    }

    assignment.status = status;
    assignment.updatedBy = req.user.id || null;
    await assignment.save();

    return res.status(200).json({
      success: true,
      message: `Assignment status updated to ${status}.`,
      data: assignment,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createAssignment,
  getAssignments,
  getMyAssignments,
  getStudentAssignments,
  getAssignmentById,
  updateAssignment,
  updateAssignmentStatus,
};
