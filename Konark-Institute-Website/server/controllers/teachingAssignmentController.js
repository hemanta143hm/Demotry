const TeachingAssignment = require('../models/TeachingAssignment');
const Faculty = require('../models/Faculty');
const Subject = require('../models/Subject');
const Program = require('../models/Program');
const Branch = require('../models/Branch');
const Semester = require('../models/Semester');
const AcademicYear = require('../models/AcademicYear');
const { generateTeachingAssignmentId } = require('../utils/assignmentIdGenerator');
const {
  validateTeachingAssignmentInput,
  validateAcademicIntegrity,
} = require('../validators/teachingAssignmentValidator');

/**
 * POST /api/teaching-assignments
 * Create a new Teaching Assignment (OWNER only)
 */
const createTeachingAssignment = async (req, res, next) => {
  try {
    const data = req.body;

    // 1. Basic validation
    const basicValidation = validateTeachingAssignmentInput(data);
    if (!basicValidation.isValid) {
      return res.status(400).json({
        success: false,
        message: basicValidation.message,
        errors: basicValidation.errors,
      });
    }

    // 2. Relational and academic integrity validation
    const integrity = await validateAcademicIntegrity(data);
    if (!integrity.isValid) {
      return res.status(400).json({
        success: false,
        message: integrity.message,
        errors: integrity.errors,
      });
    }

    const { faculty, program, branch, academicYear, semester, subject } = integrity.entities;

    // 3. Generate unique Assignment ID
    const assignmentId = (data.assignmentId || '').trim().toUpperCase() || (await generateTeachingAssignmentId());

    // 4. Create Teaching Assignment document
    const section = (data.section || 'A').toUpperCase().trim();
    const component = (data.component || subject.subjectType || 'THEORY').toUpperCase().trim();

    const assignment = new TeachingAssignment({
      assignmentId,
      facultyId: faculty._id,
      programId: program._id,
      departmentId: branch.departmentId || faculty.departmentId || null,
      branchId: branch._id,
      academicYearId: academicYear._id,
      semesterId: semester._id,
      subjectId: subject._id,
      curriculumId: data.curriculumId || null,
      section: section,
      batch: (data.batch || '').trim(),
      component: component,
      academicYear: academicYear.name || '2026-2027',
      assignedDate: data.assignedDate ? new Date(data.assignedDate) : new Date(),
      notes: (data.notes || '').trim(),
      status: data.status || 'ACTIVE',
      createdBy: req.user ? req.user.userId : 'OWNER',
      updatedBy: req.user ? req.user.userId : 'OWNER',
    });

    await assignment.save();

    // 5. Sync assignedSubjects & assignedClasses onto the Faculty document
    const subjectLabel = `${subject.subjectCode} - ${subject.subjectName}`;
    const classLabel = `${branch.shortName || branch.code || 'B.Tech'} Sem ${semester.semesterNumber} Sec ${section}`;

    if (!faculty.assignedSubjects) faculty.assignedSubjects = [];
    if (!faculty.assignedClasses) faculty.assignedClasses = [];

    if (!faculty.assignedSubjects.includes(subjectLabel)) {
      faculty.assignedSubjects.push(subjectLabel);
    }
    if (!faculty.assignedClasses.includes(classLabel)) {
      faculty.assignedClasses.push(classLabel);
    }
    await faculty.save();

    // 6. Populate response
    const populated = await TeachingAssignment.findById(assignment._id)
      .populate('facultyId', 'facultyId employeeId name email designation department')
      .populate('programId', 'programId name shortName')
      .populate('departmentId', 'departmentId name shortName')
      .populate('branchId', 'branchId name shortName code')
      .populate('academicYearId', 'academicYearId name isCurrent')
      .populate('semesterId', 'semesterId semesterNumber semesterName')
      .populate('subjectId', 'subjectId subjectCode subjectName subjectType credits');

    return res.status(201).json({
      success: true,
      message: 'Teaching assignment created successfully.',
      assignment: populated,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/teaching-assignments
 * List all teaching assignments with filtering, search, and pagination (OWNER only)
 */
const getTeachingAssignments = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const query = {};

    if (req.query.facultyId && req.query.facultyId.trim()) {
      query.facultyId = req.query.facultyId.trim();
    }

    if (req.query.programId && req.query.programId.trim()) {
      query.programId = req.query.programId.trim();
    }

    if (req.query.branchId && req.query.branchId.trim()) {
      query.branchId = req.query.branchId.trim();
    }

    if (req.query.academicYearId && req.query.academicYearId.trim()) {
      query.academicYearId = req.query.academicYearId.trim();
    }

    if (req.query.semesterId && req.query.semesterId.trim()) {
      query.semesterId = req.query.semesterId.trim();
    }

    if (req.query.subjectId && req.query.subjectId.trim()) {
      query.subjectId = req.query.subjectId.trim();
    }

    if (req.query.section && req.query.section.trim()) {
      query.section = req.query.section.toUpperCase().trim();
    }

    if (req.query.component && req.query.component.trim()) {
      query.component = req.query.component.toUpperCase().trim();
    }

    if (req.query.status && req.query.status.trim()) {
      query.status = req.query.status.toUpperCase().trim();
    }

    // Text search support: match assignmentId or find matching faculty/subjects
    if (req.query.search && req.query.search.trim()) {
      const searchRegex = new RegExp(req.query.search.trim(), 'i');

      const [matchingFaculty, matchingSubjects] = await Promise.all([
        Faculty.find({
          $or: [{ name: searchRegex }, { facultyId: searchRegex }, { employeeId: searchRegex }],
        }).select('_id'),
        Subject.find({
          $or: [{ subjectName: searchRegex }, { subjectCode: searchRegex }],
        }).select('_id'),
      ]);

      const facultyIds = matchingFaculty.map((f) => f._id);
      const subjectIds = matchingSubjects.map((s) => s._id);

      query.$or = [
        { assignmentId: searchRegex },
        { section: searchRegex },
        { batch: searchRegex },
        { facultyId: { $in: facultyIds } },
        { subjectId: { $in: subjectIds } },
      ];
    }

    const [assignments, totalCount] = await Promise.all([
      TeachingAssignment.find(query)
        .populate('facultyId', 'facultyId employeeId name email designation department')
        .populate('programId', 'programId name shortName')
        .populate('departmentId', 'departmentId name shortName')
        .populate('branchId', 'branchId name shortName code')
        .populate('academicYearId', 'academicYearId name isCurrent')
        .populate('semesterId', 'semesterId semesterNumber semesterName')
        .populate('subjectId', 'subjectId subjectCode subjectName subjectType credits')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      TeachingAssignment.countDocuments(query),
    ]);

    const totalPages = Math.ceil(totalCount / limit) || 1;

    return res.status(200).json({
      success: true,
      count: assignments.length,
      total: totalCount,
      page,
      totalPages,
      assignments,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/teaching-assignments/stats
 * Summary metrics for Teaching Assignments (OWNER only)
 */
const getTeachingAssignmentStats = async (req, res, next) => {
  try {
    const [total, active, inactive, completed] = await Promise.all([
      TeachingAssignment.countDocuments(),
      TeachingAssignment.countDocuments({ status: 'ACTIVE' }),
      TeachingAssignment.countDocuments({ status: 'INACTIVE' }),
      TeachingAssignment.countDocuments({ status: 'COMPLETED' }),
    ]);

    const uniqueFacultyAssigned = (await TeachingAssignment.distinct('facultyId', { status: 'ACTIVE' })).length;
    const uniqueSubjectsAssigned = (await TeachingAssignment.distinct('subjectId', { status: 'ACTIVE' })).length;

    return res.status(200).json({
      success: true,
      stats: {
        total,
        active,
        inactive,
        completed,
        uniqueFacultyAssigned,
        uniqueSubjectsAssigned,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/teaching-assignments/:id
 * Retrieve a single assignment by ID or assignmentId (OWNER only)
 */
const getTeachingAssignmentById = async (req, res, next) => {
  try {
    const id = req.params.id;
    let assignment = null;

    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      assignment = await TeachingAssignment.findById(id);
    }
    if (!assignment) {
      assignment = await TeachingAssignment.findOne({ assignmentId: id.toUpperCase().trim() });
    }

    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: 'Teaching assignment not found.',
      });
    }

    const populated = await TeachingAssignment.findById(assignment._id)
      .populate('facultyId', 'facultyId employeeId name email designation department')
      .populate('programId', 'programId name shortName')
      .populate('departmentId', 'departmentId name shortName')
      .populate('branchId', 'branchId name shortName code')
      .populate('academicYearId', 'academicYearId name isCurrent')
      .populate('semesterId', 'semesterId semesterNumber semesterName')
      .populate('subjectId', 'subjectId subjectCode subjectName subjectType credits');

    return res.status(200).json({
      success: true,
      assignment: populated,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/teaching-assignments/:id
 * Update an existing teaching assignment (OWNER only)
 */
const updateTeachingAssignment = async (req, res, next) => {
  try {
    const id = req.params.id;
    const updates = req.body;

    let assignment = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      assignment = await TeachingAssignment.findById(id);
    }
    if (!assignment) {
      assignment = await TeachingAssignment.findOne({ assignmentId: id.toUpperCase().trim() });
    }

    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: 'Teaching assignment not found.',
      });
    }

    // Merge data to check integrity if relational keys change
    const merged = {
      facultyId: updates.facultyId || assignment.facultyId.toString(),
      programId: updates.programId || assignment.programId.toString(),
      branchId: updates.branchId || assignment.branchId.toString(),
      academicYearId: updates.academicYearId || assignment.academicYearId.toString(),
      semesterId: updates.semesterId || assignment.semesterId.toString(),
      subjectId: updates.subjectId || assignment.subjectId.toString(),
      section: updates.section !== undefined ? updates.section : assignment.section,
      component: updates.component !== undefined ? updates.component : assignment.component,
    };

    const integrity = await validateAcademicIntegrity(merged, assignment._id);
    if (!integrity.isValid) {
      return res.status(400).json({
        success: false,
        message: integrity.message,
        errors: integrity.errors,
      });
    }

    if (updates.facultyId) assignment.facultyId = updates.facultyId;
    if (updates.programId) assignment.programId = updates.programId;
    if (updates.branchId) assignment.branchId = updates.branchId;
    if (updates.academicYearId) assignment.academicYearId = updates.academicYearId;
    if (updates.semesterId) assignment.semesterId = updates.semesterId;
    if (updates.subjectId) assignment.subjectId = updates.subjectId;
    if (updates.section !== undefined) assignment.section = updates.section.toUpperCase().trim();
    if (updates.batch !== undefined) assignment.batch = updates.batch.trim();
    if (updates.component !== undefined) assignment.component = updates.component.toUpperCase().trim();
    if (updates.notes !== undefined) assignment.notes = updates.notes.trim();
    if (updates.status !== undefined) assignment.status = updates.status.toUpperCase().trim();

    assignment.updatedBy = req.user ? req.user.userId : 'OWNER';
    await assignment.save();

    const populated = await TeachingAssignment.findById(assignment._id)
      .populate('facultyId', 'facultyId employeeId name email designation department')
      .populate('programId', 'programId name shortName')
      .populate('departmentId', 'departmentId name shortName')
      .populate('branchId', 'branchId name shortName code')
      .populate('academicYearId', 'academicYearId name isCurrent')
      .populate('semesterId', 'semesterId semesterNumber semesterName')
      .populate('subjectId', 'subjectId subjectCode subjectName subjectType credits');

    return res.status(200).json({
      success: true,
      message: 'Teaching assignment updated successfully.',
      assignment: populated,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/teaching-assignments/:id/status
 * Toggle status of a teaching assignment (OWNER only)
 */
const updateTeachingAssignmentStatus = async (req, res, next) => {
  try {
    const id = req.params.id;
    const { status } = req.body;

    const validStatuses = ['ACTIVE', 'INACTIVE', 'COMPLETED'];
    const targetStatus = (status || '').toUpperCase().trim();

    if (!validStatuses.includes(targetStatus)) {
      return res.status(400).json({
        success: false,
        message: `Status must be one of: ${validStatuses.join(', ')}.`,
      });
    }

    let assignment = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      assignment = await TeachingAssignment.findById(id);
    }
    if (!assignment) {
      assignment = await TeachingAssignment.findOne({ assignmentId: id.toUpperCase().trim() });
    }

    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: 'Teaching assignment not found.',
      });
    }

    assignment.status = targetStatus;
    assignment.updatedBy = req.user ? req.user.userId : 'OWNER';
    await assignment.save();

    return res.status(200).json({
      success: true,
      message: `Teaching assignment status updated to ${targetStatus}.`,
      assignment,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/teaching-assignments/:id
 * Delete or deactivate teaching assignment (OWNER only)
 */
const deleteTeachingAssignment = async (req, res, next) => {
  try {
    const id = req.params.id;
    let assignment = null;

    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      assignment = await TeachingAssignment.findById(id);
    }
    if (!assignment) {
      assignment = await TeachingAssignment.findOne({ assignmentId: id.toUpperCase().trim() });
    }

    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: 'Teaching assignment not found.',
      });
    }

    await TeachingAssignment.findByIdAndDelete(assignment._id);

    return res.status(200).json({
      success: true,
      message: 'Teaching assignment deleted successfully.',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/teaching-assignments/me
 * Retrieves teaching assignments for the authenticated faculty member (TEACHER only)
 */
const getMyTeachingAssignments = async (req, res, next) => {
  try {
    const currentUserId = req.user.userId;
    const currentUserEmail = req.user.email;

    const faculty = await Faculty.findOne({
      $or: [{ userId: currentUserId }, { email: currentUserEmail.toLowerCase() }, { facultyId: currentUserId }],
    });

    if (!faculty) {
      return res.status(404).json({
        success: false,
        message: 'Faculty profile not found for authenticated user.',
      });
    }

    const assignments = await TeachingAssignment.find({
      facultyId: faculty._id,
      status: { $in: ['ACTIVE', 'COMPLETED'] },
    })
      .populate('programId', 'programId name shortName durationYears')
      .populate('departmentId', 'departmentId name shortName')
      .populate('branchId', 'branchId name shortName code')
      .populate('academicYearId', 'academicYearId name isCurrent')
      .populate('semesterId', 'semesterId semesterNumber semesterName yearNumber')
      .populate('subjectId', 'subjectId subjectCode subjectName subjectType credits lectureHours practicalHours tutorialHours totalHours')
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      count: assignments.length,
      assignments,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createTeachingAssignment,
  getTeachingAssignments,
  getTeachingAssignmentStats,
  getTeachingAssignmentById,
  updateTeachingAssignment,
  updateTeachingAssignmentStatus,
  deleteTeachingAssignment,
  getMyTeachingAssignments,
};
