const Branch = require('../models/Branch');
const Program = require('../models/Program');
const Department = require('../models/Department');
const { validateBranchInput, validateAcademicStatusUpdate } = require('../validators/academicValidator');

/**
 * Konark Institute of Science and Technology (KIST)
 * Branch Controller - Phase 4 Academic Management
 */

// Helper to generate clean branch ID
const generateBranchId = (code) => {
  const clean = (code || 'BR').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return `BR-${clean}`;
};

// 1. Create Branch (OWNER)
exports.createBranch = async (req, res, next) => {
  try {
    const validation = validateBranchInput(req.body);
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
      code,
      programId,
      departmentId,
      description,
      status,
      branchId: customBranchId,
    } = req.body;

    const trimmedName = name.trim();
    const trimmedShortName = shortName.trim();
    const trimmedCode = code.trim().toUpperCase();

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

    // Verify Department exists
    let deptDoc = null;
    if (departmentId.match(/^[0-9a-fA-F]{24}$/)) {
      deptDoc = await Department.findById(departmentId);
    }
    if (!deptDoc) {
      deptDoc = await Department.findOne({ departmentId: departmentId.toUpperCase() });
    }
    if (!deptDoc) {
      return res.status(400).json({
        success: false,
        message: 'Selected department does not exist.',
      });
    }

    const finalBranchId = (customBranchId && customBranchId.trim().toUpperCase()) || generateBranchId(trimmedCode);

    // Duplicate checks
    const existingBranchId = await Branch.findOne({ branchId: finalBranchId });
    if (existingBranchId) {
      return res.status(400).json({
        success: false,
        message: `Branch with ID '${finalBranchId}' already exists.`,
      });
    }

    // Duplicate code within the same program
    const existingCode = await Branch.findOne({ programId: programDoc._id, code: trimmedCode });
    if (existingCode) {
      return res.status(400).json({
        success: false,
        message: `Branch code '${trimmedCode}' already exists for this program.`,
      });
    }

    // Duplicate name within the same program
    const existingName = await Branch.findOne({
      programId: programDoc._id,
      name: { $regex: new RegExp(`^${trimmedName}$`, 'i') },
    });
    if (existingName) {
      return res.status(400).json({
        success: false,
        message: `Branch with name '${trimmedName}' already exists in this program.`,
      });
    }

    const newBranch = await Branch.create({
      branchId: finalBranchId,
      name: trimmedName,
      shortName: trimmedShortName,
      code: trimmedCode,
      programId: programDoc._id,
      departmentId: deptDoc._id,
      description: description ? description.trim() : '',
      status: status ? status.toUpperCase() : 'ACTIVE',
      createdBy: req.user ? (req.user.userId || req.user.id || 'OWNER') : 'SYSTEM',
      updatedBy: req.user ? (req.user.userId || req.user.id || 'OWNER') : 'SYSTEM',
    });

    const populated = await Branch.findById(newBranch._id)
      .populate('programId', 'name shortName programId')
      .populate('departmentId', 'name shortName departmentId');

    return res.status(201).json({
      success: true,
      message: `Branch '${newBranch.name}' created successfully.`,
      branch: populated,
    });
  } catch (err) {
    next(err);
  }
};

// 2. Get All Branches (Filter by programId, departmentId, status, search, pagination)
exports.getBranches = async (req, res, next) => {
  try {
    const { programId, departmentId, status, search, page = 1, limit = 100 } = req.query;
    const query = {};

    if (status) {
      query.status = status.toUpperCase();
    }

    if (programId) {
      if (programId.match(/^[0-9a-fA-F]{24}$/)) {
        query.programId = programId;
      } else {
        const prog = await Program.findOne({ $or: [{ programId: programId.toUpperCase() }, { shortName: programId }] });
        if (prog) {
          query.programId = prog._id;
        } else {
          query.programId = null; // No match
        }
      }
    }

    if (departmentId) {
      if (departmentId.match(/^[0-9a-fA-F]{24}$/)) {
        query.departmentId = departmentId;
      } else {
        const dept = await Department.findOne({ $or: [{ departmentId: departmentId.toUpperCase() }, { shortName: departmentId.toUpperCase() }] });
        if (dept) {
          query.departmentId = dept._id;
        } else {
          query.departmentId = null;
        }
      }
    }

    if (search) {
      const term = search.trim();
      query.$or = [
        { name: { $regex: term, $options: 'i' } },
        { shortName: { $regex: term, $options: 'i' } },
        { code: { $regex: term, $options: 'i' } },
        { branchId: { $regex: term, $options: 'i' } },
      ];
    }

    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 100;
    const skip = (pageNum - 1) * limitNum;

    const [branches, total] = await Promise.all([
      Branch.find(query)
        .populate('programId', 'name shortName programId')
        .populate('departmentId', 'name shortName departmentId')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      Branch.countDocuments(query),
    ]);

    return res.status(200).json({
      success: true,
      count: branches.length,
      total,
      totalPages: Math.ceil(total / limitNum) || 1,
      currentPage: pageNum,
      branches,
    });
  } catch (err) {
    next(err);
  }
};

// 3. Get Branch Stats
exports.getBranchStats = async (req, res, next) => {
  try {
    const [total, active, inactive] = await Promise.all([
      Branch.countDocuments(),
      Branch.countDocuments({ status: 'ACTIVE' }),
      Branch.countDocuments({ status: 'INACTIVE' }),
    ]);

    return res.status(200).json({
      success: true,
      stats: { total, active, inactive },
    });
  } catch (err) {
    next(err);
  }
};

// 4. Get Single Branch by ID
exports.getBranchById = async (req, res, next) => {
  try {
    const { id } = req.params;
    let branch = null;

    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      branch = await Branch.findById(id)
        .populate('programId', 'name shortName programId')
        .populate('departmentId', 'name shortName departmentId');
    }
    if (!branch) {
      branch = await Branch.findOne({ branchId: id.toUpperCase() })
        .populate('programId', 'name shortName programId')
        .populate('departmentId', 'name shortName departmentId');
    }

    if (!branch) {
      return res.status(404).json({
        success: false,
        message: 'Branch not found.',
      });
    }

    return res.status(200).json({
      success: true,
      branch,
    });
  } catch (err) {
    next(err);
  }
};

// 5. Update Branch (OWNER)
exports.updateBranch = async (req, res, next) => {
  try {
    const { id } = req.params;
    let branch = null;

    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      branch = await Branch.findById(id);
    }
    if (!branch) {
      branch = await Branch.findOne({ branchId: id.toUpperCase() });
    }

    if (!branch) {
      return res.status(404).json({
        success: false,
        message: 'Branch not found.',
      });
    }

    const validation = validateBranchInput(req.body, true);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.message,
        errors: validation.errors,
      });
    }

    const { name, shortName, code, programId, departmentId, description, status } = req.body;

    let targetProgramId = branch.programId;
    if (programId) {
      let pDoc = null;
      if (programId.match(/^[0-9a-fA-F]{24}$/)) pDoc = await Program.findById(programId);
      if (!pDoc) pDoc = await Program.findOne({ programId: programId.toUpperCase() });
      if (!pDoc) {
        return res.status(400).json({ success: false, message: 'Selected program does not exist.' });
      }
      targetProgramId = pDoc._id;
      branch.programId = pDoc._id;
    }

    if (departmentId) {
      let dDoc = null;
      if (departmentId.match(/^[0-9a-fA-F]{24}$/)) dDoc = await Department.findById(departmentId);
      if (!dDoc) dDoc = await Department.findOne({ departmentId: departmentId.toUpperCase() });
      if (!dDoc) {
        return res.status(400).json({ success: false, message: 'Selected department does not exist.' });
      }
      branch.departmentId = dDoc._id;
    }

    if (code) {
      const trimmedCode = code.trim().toUpperCase();
      const existing = await Branch.findOne({
        programId: targetProgramId,
        code: trimmedCode,
        _id: { $ne: branch._id },
      });
      if (existing) {
        return res.status(400).json({
          success: false,
          message: `Branch code '${trimmedCode}' already exists for this program.`,
        });
      }
      branch.code = trimmedCode;
    }

    if (name) {
      const trimmedName = name.trim();
      const existing = await Branch.findOne({
        programId: targetProgramId,
        name: { $regex: new RegExp(`^${trimmedName}$`, 'i') },
        _id: { $ne: branch._id },
      });
      if (existing) {
        return res.status(400).json({
          success: false,
          message: `Branch with name '${trimmedName}' already exists in this program.`,
        });
      }
      branch.name = trimmedName;
    }

    if (shortName) branch.shortName = shortName.trim();
    if (description !== undefined) branch.description = description.trim();
    if (status) branch.status = status.toUpperCase();

    branch.updatedBy = req.user ? (req.user.userId || req.user.id || 'OWNER') : 'SYSTEM';

    await branch.save();

    const populated = await Branch.findById(branch._id)
      .populate('programId', 'name shortName programId')
      .populate('departmentId', 'name shortName departmentId');

    return res.status(200).json({
      success: true,
      message: `Branch '${branch.name}' updated successfully.`,
      branch: populated,
    });
  } catch (err) {
    next(err);
  }
};

// 6. Update Branch Status (PATCH)
exports.updateBranchStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    let branch = null;

    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      branch = await Branch.findById(id);
    }
    if (!branch) {
      branch = await Branch.findOne({ branchId: id.toUpperCase() });
    }

    if (!branch) {
      return res.status(404).json({
        success: false,
        message: 'Branch not found.',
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
    branch.status = newStatus;
    branch.updatedBy = req.user ? (req.user.userId || req.user.id || 'OWNER') : 'SYSTEM';
    await branch.save();

    return res.status(200).json({
      success: true,
      message: `Branch status changed to ${newStatus}.`,
      branch,
    });
  } catch (err) {
    next(err);
  }
};
