const Semester = require('../models/Semester');
const Program = require('../models/Program');
const Branch = require('../models/Branch');
const AcademicYear = require('../models/AcademicYear');
const { calculateYearFromSemester } = require('../utils/academicYearCalc');
const {
  validateSemesterInput,
  validateAcademicStatusUpdate,
} = require('../validators/curriculumValidator');

/**
 * Konark Institute of Science and Technology (KIST)
 * Semester Controller - Phase 5
 */

// Helper to generate consistent semester ID
const generateSemesterId = (progShort, branchCode, semNum, ayName) => {
  const p = (progShort || 'PROG').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const b = (branchCode || 'GEN').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const ay = (ayName || '').toUpperCase().replace(/[^A-Z0-9]/g, '-');
  return `SEM-${p}-${b}-S${semNum}-${ay}`;
};

// 1. Create Single Semester (OWNER)
exports.createSemester = async (req, res, next) => {
  try {
    const validation = validateSemesterInput(req.body);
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
      semesterNumber,
      semesterName,
      yearNumber,
      status,
      semesterId: customSemesterId,
    } = req.body;

    const semNum = parseInt(semesterNumber, 10);

    // Verify Program exists
    let programDoc = null;
    if (programId.match(/^[0-9a-fA-F]{24}$/)) {
      programDoc = await Program.findById(programId);
    }
    if (!programDoc) {
      programDoc = await Program.findOne({ programId: programId.toUpperCase() });
    }
    if (!programDoc) {
      return res.status(400).json({
        success: false,
        message: 'Selected program does not exist.',
      });
    }

    // Verify Academic Year exists
    let ayDoc = null;
    if (academicYearId.match(/^[0-9a-fA-F]{24}$/)) {
      ayDoc = await AcademicYear.findById(academicYearId);
    }
    if (!ayDoc) {
      ayDoc = await AcademicYear.findOne({ academicYearId: academicYearId.toUpperCase() });
    }
    if (!ayDoc) {
      return res.status(400).json({
        success: false,
        message: 'Selected academic year does not exist.',
      });
    }

    // Verify Branch if provided
    let branchDoc = null;
    if (branchId) {
      if (branchId.match(/^[0-9a-fA-F]{24}$/)) {
        branchDoc = await Branch.findById(branchId);
      }
      if (!branchDoc) {
        branchDoc = await Branch.findOne({ branchId: branchId.toUpperCase() });
      }
    }

    // Auto-calculate year number if not explicitly provided
    const finalYearNumber = yearNumber
      ? parseInt(yearNumber, 10)
      : calculateYearFromSemester(semNum, programDoc);

    const finalSemesterName = semesterName?.trim() || `Semester ${semNum}`;

    const autoId = generateSemesterId(
      programDoc.shortName,
      branchDoc?.code,
      semNum,
      ayDoc.name
    );
    const finalSemesterId = customSemesterId ? customSemesterId.trim().toUpperCase() : autoId;

    // Check duplicate
    const existing = await Semester.findOne({
      programId: programDoc._id,
      branchId: branchDoc ? branchDoc._id : null,
      academicYearId: ayDoc._id,
      semesterNumber: semNum,
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        message: `Semester ${semNum} for ${programDoc.shortName} (${branchDoc ? branchDoc.name : 'General'}) in ${ayDoc.name} already exists.`,
      });
    }

    const semester = new Semester({
      semesterId: finalSemesterId,
      programId: programDoc._id,
      branchId: branchDoc ? branchDoc._id : null,
      academicYearId: ayDoc._id,
      semesterNumber: semNum,
      semesterName: finalSemesterName,
      yearNumber: finalYearNumber,
      status: status ? status.toUpperCase() : 'ACTIVE',
      createdBy: req.user?.email || req.user?.id || 'OWNER',
      updatedBy: req.user?.email || req.user?.id || 'OWNER',
    });

    await semester.save();

    const populated = await Semester.findById(semester._id)
      .populate('programId', 'programId name shortName durationYears totalSemesters')
      .populate('branchId', 'branchId name shortName code')
      .populate('academicYearId', 'academicYearId name isCurrent');

    res.status(201).json({
      success: true,
      message: `${finalSemesterName} created successfully.`,
      semester: populated.toSafeObject(),
    });
  } catch (error) {
    next(error);
  }
};

// 2. Batch Generate Semesters for Program & Branch & Academic Year
// e.g. for B.Tech: creates Semesters 1 to 8 with Year 1 to 4 mapping
exports.generateSemesters = async (req, res, next) => {
  try {
    const { programId, branchId, academicYearId } = req.body;

    if (!programId || !academicYearId) {
      return res.status(400).json({
        success: false,
        message: 'Program and Academic Year are required for generation.',
      });
    }

    // Verify Program
    let programDoc = null;
    if (programId.match(/^[0-9a-fA-F]{24}$/)) {
      programDoc = await Program.findById(programId);
    }
    if (!programDoc) {
      programDoc = await Program.findOne({ programId: programId.toUpperCase() });
    }
    if (!programDoc) {
      return res.status(400).json({ success: false, message: 'Program not found.' });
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
      return res.status(400).json({ success: false, message: 'Academic Year not found.' });
    }

    // Verify Branch if provided
    let branchDoc = null;
    if (branchId) {
      if (branchId.match(/^[0-9a-fA-F]{24}$/)) {
        branchDoc = await Branch.findById(branchId);
      }
      if (!branchDoc) {
        branchDoc = await Branch.findOne({ branchId: branchId.toUpperCase() });
      }
    }

    const totalSemesters = programDoc.totalSemesters || 8;
    const createdList = [];
    const skippedList = [];

    for (let s = 1; s <= totalSemesters; s++) {
      const yearNumber = calculateYearFromSemester(s, programDoc);
      const semName = `Semester ${s}`;
      const semId = generateSemesterId(programDoc.shortName, branchDoc?.code, s, ayDoc.name);

      const exists = await Semester.findOne({
        programId: programDoc._id,
        branchId: branchDoc ? branchDoc._id : null,
        academicYearId: ayDoc._id,
        semesterNumber: s,
      });

      if (exists) {
        skippedList.push(s);
      } else {
        const newSem = new Semester({
          semesterId: semId,
          programId: programDoc._id,
          branchId: branchDoc ? branchDoc._id : null,
          academicYearId: ayDoc._id,
          semesterNumber: s,
          semesterName: semName,
          yearNumber,
          status: 'ACTIVE',
          createdBy: req.user?.email || req.user?.id || 'OWNER',
          updatedBy: req.user?.email || req.user?.id || 'OWNER',
        });
        await newSem.save();
        createdList.push(newSem);
      }
    }

    res.status(200).json({
      success: true,
      message: `Generated ${createdList.length} semesters (${skippedList.length} already existed).`,
      createdCount: createdList.length,
      skippedCount: skippedList.length,
      totalSemesters,
    });
  } catch (error) {
    next(error);
  }
};

// 3. Get All Semesters (with filters)
exports.getSemesters = async (req, res, next) => {
  try {
    const { programId, branchId, academicYearId, status, semesterNumber, yearNumber } = req.query;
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

    if (status && status !== 'ALL') {
      query.status = status.toUpperCase();
    }

    if (semesterNumber) {
      query.semesterNumber = parseInt(semesterNumber, 10);
    }

    if (yearNumber) {
      query.yearNumber = parseInt(yearNumber, 10);
    }

    const semesters = await Semester.find(query)
      .populate('programId', 'programId name shortName durationYears totalSemesters')
      .populate('branchId', 'branchId name shortName code')
      .populate('academicYearId', 'academicYearId name isCurrent')
      .sort({ semesterNumber: 1, yearNumber: 1 });

    res.status(200).json({
      success: true,
      count: semesters.length,
      semesters: semesters.map((s) => s.toSafeObject()),
    });
  } catch (error) {
    next(error);
  }
};

// 4. Get Semester by ID or semesterId
exports.getSemesterById = async (req, res, next) => {
  try {
    const { id } = req.params;
    let semester = null;

    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      semester = await Semester.findById(id)
        .populate('programId', 'programId name shortName durationYears totalSemesters')
        .populate('branchId', 'branchId name shortName code')
        .populate('academicYearId', 'academicYearId name isCurrent');
    }
    if (!semester) {
      semester = await Semester.findOne({ semesterId: id.toUpperCase() })
        .populate('programId', 'programId name shortName durationYears totalSemesters')
        .populate('branchId', 'branchId name shortName code')
        .populate('academicYearId', 'academicYearId name isCurrent');
    }

    if (!semester) {
      return res.status(404).json({
        success: false,
        message: 'Semester not found.',
      });
    }

    res.status(200).json({
      success: true,
      semester: semester.toSafeObject(),
    });
  } catch (error) {
    next(error);
  }
};

// 5. Update Semester (OWNER)
exports.updateSemester = async (req, res, next) => {
  try {
    const { id } = req.params;
    const validation = validateSemesterInput(req.body, true);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.message,
        errors: validation.errors,
      });
    }

    let semester = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      semester = await Semester.findById(id);
    }
    if (!semester) {
      semester = await Semester.findOne({ semesterId: id.toUpperCase() });
    }

    if (!semester) {
      return res.status(404).json({
        success: false,
        message: 'Semester not found.',
      });
    }

    const { semesterName, yearNumber, status } = req.body;

    if (semesterName) semester.semesterName = semesterName.trim();
    if (yearNumber) semester.yearNumber = parseInt(yearNumber, 10);
    if (status) semester.status = status.toUpperCase();

    semester.updatedBy = req.user?.email || req.user?.id || 'OWNER';
    await semester.save();

    const populated = await Semester.findById(semester._id)
      .populate('programId', 'programId name shortName durationYears totalSemesters')
      .populate('branchId', 'branchId name shortName code')
      .populate('academicYearId', 'academicYearId name isCurrent');

    res.status(200).json({
      success: true,
      message: `${semester.semesterName} updated successfully.`,
      semester: populated.toSafeObject(),
    });
  } catch (error) {
    next(error);
  }
};

// 6. Update Semester Status (Safe Deactivation)
exports.updateSemesterStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const validation = validateAcademicStatusUpdate(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.message,
      });
    }

    let semester = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      semester = await Semester.findById(id);
    }
    if (!semester) {
      semester = await Semester.findOne({ semesterId: id.toUpperCase() });
    }

    if (!semester) {
      return res.status(404).json({
        success: false,
        message: 'Semester not found.',
      });
    }

    semester.status = req.body.status.toUpperCase();
    semester.updatedBy = req.user?.email || req.user?.id || 'OWNER';
    await semester.save();

    res.status(200).json({
      success: true,
      message: `Semester status updated to '${semester.status}'.`,
      semester: semester.toSafeObject(),
    });
  } catch (error) {
    next(error);
  }
};

// 7. Semester Statistics
exports.getSemesterStats = async (req, res, next) => {
  try {
    const total = await Semester.countDocuments();
    const active = await Semester.countDocuments({ status: 'ACTIVE' });
    const inactive = await Semester.countDocuments({ status: 'INACTIVE' });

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
