const Curriculum = require('../models/Curriculum');
const Program = require('../models/Program');
const Branch = require('../models/Branch');
const AcademicYear = require('../models/AcademicYear');
const Semester = require('../models/Semester');
const Subject = require('../models/Subject');
const {
  validateCurriculumInput,
  validateAcademicStatusUpdate,
} = require('../validators/curriculumValidator');

/**
 * Konark Institute of Science and Technology (KIST)
 * Curriculum Controller - Phase 5
 * Represents: Program + Branch + Academic Year + Semester + Subjects + Versioning
 */

// Generate Sequential Curriculum ID: KIST-CURR-00001
const generateNextCurriculumId = async () => {
  const latest = await Curriculum.findOne({}, { curriculumId: 1 })
    .sort({ createdAt: -1, _id: -1 })
    .lean();

  let nextNum = 1;
  if (latest && latest.curriculumId) {
    const match = latest.curriculumId.match(/KIST-CURR-(\d+)/);
    if (match) {
      nextNum = parseInt(match[1], 10) + 1;
    }
  }

  let candidate = `KIST-CURR-${String(nextNum).padStart(5, '0')}`;
  while (await Curriculum.exists({ curriculumId: candidate })) {
    nextNum++;
    candidate = `KIST-CURR-${String(nextNum).padStart(5, '0')}`;
  }

  return candidate;
};

// 1. Create Curriculum (OWNER)
exports.createCurriculum = async (req, res, next) => {
  try {
    const validation = validateCurriculumInput(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.message,
        errors: validation.errors,
      });
    }

    const {
      programId,
      branchId,
      academicYearId,
      semesterId,
      subjects = [],
      version = 1,
      status,
      curriculumId: customCurriculumId,
    } = req.body;

    // Verify Program
    let programDoc = null;
    if (programId.match(/^[0-9a-fA-F]{24}$/)) {
      programDoc = await Program.findById(programId);
    }
    if (!programDoc) {
      programDoc = await Program.findOne({ programId: programId.toUpperCase() });
    }
    if (!programDoc) {
      return res.status(400).json({ success: false, message: 'Selected Program not found.' });
    }

    // Verify Branch
    let branchDoc = null;
    if (branchId.match(/^[0-9a-fA-F]{24}$/)) {
      branchDoc = await Branch.findById(branchId);
    }
    if (!branchDoc) {
      branchDoc = await Branch.findOne({ branchId: branchId.toUpperCase() });
    }
    if (!branchDoc) {
      return res.status(400).json({ success: false, message: 'Selected Branch not found.' });
    }

    // Verify Academic Year
    let ayDoc = null;
    if (academicYearId.match(/^[0-9a-fA-F]{24}$/)) {
      ayDoc = await AcademicYear.findById(academicYearId);
    }
    if (!ayDoc) {
      ayDoc = await AcademicYear.findOne({ academicYearId: academicYearId.toUpperCase() });
    }
    if (!ayDoc) {
      return res.status(400).json({ success: false, message: 'Selected Academic Year not found.' });
    }

    // Verify Semester
    let semesterDoc = null;
    if (semesterId.match(/^[0-9a-fA-F]{24}$/)) {
      semesterDoc = await Semester.findById(semesterId);
    }
    if (!semesterDoc) {
      semesterDoc = await Semester.findOne({ semesterId: semesterId.toUpperCase() });
    }
    if (!semesterDoc) {
      return res.status(400).json({ success: false, message: 'Selected Semester not found.' });
    }

    const ver = parseInt(version, 10) || 1;

    // Check duplicate combination
    const existing = await Curriculum.findOne({
      programId: programDoc._id,
      branchId: branchDoc._id,
      academicYearId: ayDoc._id,
      semesterId: semesterDoc._id,
      version: ver,
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        message: `Curriculum for ${programDoc.shortName} - ${branchDoc.code} - ${ayDoc.name} - ${semesterDoc.semesterName} (Version ${ver}) already exists.`,
      });
    }

    // Validate subject references
    const validSubjectIds = [];
    if (Array.isArray(subjects) && subjects.length > 0) {
      for (const sId of subjects) {
        let subDoc = null;
        if (typeof sId === 'string' && sId.match(/^[0-9a-fA-F]{24}$/)) {
          subDoc = await Subject.findById(sId);
        } else if (typeof sId === 'string') {
          subDoc = await Subject.findOne({ subjectId: sId.toUpperCase() });
        } else if (sId && sId._id) {
          subDoc = await Subject.findById(sId._id);
        }

        if (subDoc) {
          validSubjectIds.push(subDoc._id);
        }
      }
    }

    const finalCurrId = customCurriculumId
      ? customCurriculumId.trim().toUpperCase()
      : await generateNextCurriculumId();

    const curriculum = new Curriculum({
      curriculumId: finalCurrId,
      programId: programDoc._id,
      branchId: branchDoc._id,
      academicYearId: ayDoc._id,
      semesterId: semesterDoc._id,
      subjects: validSubjectIds,
      version: ver,
      status: status ? status.toUpperCase() : 'ACTIVE',
      createdBy: req.user?.email || req.user?.id || 'OWNER',
      updatedBy: req.user?.email || req.user?.id || 'OWNER',
    });

    await curriculum.save();

    const populated = await Curriculum.findById(curriculum._id)
      .populate('programId', 'programId name shortName')
      .populate('branchId', 'branchId name shortName code')
      .populate('academicYearId', 'academicYearId name isCurrent')
      .populate('semesterId', 'semesterId semesterNumber semesterName yearNumber')
      .populate('subjects');

    res.status(201).json({
      success: true,
      message: `Curriculum (${populated.curriculumId}, Version ${ver}) created successfully with ${validSubjectIds.length} subjects.`,
      curriculum: populated.toSafeObject(),
    });
  } catch (error) {
    next(error);
  }
};

// 2. Duplicate Curriculum to Next Version (Historical versioning)
exports.duplicateCurriculum = async (req, res, next) => {
  try {
    const { id } = req.params;

    let source = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      source = await Curriculum.findById(id);
    }
    if (!source) {
      source = await Curriculum.findOne({ curriculumId: id.toUpperCase() });
    }

    if (!source) {
      return res.status(404).json({
        success: false,
        message: 'Source curriculum not found.',
      });
    }

    // Find highest version for this combination
    const highestVerDoc = await Curriculum.findOne({
      programId: source.programId,
      branchId: source.branchId,
      academicYearId: source.academicYearId,
      semesterId: source.semesterId,
    }).sort({ version: -1 });

    const nextVersion = (highestVerDoc ? highestVerDoc.version : source.version) + 1;
    const newCurrId = await generateNextCurriculumId();

    const duplicated = new Curriculum({
      curriculumId: newCurrId,
      programId: source.programId,
      branchId: source.branchId,
      academicYearId: source.academicYearId,
      semesterId: source.semesterId,
      subjects: [...source.subjects],
      version: nextVersion,
      status: 'ACTIVE',
      createdBy: req.user?.email || req.user?.id || 'OWNER',
      updatedBy: req.user?.email || req.user?.id || 'OWNER',
    });

    await duplicated.save();

    const populated = await Curriculum.findById(duplicated._id)
      .populate('programId', 'programId name shortName')
      .populate('branchId', 'branchId name shortName code')
      .populate('academicYearId', 'academicYearId name isCurrent')
      .populate('semesterId', 'semesterId semesterNumber semesterName yearNumber')
      .populate('subjects');

    res.status(201).json({
      success: true,
      message: `Curriculum duplicated as Version ${nextVersion} (${newCurrId}). Historical Version ${source.version} preserved.`,
      curriculum: populated.toSafeObject(),
    });
  } catch (error) {
    next(error);
  }
};

// 3. Get All Curriculums (with filters)
exports.getCurriculums = async (req, res, next) => {
  try {
    const { programId, branchId, academicYearId, semesterId, status, version } = req.query;
    const query = {};

    if (programId) {
      if (programId.match(/^[0-9a-fA-F]{24}$/)) {
        query.programId = programId;
      } else {
        const p = await Program.findOne({ programId: programId.toUpperCase() });
        if (p) query.programId = p._id;
      }
    }

    if (branchId) {
      if (branchId.match(/^[0-9a-fA-F]{24}$/)) {
        query.branchId = branchId;
      } else {
        const b = await Branch.findOne({ branchId: branchId.toUpperCase() });
        if (b) query.branchId = b._id;
      }
    }

    if (academicYearId) {
      if (academicYearId.match(/^[0-9a-fA-F]{24}$/)) {
        query.academicYearId = academicYearId;
      } else {
        const ay = await AcademicYear.findOne({ academicYearId: academicYearId.toUpperCase() });
        if (ay) query.academicYearId = ay._id;
      }
    }

    if (semesterId) {
      if (semesterId.match(/^[0-9a-fA-F]{24}$/)) {
        query.semesterId = semesterId;
      } else {
        const s = await Semester.findOne({ semesterId: semesterId.toUpperCase() });
        if (s) query.semesterId = s._id;
      }
    }

    if (status && status !== 'ALL') {
      query.status = status.toUpperCase();
    }

    if (version) {
      query.version = parseInt(version, 10);
    }

    const curriculums = await Curriculum.find(query)
      .populate('programId', 'programId name shortName')
      .populate('branchId', 'branchId name shortName code')
      .populate('academicYearId', 'academicYearId name isCurrent')
      .populate('semesterId', 'semesterId semesterNumber semesterName yearNumber')
      .populate('subjects')
      .sort({ createdAt: -1, version: -1 });

    // Attach summary metrics for list views
    const formatted = curriculums.map((c) => {
      const obj = c.toSafeObject();
      const subjectList = c.subjects || [];
      const totalCredits = subjectList.reduce((acc, sub) => acc + (sub.credits || 0), 0);
      const totalHours = subjectList.reduce((acc, sub) => acc + (sub.totalHours || 0), 0);

      obj.metrics = {
        totalSubjects: subjectList.length,
        totalCredits: Math.round(totalCredits * 100) / 100,
        totalHours: Math.round(totalHours * 100) / 100,
      };
      return obj;
    });

    res.status(200).json({
      success: true,
      count: formatted.length,
      curriculums: formatted,
    });
  } catch (error) {
    next(error);
  }
};

// 4. Get Curriculum by ID or curriculumId with comprehensive subject breakdown
exports.getCurriculumById = async (req, res, next) => {
  try {
    const { id } = req.params;
    let curriculum = null;

    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      curriculum = await Curriculum.findById(id)
        .populate('programId', 'programId name shortName durationYears totalSemesters')
        .populate('branchId', 'branchId name shortName code')
        .populate('academicYearId', 'academicYearId name isCurrent')
        .populate('semesterId', 'semesterId semesterNumber semesterName yearNumber')
        .populate('subjects');
    }
    if (!curriculum) {
      curriculum = await Curriculum.findOne({ curriculumId: id.toUpperCase() })
        .populate('programId', 'programId name shortName durationYears totalSemesters')
        .populate('branchId', 'branchId name shortName code')
        .populate('academicYearId', 'academicYearId name isCurrent')
        .populate('semesterId', 'semesterId semesterNumber semesterName yearNumber')
        .populate('subjects');
    }

    if (!curriculum) {
      return res.status(404).json({
        success: false,
        message: 'Curriculum not found.',
      });
    }

    const obj = curriculum.toSafeObject();
    const subjects = curriculum.subjects || [];

    // Calculate aggregated metrics
    const totalCredits = subjects.reduce((sum, s) => sum + (s.credits || 0), 0);
    const totalHours = subjects.reduce((sum, s) => sum + (s.totalHours || 0), 0);
    const theoryCredits = subjects
      .filter((s) => s.subjectType === 'THEORY')
      .reduce((sum, s) => sum + (s.credits || 0), 0);
    const practicalCredits = subjects
      .filter((s) => ['PRACTICAL', 'LAB'].includes(s.subjectType))
      .reduce((sum, s) => sum + (s.credits || 0), 0);

    obj.summary = {
      totalSubjects: subjects.length,
      totalCredits: Math.round(totalCredits * 100) / 100,
      totalHours: Math.round(totalHours * 100) / 100,
      theoryCredits: Math.round(theoryCredits * 100) / 100,
      practicalCredits: Math.round(practicalCredits * 100) / 100,
    };

    res.status(200).json({
      success: true,
      curriculum: obj,
    });
  } catch (error) {
    next(error);
  }
};

// 5. Update Curriculum (add/remove subjects, change status)
exports.updateCurriculum = async (req, res, next) => {
  try {
    const { id } = req.params;
    let curriculum = null;

    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      curriculum = await Curriculum.findById(id);
    }
    if (!curriculum) {
      curriculum = await Curriculum.findOne({ curriculumId: id.toUpperCase() });
    }

    if (!curriculum) {
      return res.status(404).json({
        success: false,
        message: 'Curriculum not found.',
      });
    }

    const { subjects, status } = req.body;

    if (Array.isArray(subjects)) {
      const validSubjectIds = [];
      for (const sId of subjects) {
        let subDoc = null;
        if (typeof sId === 'string' && sId.match(/^[0-9a-fA-F]{24}$/)) {
          subDoc = await Subject.findById(sId);
        } else if (typeof sId === 'string') {
          subDoc = await Subject.findOne({ subjectId: sId.toUpperCase() });
        } else if (sId && sId._id) {
          subDoc = await Subject.findById(sId._id);
        }
        if (subDoc) {
          validSubjectIds.push(subDoc._id);
        }
      }
      curriculum.subjects = validSubjectIds;
    }

    if (status) curriculum.status = status.toUpperCase();
    curriculum.updatedBy = req.user?.email || req.user?.id || 'OWNER';

    await curriculum.save();

    const populated = await Curriculum.findById(curriculum._id)
      .populate('programId', 'programId name shortName')
      .populate('branchId', 'branchId name shortName code')
      .populate('academicYearId', 'academicYearId name isCurrent')
      .populate('semesterId', 'semesterId semesterNumber semesterName yearNumber')
      .populate('subjects');

    res.status(200).json({
      success: true,
      message: `Curriculum ${curriculum.curriculumId} updated successfully with ${curriculum.subjects.length} subjects.`,
      curriculum: populated.toSafeObject(),
    });
  } catch (error) {
    next(error);
  }
};

// 6. Update Curriculum Status (Safe Deactivation)
exports.updateCurriculumStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const validation = validateAcademicStatusUpdate(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.message,
      });
    }

    let curriculum = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      curriculum = await Curriculum.findById(id);
    }
    if (!curriculum) {
      curriculum = await Curriculum.findOne({ curriculumId: id.toUpperCase() });
    }

    if (!curriculum) {
      return res.status(404).json({
        success: false,
        message: 'Curriculum not found.',
      });
    }

    curriculum.status = req.body.status.toUpperCase();
    curriculum.updatedBy = req.user?.email || req.user?.id || 'OWNER';
    await curriculum.save();

    res.status(200).json({
      success: true,
      message: `Curriculum status updated to '${curriculum.status}'.`,
      curriculum: curriculum.toSafeObject(),
    });
  } catch (error) {
    next(error);
  }
};

// 7. Curriculum Statistics
exports.getCurriculumStats = async (req, res, next) => {
  try {
    const total = await Curriculum.countDocuments();
    const active = await Curriculum.countDocuments({ status: 'ACTIVE' });
    const inactive = await Curriculum.countDocuments({ status: 'INACTIVE' });

    res.status(200).json({
      success: true,
      stats: {
        total,
        active,
        inactive,
      },
    });
  } catch (error) {
    next(error);
  }
};
