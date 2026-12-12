const Department = require('../models/Department');
const Branch = require('../models/Branch');
const { validateDepartmentInput, validateAcademicStatusUpdate } = require('../validators/academicValidator');

/**
 * Konark Institute of Science and Technology (KIST)
 * Department Controller - Phase 4 Academic Management
 */

// Helper to generate clean department ID
const generateDepartmentId = (shortName) => {
  const clean = (shortName || 'DEPT').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return `DEPT-${clean}`;
};

// 1. Create Department (OWNER)
exports.createDepartment = async (req, res, next) => {
  try {
    const validation = validateDepartmentInput(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.message,
        errors: validation.errors,
      });
    }

    const { name, shortName, description, programIds, status, departmentId: customDeptId } = req.body;

    const trimmedName = name.trim();
    const trimmedShortName = shortName.trim().toUpperCase();
    const finalDeptId = (customDeptId && customDeptId.trim().toUpperCase()) || generateDepartmentId(trimmedShortName);

    // Duplicate checks
    const existingName = await Department.findOne({ name: { $regex: new RegExp(`^${trimmedName}$`, 'i') } });
    if (existingName) {
      return res.status(400).json({
        success: false,
        message: `Department with name '${trimmedName}' already exists.`,
      });
    }

    const existingShort = await Department.findOne({ shortName: trimmedShortName });
    if (existingShort) {
      return res.status(400).json({
        success: false,
        message: `Department with short name '${trimmedShortName}' already exists.`,
      });
    }

    const existingId = await Department.findOne({ departmentId: finalDeptId });
    if (existingId) {
      return res.status(400).json({
        success: false,
        message: `Department with ID '${finalDeptId}' already exists.`,
      });
    }

    const newDepartment = await Department.create({
      departmentId: finalDeptId,
      name: trimmedName,
      shortName: trimmedShortName,
      description: description ? description.trim() : '',
      programIds: Array.isArray(programIds) ? programIds : [],
      status: status ? status.toUpperCase() : 'ACTIVE',
      createdBy: req.user ? (req.user.userId || req.user.id || 'OWNER') : 'SYSTEM',
      updatedBy: req.user ? (req.user.userId || req.user.id || 'OWNER') : 'SYSTEM',
    });

    return res.status(201).json({
      success: true,
      message: `Department '${newDepartment.name}' created successfully.`,
      department: newDepartment,
    });
  } catch (err) {
    next(err);
  }
};

// 2. Get All Departments (Query filters: programId, status, search, pagination)
exports.getDepartments = async (req, res, next) => {
  try {
    const { programId, status, search, page = 1, limit = 100 } = req.query;
    const query = {};

    if (status) {
      query.status = status.toUpperCase();
    }

    if (programId) {
      query.programIds = programId;
    }

    if (search) {
      const term = search.trim();
      query.$or = [
        { name: { $regex: term, $options: 'i' } },
        { shortName: { $regex: term, $options: 'i' } },
        { departmentId: { $regex: term, $options: 'i' } },
      ];
    }

    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 100;
    const skip = (pageNum - 1) * limitNum;

    const [departments, total] = await Promise.all([
      Department.find(query)
        .populate('programIds', 'name shortName programId')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      Department.countDocuments(query),
    ]);

    return res.status(200).json({
      success: true,
      count: departments.length,
      total,
      totalPages: Math.ceil(total / limitNum) || 1,
      currentPage: pageNum,
      departments,
    });
  } catch (err) {
    next(err);
  }
};

// 3. Get Department Stats
exports.getDepartmentStats = async (req, res, next) => {
  try {
    const [total, active, inactive] = await Promise.all([
      Department.countDocuments(),
      Department.countDocuments({ status: 'ACTIVE' }),
      Department.countDocuments({ status: 'INACTIVE' }),
    ]);

    return res.status(200).json({
      success: true,
      stats: { total, active, inactive },
    });
  } catch (err) {
    next(err);
  }
};

// 4. Get Single Department by ID
exports.getDepartmentById = async (req, res, next) => {
  try {
    const { id } = req.params;
    let department = null;

    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      department = await Department.findById(id).populate('programIds', 'name shortName programId');
    }
    if (!department) {
      department = await Department.findOne({ departmentId: id.toUpperCase() }).populate('programIds', 'name shortName programId');
    }

    if (!department) {
      return res.status(404).json({
        success: false,
        message: 'Department not found.',
      });
    }

    const branchesCount = await Branch.countDocuments({ departmentId: department._id, status: 'ACTIVE' });

    return res.status(200).json({
      success: true,
      department,
      branchesCount,
    });
  } catch (err) {
    next(err);
  }
};

// 5. Update Department (OWNER)
exports.updateDepartment = async (req, res, next) => {
  try {
    const { id } = req.params;
    let department = null;

    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      department = await Department.findById(id);
    }
    if (!department) {
      department = await Department.findOne({ departmentId: id.toUpperCase() });
    }

    if (!department) {
      return res.status(404).json({
        success: false,
        message: 'Department not found.',
      });
    }

    const validation = validateDepartmentInput(req.body, true);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.message,
        errors: validation.errors,
      });
    }

    const { name, shortName, description, programIds, status } = req.body;

    if (name) {
      const trimmedName = name.trim();
      const existing = await Department.findOne({
        name: { $regex: new RegExp(`^${trimmedName}$`, 'i') },
        _id: { $ne: department._id },
      });
      if (existing) {
        return res.status(400).json({
          success: false,
          message: `Department with name '${trimmedName}' already exists.`,
        });
      }
      department.name = trimmedName;
    }

    if (shortName) {
      const trimmedShort = shortName.trim().toUpperCase();
      const existing = await Department.findOne({
        shortName: trimmedShort,
        _id: { $ne: department._id },
      });
      if (existing) {
        return res.status(400).json({
          success: false,
          message: `Department with short name '${trimmedShort}' already exists.`,
        });
      }
      department.shortName = trimmedShort;
    }

    if (description !== undefined) department.description = description.trim();
    if (programIds !== undefined) department.programIds = Array.isArray(programIds) ? programIds : [];
    if (status) department.status = status.toUpperCase();

    department.updatedBy = req.user ? (req.user.userId || req.user.id || 'OWNER') : 'SYSTEM';

    await department.save();

    return res.status(200).json({
      success: true,
      message: `Department '${department.name}' updated successfully.`,
      department,
    });
  } catch (err) {
    next(err);
  }
};

// 6. Update Department Status (PATCH)
exports.updateDepartmentStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    let department = null;

    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      department = await Department.findById(id);
    }
    if (!department) {
      department = await Department.findOne({ departmentId: id.toUpperCase() });
    }

    if (!department) {
      return res.status(404).json({
        success: false,
        message: 'Department not found.',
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
    department.status = newStatus;
    department.updatedBy = req.user ? (req.user.userId || req.user.id || 'OWNER') : 'SYSTEM';
    await department.save();

    return res.status(200).json({
      success: true,
      message: `Department status changed to ${newStatus}.`,
      department,
    });
  } catch (err) {
    next(err);
  }
};
