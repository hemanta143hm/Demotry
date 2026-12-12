/**
 * Konark Institute of Science and Technology (KIST)
 * Project Controller - Phase 12 Step 3
 * Student Project Management & Faculty Mentor Review System
 */

const mongoose = require('mongoose');
const Project = require('../models/Project');
const Student = require('../models/Student');
const Faculty = require('../models/Faculty');
const Semester = require('../models/Semester');
const Program = require('../models/Program');
const Branch = require('../models/Branch');
const AcademicYear = require('../models/AcademicYear');

const {
  validateProjectInput,
  validateProjectReviewInput,
} = require('../validators/projectValidator');

/**
 * Helper: Resolve logged-in student from req.user JWT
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
 * Helper: Resolve logged-in faculty from req.user JWT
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
 * POST /api/projects
 * Student creates their own project.
 * Academic context (program, branch, academicYear, studentId, userId) derived strictly from authenticated Student profile.
 */
async function createProject(req, res, next) {
  try {
    if (req.user.role !== 'STUDENT') {
      return res.status(403).json({
        success: false,
        message: 'Only students can create projects.',
      });
    }

    const student = await resolveStudent(req.user);
    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student profile not found for authenticated user.',
      });
    }

    // Input validation
    const validation = validateProjectInput(req.body, false);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.errors[0],
        errors: validation.errors,
      });
    }

    // Resolve semester
    let semesterId = req.body.semesterId || student.semesterId;
    if (!semesterId) {
      return res.status(400).json({
        success: false,
        message: 'Semester is required.',
      });
    }
    const semesterDoc = await Semester.findById(semesterId);
    if (!semesterDoc) {
      return res.status(400).json({
        success: false,
        message: 'Invalid semester specified. Semester does not exist.',
      });
    }

    // Resolve academic context from Student
    let programId = student.programId;
    if (!programId) {
      const prog = await Program.findOne({ $or: [{ name: student.program }, { shortName: student.program }] });
      if (prog) programId = prog._id;
    }
    let branchId = student.branchId;
    if (!branchId) {
      const br = await Branch.findOne({ $or: [{ name: student.branch }, { shortName: student.branch }, { code: student.branch }] });
      if (br) branchId = br._id;
    }
    let academicYearId = student.academicYearId;
    if (!academicYearId) {
      const ay = await AcademicYear.findOne({ isCurrent: true }) || await AcademicYear.findOne({ status: 'ACTIVE' }).sort({ createdAt: -1 });
      if (ay) academicYearId = ay._id;
    }

    if (!programId || !branchId || !academicYearId) {
      return res.status(400).json({
        success: false,
        message: 'Academic profile is incomplete. Please contact the administrator.',
      });
    }

    // Mentor validation if supplied
    let mentorFacultyDoc = null;
    if (req.body.mentorFacultyId) {
      mentorFacultyDoc = await Faculty.findById(req.body.mentorFacultyId);
      if (!mentorFacultyDoc) {
        return res.status(400).json({
          success: false,
          message: 'Selected mentor faculty does not exist.',
        });
      }
      if (mentorFacultyDoc.status !== 'ACTIVE') {
        return res.status(400).json({
          success: false,
          message: 'Selected mentor faculty is currently inactive and cannot be assigned.',
        });
      }
    }

    // Format technology stack
    let techStack = [];
    if (Array.isArray(req.body.technologyStack)) {
      techStack = req.body.technologyStack.map(t => String(t).trim()).filter(Boolean);
    } else if (typeof req.body.technologyStack === 'string') {
      techStack = req.body.technologyStack.split(',').map(t => t.trim()).filter(Boolean);
    }

    const project = new Project({
      studentId: student._id,
      userId: req.user.userId || student.userId,
      programId,
      branchId,
      academicYearId,
      semesterId: semesterDoc._id,
      title: req.body.title.trim(),
      description: req.body.description.trim(),
      projectType: req.body.projectType || 'MINI_PROJECT',
      technologyStack: techStack,
      githubUrl: req.body.githubUrl ? req.body.githubUrl.trim() : '',
      liveUrl: req.body.liveUrl ? req.body.liveUrl.trim() : '',
      documentationReference: req.body.documentationReference ? req.body.documentationReference.trim() : '',
      mentorFacultyId: mentorFacultyDoc ? mentorFacultyDoc._id : null,
      status: req.body.status || 'PLANNED',
      startDate: req.body.startDate ? new Date(req.body.startDate) : null,
      endDate: req.body.endDate ? new Date(req.body.endDate) : null,
      reviewStatus: 'PENDING',
      createdBy: req.user.userId,
      updatedBy: req.user.userId,
    });

    await project.save();

    const populatedProject = await Project.findById(project._id)
      .populate('studentId', 'studentId rollNumber name email section')
      .populate('mentorFacultyId', 'facultyId name email designation department')
      .populate('programId', 'name shortName')
      .populate('branchId', 'name code shortName')
      .populate('semesterId', 'semesterNumber semesterName')
      .populate('academicYearId', 'name')
      .lean();

    return res.status(201).json({
      success: true,
      message: 'Project created successfully.',
      project: populatedProject,
      data: populatedProject,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/projects/my
 * Student views their own projects only
 */
async function getMyProjects(req, res, next) {
  try {
    if (req.user.role !== 'STUDENT') {
      return res.status(403).json({
        success: false,
        message: 'Only students can access their personal projects.',
      });
    }

    const student = await resolveStudent(req.user);
    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student profile not found.',
      });
    }

    const filter = { studentId: student._id };
    if (req.query.status) {
      filter.status = req.query.status;
    }
    if (req.query.projectType) {
      filter.projectType = req.query.projectType;
    }

    const projects = await Project.find(filter)
      .populate('mentorFacultyId', 'facultyId name email designation department')
      .populate('programId', 'name shortName')
      .populate('branchId', 'name code')
      .populate('semesterId', 'semesterNumber')
      .populate('academicYearId', 'name')
      .sort({ createdAt: -1 })
      .lean();

    // Sanitize credentials
    projects.forEach(p => {
      if (p.mentorFacultyId) {
        delete p.mentorFacultyId.password;
        delete p.mentorFacultyId.passwordHash;
      }
    });

    return res.status(200).json({
      success: true,
      count: projects.length,
      projects,
      data: projects,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/projects/:id
 * Retrieve single project details with strict ownership / role check
 */
async function getProjectById(req, res, next) {
  try {
    const { id } = req.params;
    let project = null;

    if (mongoose.Types.ObjectId.isValid(id)) {
      project = await Project.findById(id)
        .populate('studentId', 'studentId rollNumber name email section branchId')
        .populate('mentorFacultyId', 'facultyId name email designation department')
        .populate('programId', 'name shortName')
        .populate('branchId', 'name code')
        .populate('semesterId', 'semesterNumber semesterName')
        .populate('academicYearId', 'name')
        .populate('reviewedBy', 'facultyId name')
        .lean();
    } else {
      project = await Project.findOne({ projectId: id.toUpperCase() })
        .populate('studentId', 'studentId rollNumber name email section branchId')
        .populate('mentorFacultyId', 'facultyId name email designation department')
        .populate('programId', 'name shortName')
        .populate('branchId', 'name code')
        .populate('semesterId', 'semesterNumber semesterName')
        .populate('academicYearId', 'name')
        .populate('reviewedBy', 'facultyId name')
        .lean();
    }

    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found.',
      });
    }

    // Security & Ownership
    if (req.user.role === 'STUDENT') {
      const student = await resolveStudent(req.user);
      if (!student || project.studentId._id.toString() !== student._id.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You cannot view another student’s private project.',
        });
      }
    } else if (req.user.role === 'TEACHER') {
      const faculty = await resolveFaculty(req.user);
      if (!faculty || !project.mentorFacultyId || project.mentorFacultyId._id.toString() !== faculty._id.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You are not the assigned mentor for this project.',
        });
      }
    } else if (req.user.role !== 'OWNER') {
      return res.status(403).json({
        success: false,
        message: 'Access denied.',
      });
    }

    // Clean credentials
    if (project.studentId) {
      delete project.studentId.password;
      delete project.studentId.passwordHash;
    }
    if (project.mentorFacultyId) {
      delete project.mentorFacultyId.password;
      delete project.mentorFacultyId.passwordHash;
    }

    return res.status(200).json({
      success: true,
      project,
      data: project,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /api/projects/:id
 * Edit project. Students can only edit their own project. Owner has admin edit rights.
 */
async function updateProject(req, res, next) {
  try {
    const { id } = req.params;
    const project = await Project.findById(id);

    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found.',
      });
    }

    // Ownership verification
    if (req.user.role === 'STUDENT') {
      const student = await resolveStudent(req.user);
      if (!student || project.studentId.toString() !== student._id.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You cannot edit another student’s project.',
        });
      }
    } else if (req.user.role !== 'OWNER') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Only project author or owner can modify project details.',
      });
    }

    // Input validation
    const validation = validateProjectInput(req.body, true);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.errors[0],
        errors: validation.errors,
      });
    }

    // Update mutable fields
    if (req.body.title !== undefined) project.title = req.body.title.trim();
    if (req.body.description !== undefined) project.description = req.body.description.trim();
    if (req.body.projectType !== undefined) project.projectType = req.body.projectType;
    if (req.body.githubUrl !== undefined) project.githubUrl = req.body.githubUrl.trim();
    if (req.body.liveUrl !== undefined) project.liveUrl = req.body.liveUrl.trim();
    if (req.body.documentationReference !== undefined) project.documentationReference = req.body.documentationReference.trim();
    if (req.body.startDate !== undefined) project.startDate = req.body.startDate ? new Date(req.body.startDate) : null;
    if (req.body.endDate !== undefined) project.endDate = req.body.endDate ? new Date(req.body.endDate) : null;
    if (req.body.status !== undefined) project.status = req.body.status;

    // Technology stack update
    if (req.body.technologyStack !== undefined) {
      if (Array.isArray(req.body.technologyStack)) {
        project.technologyStack = req.body.technologyStack.map(t => String(t).trim()).filter(Boolean);
      } else if (typeof req.body.technologyStack === 'string') {
        project.technologyStack = req.body.technologyStack.split(',').map(t => t.trim()).filter(Boolean);
      }
    }

    // Mentor update check
    if (req.body.mentorFacultyId !== undefined) {
      if (req.body.mentorFacultyId) {
        const mentorDoc = await Faculty.findById(req.body.mentorFacultyId);
        if (!mentorDoc || mentorDoc.status !== 'ACTIVE') {
          return res.status(400).json({
            success: false,
            message: 'Selected mentor faculty is invalid or inactive.',
          });
        }
        project.mentorFacultyId = mentorDoc._id;
      } else {
        project.mentorFacultyId = null;
      }
    }

    project.updatedBy = req.user.userId;
    project.updatedAt = new Date();
    await project.save();

    const updated = await Project.findById(project._id)
      .populate('studentId', 'studentId rollNumber name email section')
      .populate('mentorFacultyId', 'facultyId name email designation department')
      .populate('programId', 'name shortName')
      .populate('branchId', 'name code')
      .populate('semesterId', 'semesterNumber')
      .lean();

    return res.status(200).json({
      success: true,
      message: 'Project updated successfully.',
      project: updated,
      data: updated,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/projects/:id/status
 * Updates project status (e.g. PLANNED -> ONGOING -> SUBMITTED -> COMPLETED -> ARCHIVED)
 */
async function updateProjectStatus(req, res, next) {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const validStatuses = ['PLANNED', 'ONGOING', 'SUBMITTED', 'COMPLETED', 'ARCHIVED'];
    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Must be one of: ${validStatuses.join(', ')}`,
      });
    }

    const project = await Project.findById(id);
    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found.',
      });
    }

    // Check permissions
    if (req.user.role === 'STUDENT') {
      const student = await resolveStudent(req.user);
      if (!student || project.studentId.toString() !== student._id.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You cannot modify status of another student’s project.',
        });
      }
    } else if (req.user.role === 'TEACHER') {
      const faculty = await resolveFaculty(req.user);
      if (!faculty || !project.mentorFacultyId || project.mentorFacultyId.toString() !== faculty._id.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You can only update projects you mentor.',
        });
      }
    } else if (req.user.role !== 'OWNER') {
      return res.status(403).json({
        success: false,
        message: 'Access denied.',
      });
    }

    project.status = status;
    project.updatedBy = req.user.userId;
    project.updatedAt = new Date();
    await project.save();

    return res.status(200).json({
      success: true,
      message: `Project status updated to ${status}.`,
      project,
      data: project,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/projects/:id
 * Soft deletion: Archives project rather than permanently destroying record
 */
async function archiveProject(req, res, next) {
  try {
    const { id } = req.params;
    const project = await Project.findById(id);

    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found.',
      });
    }

    if (req.user.role === 'STUDENT') {
      const student = await resolveStudent(req.user);
      if (!student || project.studentId.toString() !== student._id.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You cannot archive another student’s project.',
        });
      }
    } else if (req.user.role !== 'OWNER') {
      return res.status(403).json({
        success: false,
        message: 'Access denied.',
      });
    }

    project.status = 'ARCHIVED';
    project.updatedBy = req.user.userId;
    await project.save();

    return res.status(200).json({
      success: true,
      message: 'Project archived successfully.',
      project,
      data: project,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/faculty/me/projects
 * Faculty retrieves all projects where they are assigned as mentor
 */
async function getFacultyMentoredProjects(req, res, next) {
  try {
    if (req.user.role !== 'TEACHER' && req.user.role !== 'OWNER') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Faculty access required.',
      });
    }

    const faculty = await resolveFaculty(req.user);
    if (!faculty) {
      return res.status(404).json({
        success: false,
        message: 'Faculty profile not found for authenticated user.',
      });
    }

    const filter = { mentorFacultyId: faculty._id };
    if (req.query.status) {
      filter.status = req.query.status;
    }
    if (req.query.reviewStatus) {
      filter.reviewStatus = req.query.reviewStatus;
    }

    const projects = await Project.find(filter)
      .populate('studentId', 'studentId rollNumber name email section branchId')
      .populate('programId', 'name shortName')
      .populate('branchId', 'name code')
      .populate('semesterId', 'semesterNumber')
      .populate('academicYearId', 'name')
      .sort({ createdAt: -1 })
      .lean();

    // Sanitize credentials
    projects.forEach(p => {
      if (p.studentId) {
        delete p.studentId.password;
        delete p.studentId.passwordHash;
      }
    });

    return res.status(200).json({
      success: true,
      count: projects.length,
      projects,
      data: projects,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/faculty/me/projects/:id
 * Faculty view specific project they mentor
 */
async function getFacultyMentoredProjectById(req, res, next) {
  try {
    const { id } = req.params;
    const faculty = await resolveFaculty(req.user);
    if (!faculty) {
      return res.status(404).json({
        success: false,
        message: 'Faculty profile not found.',
      });
    }

    const project = await Project.findOne({
      _id: id,
      mentorFacultyId: faculty._id,
    })
      .populate('studentId', 'studentId rollNumber name email section branchId')
      .populate('programId', 'name shortName')
      .populate('branchId', 'name code')
      .populate('semesterId', 'semesterNumber')
      .populate('academicYearId', 'name')
      .lean();

    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found or you are not assigned as mentor for this project.',
      });
    }

    if (project.studentId) {
      delete project.studentId.password;
      delete project.studentId.passwordHash;
    }

    return res.status(200).json({
      success: true,
      project,
      data: project,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /api/faculty/me/projects/:id/review
 * Faculty submits mentor evaluation/feedback and review status
 */
async function reviewProject(req, res, next) {
  try {
    const { id } = req.params;
    const faculty = await resolveFaculty(req.user);
    if (!faculty) {
      return res.status(404).json({
        success: false,
        message: 'Faculty profile not found.',
      });
    }

    const project = await Project.findById(id);
    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found.',
      });
    }

    // Ownership check: must be assigned mentor
    if (project.mentorFacultyId.toString() !== faculty._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You are not authorized to review a project you do not mentor.',
      });
    }

    // Validation
    const validation = validateProjectReviewInput(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.errors[0],
        errors: validation.errors,
      });
    }

    project.reviewStatus = req.body.reviewStatus;
    if (req.body.mentorFeedback !== undefined) {
      project.mentorFeedback = req.body.mentorFeedback.trim();
    }
    if (req.body.reviewRemarks !== undefined) {
      project.reviewRemarks = req.body.reviewRemarks.trim();
    }
    project.reviewedBy = faculty._id;
    project.reviewedAt = new Date();
    project.updatedBy = req.user.userId;

    await project.save();

    const updated = await Project.findById(project._id)
      .populate('studentId', 'studentId rollNumber name email section')
      .populate('mentorFacultyId', 'facultyId name email designation department')
      .lean();

    return res.status(200).json({
      success: true,
      message: 'Project review submitted successfully.',
      project: updated,
      data: updated,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/projects
 * Owner retrieves all institutional projects with rich filters
 */
async function getAllProjects(req, res, next) {
  try {
    if (req.user.role !== 'OWNER') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Owner privilege required.',
      });
    }

    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.projectType) filter.projectType = req.query.projectType;
    if (req.query.reviewStatus) filter.reviewStatus = req.query.reviewStatus;
    if (req.query.programId) filter.programId = req.query.programId;
    if (req.query.branchId) filter.branchId = req.query.branchId;
    if (req.query.academicYearId) filter.academicYearId = req.query.academicYearId;
    if (req.query.semesterId) filter.semesterId = req.query.semesterId;
    if (req.query.mentorFacultyId) filter.mentorFacultyId = req.query.mentorFacultyId;

    if (req.query.search) {
      const q = req.query.search.trim();
      filter.$or = [
        { title: { $regex: q, $options: 'i' } },
        { projectId: { $regex: q, $options: 'i' } },
        { technologyStack: { $regex: q, $options: 'i' } },
      ];
    }

    const projects = await Project.find(filter)
      .populate('studentId', 'studentId rollNumber name email section branchId')
      .populate('mentorFacultyId', 'facultyId name email designation department')
      .populate('programId', 'name shortName')
      .populate('branchId', 'name code')
      .populate('semesterId', 'semesterNumber')
      .populate('academicYearId', 'name')
      .sort({ createdAt: -1 })
      .lean();

    // Sanitize credentials
    projects.forEach(p => {
      if (p.studentId) {
        delete p.studentId.password;
        delete p.studentId.passwordHash;
      }
      if (p.mentorFacultyId) {
        delete p.mentorFacultyId.password;
        delete p.mentorFacultyId.passwordHash;
      }
    });

    return res.status(200).json({
      success: true,
      count: projects.length,
      projects,
      data: projects,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/projects/mentors/available
 * Fetch active mentors for dropdown, optionally prioritizing by department/branch
 */
async function getAvailableMentors(req, res, next) {
  try {
    const filter = { status: 'ACTIVE' };
    if (req.query.department) {
      filter.department = req.query.department;
    }

    const facultyList = await Faculty.find(filter)
      .select('facultyId name email designation department branch')
      .sort({ name: 1 })
      .lean();

    return res.status(200).json({
      success: true,
      count: facultyList.length,
      mentors: facultyList,
      data: facultyList,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createProject,
  getMyProjects,
  getProjectById,
  updateProject,
  updateProjectStatus,
  archiveProject,
  getFacultyMentoredProjects,
  getFacultyMentoredProjectById,
  reviewProject,
  getAllProjects,
  getAvailableMentors,
};
