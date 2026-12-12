const Examination = require('../models/Examination');
const ExamSchedule = require('../models/ExamSchedule');
const ExamRoom = require('../models/ExamRoom');
const {
  validateCreateExamination,
  validateStatusTransition,
} = require('../validators/examinationValidator');
const { validateAcademicHierarchy } = require('../services/examConflictService');

/**
 * POST /api/examinations
 * Creates a new institutional examination cycle (Owner only)
 */
const createExamination = async (req, res) => {
  try {
    const validation = validateCreateExamination(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.errors[0],
        errors: validation.errors,
      });
    }

    const {
      name,
      examType,
      programId,
      departmentId,
      branchId,
      academicYearId,
      semesterId,
      startDate,
      endDate,
      description,
      status,
    } = req.body;

    // Academic Structure Validation
    const academicCheck = await validateAcademicHierarchy({
      programId,
      branchId,
      academicYearId,
      semesterId,
    });

    if (!academicCheck.isValid) {
      return res.status(400).json({
        success: false,
        message: academicCheck.message,
      });
    }

    const examinationId = await Examination.generateExaminationId();

    const examination = new Examination({
      examinationId,
      name: name.trim(),
      examType,
      programId,
      departmentId: departmentId || academicCheck.branch.departmentId || null,
      branchId,
      academicYearId,
      semesterId,
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      description: description ? description.trim() : '',
      status: status || 'DRAFT',
      createdBy: req.user?.username || 'OWNER',
      updatedBy: req.user?.username || 'OWNER',
    });

    await examination.save();

    const populated = await Examination.findById(examination._id)
      .populate('programId', 'name shortName programId')
      .populate('branchId', 'name shortName code branchId')
      .populate('academicYearId', 'name academicYearId')
      .populate('semesterId', 'semesterNumber semesterName yearNumber');

    return res.status(201).json({
      success: true,
      message: `Examination '${examination.name}' created successfully with ID ${examination.examinationId}`,
      data: populated.toSafeObject(),
    });
  } catch (error) {
    console.error('[Create Examination Error]', error.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to create examination: ' + error.message,
    });
  }
};

/**
 * GET /api/examinations
 * List examinations with filtering and pagination (Owner / Staff)
 */
const getExaminations = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 50,
      search,
      status,
      examType,
      programId,
      branchId,
      academicYearId,
      semesterId,
    } = req.query;

    const query = {};

    if (status) query.status = status;
    if (examType) query.examType = examType;
    if (programId) query.programId = programId;
    if (branchId) query.branchId = branchId;
    if (academicYearId) query.academicYearId = academicYearId;
    if (semesterId) query.semesterId = semesterId;

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { examinationId: { $regex: search, $options: 'i' } },
      ];
    }

    const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);
    const total = await Examination.countDocuments(query);

    const examinations = await Examination.find(query)
      .populate('programId', 'name shortName programId')
      .populate('branchId', 'name shortName code branchId')
      .populate('academicYearId', 'name academicYearId')
      .populate('semesterId', 'semesterNumber semesterName yearNumber')
      .sort({ startDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit, 10));

    return res.status(200).json({
      success: true,
      data: examinations.map((e) => e.toSafeObject()),
      pagination: {
        total,
        page: parseInt(page, 10),
        limit: parseInt(limit, 10),
        totalPages: Math.ceil(total / parseInt(limit, 10)),
      },
    });
  } catch (error) {
    console.error('[Get Examinations Error]', error.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve examinations: ' + error.message,
    });
  }
};

/**
 * GET /api/examinations/stats
 * Statistics for Owner Dashboard cards
 */
const getExaminationStats = async (req, res) => {
  try {
    const totalExaminations = await Examination.countDocuments();
    const publishedExaminations = await Examination.countDocuments({ status: 'PUBLISHED' });
    const now = new Date();
    const upcomingExams = await Examination.countDocuments({
      status: { $in: ['PUBLISHED', 'DRAFT'] },
      endDate: { $gte: now },
    });
    const totalRooms = await ExamRoom.countDocuments({ status: 'ACTIVE' });
    const totalSchedules = await ExamSchedule.countDocuments({ status: { $ne: 'CANCELLED' } });

    return res.status(200).json({
      success: true,
      data: {
        totalExaminations,
        publishedExaminations,
        upcomingExams,
        totalRooms,
        totalSchedules,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch examination statistics',
    });
  }
};

/**
 * GET /api/examinations/:id
 * Retrieve single examination by ID or examinationId
 */
const getExaminationById = async (req, res) => {
  try {
    const { id } = req.params;
    let examination = null;

    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      examination = await Examination.findById(id);
    }
    if (!examination) {
      examination = await Examination.findOne({ examinationId: id.toUpperCase() });
    }

    if (!examination) {
      return res.status(404).json({
        success: false,
        message: 'Examination not found',
      });
    }

    const populated = await Examination.findById(examination._id)
      .populate('programId', 'name shortName programId')
      .populate('branchId', 'name shortName code branchId')
      .populate('academicYearId', 'name academicYearId')
      .populate('semesterId', 'semesterNumber semesterName yearNumber');

    // Also fetch associated schedules
    const schedules = await ExamSchedule.find({ examinationId: examination._id })
      .populate('subjectId', 'name code subjectType')
      .populate('roomId', 'roomName building floor capacity')
      .sort({ examDate: 1, startTime: 1 });

    return res.status(200).json({
      success: true,
      data: {
        ...populated.toSafeObject(),
        schedules: schedules.map((s) => s.toSafeObject()),
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve examination: ' + error.message,
    });
  }
};

/**
 * PUT /api/examinations/:id
 * Updates an examination cycle
 */
const updateExamination = async (req, res) => {
  try {
    const { id } = req.params;
    let examination = await Examination.findById(id);
    if (!examination) {
      examination = await Examination.findOne({ examinationId: id.toUpperCase() });
    }

    if (!examination) {
      return res.status(404).json({
        success: false,
        message: 'Examination not found',
      });
    }

    const {
      name,
      examType,
      programId,
      branchId,
      academicYearId,
      semesterId,
      startDate,
      endDate,
      description,
      status,
    } = req.body;

    if (name) examination.name = name.trim();
    if (examType) examination.examType = examType;
    if (description !== undefined) examination.description = description.trim();

    if (programId && branchId && academicYearId && semesterId) {
      const academicCheck = await validateAcademicHierarchy({
        programId,
        branchId,
        academicYearId,
        semesterId,
      });
      if (!academicCheck.isValid) {
        return res.status(400).json({ success: false, message: academicCheck.message });
      }
      examination.programId = programId;
      examination.branchId = branchId;
      examination.academicYearId = academicYearId;
      examination.semesterId = semesterId;
    }

    if (startDate) examination.startDate = new Date(startDate);
    if (endDate) examination.endDate = new Date(endDate);

    if (examination.startDate > examination.endDate) {
      return res.status(400).json({
        success: false,
        message: 'Start date must not be after end date',
      });
    }

    if (status && status !== examination.status) {
      const transitionCheck = validateStatusTransition(examination.status, status);
      if (!transitionCheck.isValid) {
        return res.status(400).json({ success: false, message: transitionCheck.message });
      }
      examination.status = status;
    }

    examination.updatedBy = req.user?.username || 'OWNER';
    await examination.save();

    const populated = await Examination.findById(examination._id)
      .populate('programId', 'name shortName programId')
      .populate('branchId', 'name shortName code branchId')
      .populate('academicYearId', 'name academicYearId')
      .populate('semesterId', 'semesterNumber semesterName yearNumber');

    return res.status(200).json({
      success: true,
      message: 'Examination updated successfully',
      data: populated.toSafeObject(),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to update examination: ' + error.message,
    });
  }
};

/**
 * PATCH /api/examinations/:id/status
 * Update examination status with transition rules
 */
const updateExaminationStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    let examination = await Examination.findById(id);
    if (!examination) {
      examination = await Examination.findOne({ examinationId: id.toUpperCase() });
    }

    if (!examination) {
      return res.status(404).json({ success: false, message: 'Examination not found' });
    }

    const transition = validateStatusTransition(examination.status, status);
    if (!transition.isValid) {
      return res.status(400).json({ success: false, message: transition.message });
    }

    examination.status = status;
    examination.updatedBy = req.user?.username || 'OWNER';
    await examination.save();

    return res.status(200).json({
      success: true,
      message: `Examination status changed to ${status}`,
      data: examination.toSafeObject(),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to update examination status: ' + error.message,
    });
  }
};

/**
 * POST /api/examinations/:id/publish
 * Publishes an examination cycle and its associated schedules
 */
const publishExamination = async (req, res) => {
  try {
    const { id } = req.params;

    let examination = await Examination.findById(id);
    if (!examination) {
      examination = await Examination.findOne({ examinationId: id.toUpperCase() });
    }

    if (!examination) {
      return res.status(404).json({ success: false, message: 'Examination not found' });
    }

    examination.status = 'PUBLISHED';
    examination.updatedBy = req.user?.username || 'OWNER';
    await examination.save();

    // Automatically publish all associated draft schedules
    await ExamSchedule.updateMany(
      { examinationId: examination._id, status: 'DRAFT' },
      { $set: { status: 'PUBLISHED', updatedBy: req.user?.username || 'OWNER' } }
    );

    return res.status(200).json({
      success: true,
      message: `Examination '${examination.name}' and all active schedules have been PUBLISHED successfully.`,
      data: examination.toSafeObject(),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to publish examination: ' + error.message,
    });
  }
};

module.exports = {
  createExamination,
  getExaminations,
  getExaminationStats,
  getExaminationById,
  updateExamination,
  updateExaminationStatus,
  publishExamination,
};
