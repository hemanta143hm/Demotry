const Program = require('../models/Program');
const Branch = require('../models/Branch');
const { validateProgramInput, validateAcademicStatusUpdate } = require('../validators/academicValidator');

/**
 * Konark Institute of Science and Technology (KIST)
 * Program Controller - Phase 4 Academic Management
 */

// Helper to generate a clean program ID if not supplied
const generateProgramId = (shortName) => {
  const clean = (shortName || 'PROG').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return `PROG-${clean}`;
};

// 1. Create Program (OWNER)
exports.createProgram = async (req, res, next) => {
  try {
    const validation = validateProgramInput(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.message,
        errors: validation.errors,
      });
    }

    const {
      name,
      shortName,
      level,
      durationYears,
      totalSemesters,
      university,
      description,
      status,
      programId: customProgramId,
    } = req.body;

    const trimmedName = name.trim();
    const trimmedShortName = shortName.trim().toUpperCase();
    const finalProgramId = (customProgramId && customProgramId.trim().toUpperCase()) || generateProgramId(trimmedShortName);

    // Duplicate checks
    const existingName = await Program.findOne({ name: { $regex: new RegExp(`^${trimmedName}$`, 'i') } });
    if (existingName) {
      return res.status(400).json({
        success: false,
        message: `Program with name '${trimmedName}' already exists.`,
      });
    }

    const existingShortName = await Program.findOne({ shortName: trimmedShortName });
    if (existingShortName) {
      return res.status(400).json({
        success: false,
        message: `Program with short name '${trimmedShortName}' already exists.`,
      });
    }

    const existingId = await Program.findOne({ programId: finalProgramId });
    if (existingId) {
      return res.status(400).json({
        success: false,
        message: `Program with ID '${finalProgramId}' already exists.`,
      });
    }

    const newProgram = await Program.create({
      programId: finalProgramId,
      name: trimmedName,
      shortName: trimmedShortName,
      level: level.toUpperCase(),
      durationYears: parseInt(durationYears, 10),
      totalSemesters: parseInt(totalSemesters, 10),
      university: university ? university.trim() : 'Biju Patnaik University of Technology (BPUT)',
      description: description ? description.trim() : '',
      status: status ? status.toUpperCase() : 'ACTIVE',
      createdBy: req.user ? (req.user.userId || req.user.id || 'OWNER') : 'SYSTEM',
      updatedBy: req.user ? (req.user.userId || req.user.id || 'OWNER') : 'SYSTEM',
    });

    return res.status(201).json({
      success: true,
      message: `Program '${newProgram.shortName}' created successfully.`,
      program: newProgram,
    });
  } catch (err) {
    next(err);
  }
};

// 2. Get All Programs (Query filters, search, pagination)
exports.getPrograms = async (req, res, next) => {
  try {
    const { status, level, search, page = 1, limit = 100 } = req.query;
    const query = {};

    if (status) {
      query.status = status.toUpperCase();
    }

    if (level) {
      query.level = level.toUpperCase();
    }

    if (search) {
      const term = search.trim();
      query.$or = [
        { name: { $regex: term, $options: 'i' } },
        { shortName: { $regex: term, $options: 'i' } },
        { programId: { $regex: term, $options: 'i' } },
      ];
    }

    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 100;
    const skip = (pageNum - 1) * limitNum;

    const [programs, total] = await Promise.all([
      Program.find(query).sort({ createdAt: -1 }).skip(skip).limit(limitNum),
      Program.countDocuments(query),
    ]);

    return res.status(200).json({
      success: true,
      count: programs.length,
      total,
      totalPages: Math.ceil(total / limitNum) || 1,
      currentPage: pageNum,
      programs,
    });
  } catch (err) {
    next(err);
  }
};

// 3. Get Program Stats
exports.getProgramStats = async (req, res, next) => {
  try {
    const [total, active, inactive] = await Promise.all([
      Program.countDocuments(),
      Program.countDocuments({ status: 'ACTIVE' }),
      Program.countDocuments({ status: 'INACTIVE' }),
    ]);

    return res.status(200).json({
      success: true,
      stats: { total, active, inactive },
    });
  } catch (err) {
    next(err);
  }
};

// 4. Get Single Program by ID
exports.getProgramById = async (req, res, next) => {
  try {
    const { id } = req.params;
    let program = null;

    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      program = await Program.findById(id);
    }
    if (!program) {
      program = await Program.findOne({ programId: id.toUpperCase() });
    }

    if (!program) {
      return res.status(404).json({
        success: false,
        message: 'Program not found.',
      });
    }

    // Also get active branches count for this program
    const branchesCount = await Branch.countDocuments({ programId: program._id, status: 'ACTIVE' });

    return res.status(200).json({
      success: true,
      program,
      branchesCount,
    });
  } catch (err) {
    next(err);
  }
};

// 5. Update Program (OWNER)
exports.updateProgram = async (req, res, next) => {
  try {
    const { id } = req.params;
    let program = null;

    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      program = await Program.findById(id);
    }
    if (!program) {
      program = await Program.findOne({ programId: id.toUpperCase() });
    }

    if (!program) {
      return res.status(404).json({
        success: false,
        message: 'Program not found.',
      });
    }

    const validation = validateProgramInput(req.body, true);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.message,
        errors: validation.errors,
      });
    }

    const { name, shortName, level, durationYears, totalSemesters, university, description, status } = req.body;

    if (name) {
      const trimmedName = name.trim();
      const existing = await Program.findOne({
        name: { $regex: new RegExp(`^${trimmedName}$`, 'i') },
        _id: { $ne: program._id },
      });
      if (existing) {
        return res.status(400).json({
          success: false,
          message: `Program with name '${trimmedName}' already exists.`,
        });
      }
      program.name = trimmedName;
    }

    if (shortName) {
      const trimmedShort = shortName.trim().toUpperCase();
      const existing = await Program.findOne({
        shortName: trimmedShort,
        _id: { $ne: program._id },
      });
      if (existing) {
        return res.status(400).json({
          success: false,
          message: `Program with short name '${trimmedShort}' already exists.`,
        });
      }
      program.shortName = trimmedShort;
    }

    if (level) program.level = level.toUpperCase();
    if (durationYears !== undefined) program.durationYears = parseInt(durationYears, 10);
    if (totalSemesters !== undefined) program.totalSemesters = parseInt(totalSemesters, 10);
    if (university !== undefined) program.university = university.trim();
    if (description !== undefined) program.description = description.trim();
    if (status) program.status = status.toUpperCase();

    program.updatedBy = req.user ? (req.user.userId || req.user.id || 'OWNER') : 'SYSTEM';

    await program.save();

    return res.status(200).json({
      success: true,
      message: `Program '${program.shortName}' updated successfully.`,
      program,
    });
  } catch (err) {
    next(err);
  }
};

// 6. Update Program Status (PATCH)
exports.updateProgramStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    let program = null;

    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      program = await Program.findById(id);
    }
    if (!program) {
      program = await Program.findOne({ programId: id.toUpperCase() });
    }

    if (!program) {
      return res.status(404).json({
        success: false,
        message: 'Program not found.',
      });
    }

    const validation = validateAcademicStatusUpdate(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.message,
      });
    }

    const newStatus = req.body.status.toUpperCase();
    program.status = newStatus;
    program.updatedBy = req.user ? (req.user.userId || req.user.id || 'OWNER') : 'SYSTEM';
    await program.save();

    return res.status(200).json({
      success: true,
      message: `Program status changed to ${newStatus}.`,
      program,
    });
  } catch (err) {
    next(err);
  }
};
