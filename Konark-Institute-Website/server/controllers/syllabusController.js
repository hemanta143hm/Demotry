const Syllabus = require('../models/Syllabus');
const Student = require('../models/Student');
const Faculty = require('../models/Faculty');
const TeachingAssignment = require('../models/TeachingAssignment');
const Branch = require('../models/Branch');

const { generateSyllabusId } = require('../utils/syllabusIdGenerator');
const {
  validateSyllabusInput,
  validateSyllabusIntegrity,
} = require('../validators/syllabusValidator');

/**
 * Creates a new academic syllabus (Owner only).
 * POST /api/syllabus
 */
async function createSyllabus(req, res) {
  try {
    // 1. Syntactic validation
    const inputVal = validateSyllabusInput(req.body, false);
    if (!inputVal.isValid) {
      return res.status(400).json({
        success: false,
        message: inputVal.errors[0],
        errors: inputVal.errors,
      });
    }

    // 2. Semantic and academic integrity validation
    const integrity = await validateSyllabusIntegrity(req.body);
    if (!integrity.isValid) {
      return res.status(400).json({
        success: false,
        message: integrity.errors[0],
        errors: integrity.errors,
      });
    }

    // 3. Resolve department if not passed explicitly
    let departmentId = req.body.departmentId;
    if (!departmentId && integrity.entities.branch && integrity.entities.branch.departmentId) {
      departmentId = integrity.entities.branch.departmentId;
    }

    // 4. Generate unique Syllabus ID
    const syllabusId = await generateSyllabusId();

    const syllabus = new Syllabus({
      syllabusId,
      programId: req.body.programId,
      departmentId,
      branchId: req.body.branchId,
      academicYearId: req.body.academicYearId,
      semesterId: req.body.semesterId,
      subjectId: req.body.subjectId,
      title: req.body.title.trim(),
      description: req.body.description ? req.body.description.trim() : '',
      units: Array.isArray(req.body.units) ? req.body.units : [],
      referenceBooks: Array.isArray(req.body.referenceBooks) ? req.body.referenceBooks : [],
      status: req.body.status || 'ACTIVE',
      version: Number(req.body.version) || 1,
      createdBy: req.user ? req.user.id : null,
      updatedBy: req.user ? req.user.id : null,
    });

    await syllabus.save();

    const populated = await Syllabus.findById(syllabus._id)
      .populate('programId', 'name shortName code')
      .populate('branchId', 'name shortName code')
      .populate('academicYearId', 'name isCurrent status')
      .populate('semesterId', 'semesterNumber')
      .populate('subjectId', 'subjectCode subjectName credits type');

    return res.status(201).json({
      success: true,
      message: `Syllabus ${syllabus.syllabusId} created successfully.`,
      syllabus: populated,
    });
  } catch (err) {
    console.error('[createSyllabus error]:', err);
    if (err.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'A syllabus with this exact academic structure and version already exists.',
      });
    }
    return res.status(500).json({
      success: false,
      message: 'Internal server error while creating syllabus.',
    });
  }
}

/**
 * Retrieves all syllabi with search and filters (Owner/Staff).
 * GET /api/syllabus
 */
async function getSyllabi(req, res) {
  try {
    const {
      programId,
      branchId,
      academicYearId,
      semesterId,
      subjectId,
      status,
      version,
      search,
      page = 1,
      limit = 50,
    } = req.query;

    const query = {};

    if (programId) query.programId = programId;
    if (branchId) query.branchId = branchId;
    if (academicYearId) query.academicYearId = academicYearId;
    if (semesterId) query.semesterId = semesterId;
    if (subjectId) query.subjectId = subjectId;
    if (status) query.status = status;
    if (version) query.version = Number(version);

    if (search && search.trim()) {
      const s = search.trim();
      query.$or = [
        { title: { $regex: s, $options: 'i' } },
        { syllabusId: { $regex: s, $options: 'i' } },
      ];
    }

    const skip = (Math.max(1, Number(page)) - 1) * Number(limit);
    const total = await Syllabus.countDocuments(query);

    const syllabi = await Syllabus.find(query)
      .sort({ updatedAt: -1, version: -1 })
      .skip(skip)
      .limit(Number(limit))
      .populate('programId', 'name shortName code')
      .populate('branchId', 'name shortName code')
      .populate('academicYearId', 'name isCurrent status')
      .populate('semesterId', 'semesterNumber')
      .populate('subjectId', 'subjectCode subjectName credits type');

    return res.status(200).json({
      success: true,
      count: syllabi.length,
      total,
      page: Number(page),
      totalPages: Math.ceil(total / Number(limit)),
      syllabi,
    });
  } catch (err) {
    console.error('[getSyllabi error]:', err);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while fetching syllabi.',
    });
  }
}

/**
 * Retrieves a single syllabus by ID or syllabusId.
 * GET /api/syllabus/:id
 */
async function getSyllabusById(req, res) {
  try {
    const { id } = req.params;
    let syllabus = null;

    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      syllabus = await Syllabus.findById(id);
    } else {
      syllabus = await Syllabus.findOne({ syllabusId: id });
    }

    if (!syllabus) {
      return res.status(404).json({
        success: false,
        message: 'Syllabus not found.',
      });
    }

    const populated = await Syllabus.findById(syllabus._id)
      .populate('programId', 'name shortName code')
      .populate('branchId', 'name shortName code')
      .populate('academicYearId', 'name isCurrent status')
      .populate('semesterId', 'semesterNumber')
      .populate('subjectId', 'subjectCode subjectName credits type contactHours');

    // Also fetch all other versions for the same academic combination for version history
    const allVersions = await Syllabus.find({
      programId: syllabus.programId,
      branchId: syllabus.branchId,
      semesterId: syllabus.semesterId,
      subjectId: syllabus.subjectId,
    })
      .select('syllabusId version status title updatedAt')
      .sort({ version: -1 });

    return res.status(200).json({
      success: true,
      syllabus: populated,
      versions: allVersions,
    });
  } catch (err) {
    console.error('[getSyllabusById error]:', err);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while fetching syllabus.',
    });
  }
}

/**
 * Updates an existing syllabus (Owner only).
 * PUT /api/syllabus/:id
 */
async function updateSyllabus(req, res) {
  try {
    const { id } = req.params;
    const syllabus = await Syllabus.findById(id);

    if (!syllabus) {
      return res.status(404).json({
        success: false,
        message: 'Syllabus not found.',
      });
    }

    const inputVal = validateSyllabusInput(req.body, true);
    if (!inputVal.isValid) {
      return res.status(400).json({
        success: false,
        message: inputVal.errors[0],
        errors: inputVal.errors,
      });
    }

    // Merge updated fields to test integrity
    const testData = {
      programId: syllabus.programId,
      branchId: syllabus.branchId,
      academicYearId: syllabus.academicYearId,
      semesterId: syllabus.semesterId,
      subjectId: syllabus.subjectId,
      version: req.body.version !== undefined ? req.body.version : syllabus.version,
    };

    const integrity = await validateSyllabusIntegrity(testData, syllabus._id);
    if (!integrity.isValid) {
      return res.status(400).json({
        success: false,
        message: integrity.errors[0],
        errors: integrity.errors,
      });
    }

    if (req.body.title !== undefined) syllabus.title = req.body.title.trim();
    if (req.body.description !== undefined) syllabus.description = req.body.description.trim();
    if (req.body.units !== undefined) syllabus.units = req.body.units;
    if (req.body.referenceBooks !== undefined) syllabus.referenceBooks = req.body.referenceBooks;
    if (req.body.status !== undefined) syllabus.status = req.body.status;
    if (req.body.version !== undefined) syllabus.version = Number(req.body.version);
    syllabus.updatedBy = req.user ? req.user.id : syllabus.updatedBy;

    await syllabus.save();

    const populated = await Syllabus.findById(syllabus._id)
      .populate('programId', 'name shortName code')
      .populate('branchId', 'name shortName code')
      .populate('academicYearId', 'name isCurrent status')
      .populate('semesterId', 'semesterNumber')
      .populate('subjectId', 'subjectCode subjectName credits type');

    return res.status(200).json({
      success: true,
      message: `Syllabus ${syllabus.syllabusId} updated successfully.`,
      syllabus: populated,
    });
  } catch (err) {
    console.error('[updateSyllabus error]:', err);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while updating syllabus.',
    });
  }
}

/**
 * Toggles status (ACTIVE, INACTIVE, ARCHIVED).
 * PATCH /api/syllabus/:id/status
 */
async function updateSyllabusStatus(req, res) {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!['ACTIVE', 'INACTIVE', 'ARCHIVED'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status. Must be ACTIVE, INACTIVE, or ARCHIVED.',
      });
    }

    const syllabus = await Syllabus.findById(id);
    if (!syllabus) {
      return res.status(404).json({
        success: false,
        message: 'Syllabus not found.',
      });
    }

    syllabus.status = status;
    syllabus.updatedBy = req.user ? req.user.id : syllabus.updatedBy;
    await syllabus.save();

    return res.status(200).json({
      success: true,
      message: `Syllabus status updated to ${status}.`,
      syllabus,
    });
  } catch (err) {
    console.error('[updateSyllabusStatus error]:', err);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while updating status.',
    });
  }
}

/**
 * Student endpoint: Retrieves current applicable syllabi based on student JWT.
 * GET /api/students/me/syllabus
 */
async function getStudentSyllabus(req, res) {
  try {
    const student = await Student.findOne({ userId: req.user.id });
    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student profile not found.',
      });
    }

    const query = {
      status: 'ACTIVE',
    };

    if (student.programId) query.programId = student.programId;
    if (student.branchId) query.branchId = student.branchId;
    if (student.currentSemesterId) query.semesterId = student.currentSemesterId;
    if (student.academicYearId) query.academicYearId = student.academicYearId;

    if (req.query.subjectId) {
      query.subjectId = req.query.subjectId;
    }

    const syllabi = await Syllabus.find(query)
      .sort({ 'subjectId.subjectCode': 1, version: -1 })
      .populate('programId', 'name shortName code')
      .populate('branchId', 'name shortName code')
      .populate('academicYearId', 'name isCurrent status')
      .populate('semesterId', 'semesterNumber')
      .populate('subjectId', 'subjectCode subjectName credits type contactHours');

    // Deduplicate by subjectId to show latest active version for each subject
    const subjectMap = new Map();
    for (const item of syllabi) {
      const sId = item.subjectId ? item.subjectId._id.toString() : null;
      if (sId && (!subjectMap.has(sId) || item.version > subjectMap.get(sId).version)) {
        subjectMap.set(sId, item);
      }
    }

    const latestSyllabi = Array.from(subjectMap.values());

    return res.status(200).json({
      success: true,
      count: latestSyllabi.length,
      syllabi: latestSyllabi,
      studentAcademic: {
        semesterNumber: student.currentSemester,
        branch: student.branch,
        academicYear: student.academicYear,
      },
    });
  } catch (err) {
    console.error('[getStudentSyllabus error]:', err);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while fetching student syllabus.',
    });
  }
}

/**
 * Faculty endpoint: Retrieves syllabi for subjects assigned to faculty via TeachingAssignment.
 * GET /api/faculty/me/syllabus
 */
async function getFacultySyllabus(req, res) {
  try {
    const faculty = await Faculty.findOne({ userId: req.user.id });
    if (!faculty) {
      return res.status(404).json({
        success: false,
        message: 'Faculty profile not found.',
      });
    }

    // Find all active teaching assignments for this faculty
    const assignments = await TeachingAssignment.find({
      facultyId: faculty._id,
      status: 'ACTIVE',
    }).select('subjectId programId branchId semesterId academicYearId');

    const subjectIds = [...new Set(assignments.map((a) => a.subjectId.toString()))];

    if (subjectIds.length === 0) {
      return res.status(200).json({
        success: true,
        count: 0,
        syllabi: [],
      });
    }

    const query = {
      subjectId: { $in: subjectIds },
      status: 'ACTIVE',
    };

    if (req.query.subjectId && subjectIds.includes(req.query.subjectId)) {
      query.subjectId = req.query.subjectId;
    }

    const syllabi = await Syllabus.find(query)
      .sort({ version: -1 })
      .populate('programId', 'name shortName code')
      .populate('branchId', 'name shortName code')
      .populate('academicYearId', 'name isCurrent status')
      .populate('semesterId', 'semesterNumber')
      .populate('subjectId', 'subjectCode subjectName credits type contactHours');

    // Deduplicate by subjectId (latest active version)
    const map = new Map();
    for (const item of syllabi) {
      const sId = item.subjectId ? item.subjectId._id.toString() : null;
      if (sId && (!map.has(sId) || item.version > map.get(sId).version)) {
        map.set(sId, item);
      }
    }

    return res.status(200).json({
      success: true,
      count: map.size,
      syllabi: Array.from(map.values()),
    });
  } catch (err) {
    console.error('[getFacultySyllabus error]:', err);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while fetching faculty syllabus.',
    });
  }
}

module.exports = {
  createSyllabus,
  getSyllabi,
  getSyllabusById,
  updateSyllabus,
  updateSyllabusStatus,
  getStudentSyllabus,
  getFacultySyllabus,
};
