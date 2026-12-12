const AcademicYear = require('../models/AcademicYear');
const {
  validateAcademicYearInput,
  validateAcademicStatusUpdate,
} = require('../validators/curriculumValidator');

/**
 * Konark Institute of Science and Technology (KIST)
 * Academic Year Controller - Phase 5
 */

// Helper to generate academic year ID
const generateAcademicYearId = (name) => {
  const clean = (name || '').replace(/[^A-Za-z0-9]/g, '-').toUpperCase();
  return `AY-${clean}`;
};

// 1. Create Academic Year (OWNER)
exports.createAcademicYear = async (req, res, next) => {
  try {
    const validation = validateAcademicYearInput(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.message,
        errors: validation.errors,
      });
    }

    const { name, startDate, endDate, isCurrent, status, academicYearId } = req.body;
    const trimmedName = name.trim();
    const finalYearId = academicYearId ? academicYearId.trim().toUpperCase() : generateAcademicYearId(trimmedName);

    // Duplicate check
    const existing = await AcademicYear.findOne({
      $or: [{ name: trimmedName }, { academicYearId: finalYearId }],
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        message: `Academic Year '${trimmedName}' or ID '${finalYearId}' already exists.`,
      });
    }

    const setAsCurrent = Boolean(isCurrent);

    // If set as current, unset any other current year first
    if (setAsCurrent) {
      await AcademicYear.updateMany({}, { $set: { isCurrent: false } });
    }

    const academicYear = new AcademicYear({
      academicYearId: finalYearId,
      name: trimmedName,
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      isCurrent: setAsCurrent,
      status: status ? status.toUpperCase() : 'ACTIVE',
      createdBy: req.user?.email || req.user?.id || 'OWNER',
      updatedBy: req.user?.email || req.user?.id || 'OWNER',
    });

    await academicYear.save();

    res.status(201).json({
      success: true,
      message: `Academic Year '${academicYear.name}' created successfully.`,
      academicYear: academicYear.toSafeObject(),
    });
  } catch (error) {
    next(error);
  }
};

// 2. Get All Academic Years (with filtering)
exports.getAcademicYears = async (req, res, next) => {
  try {
    const { status, isCurrent, search } = req.query;
    const query = {};

    if (status && status !== 'ALL') {
      query.status = status.toUpperCase();
    }

    if (isCurrent !== undefined && isCurrent !== '') {
      query.isCurrent = isCurrent === 'true';
    }

    if (search && search.trim()) {
      query.name = { $regex: search.trim(), $options: 'i' };
    }

    const academicYears = await AcademicYear.find(query).sort({ startDate: -1 });

    res.status(200).json({
      success: true,
      count: academicYears.length,
      academicYears: academicYears.map((ay) => ay.toSafeObject()),
    });
  } catch (error) {
    next(error);
  }
};

// 3. Get Academic Year By ID or academicYearId
exports.getAcademicYearById = async (req, res, next) => {
  try {
    const { id } = req.params;
    let academicYear = null;

    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      academicYear = await AcademicYear.findById(id);
    }
    if (!academicYear) {
      academicYear = await AcademicYear.findOne({ academicYearId: id.toUpperCase() });
    }

    if (!academicYear) {
      return res.status(404).json({
        success: false,
        message: 'Academic Year not found.',
      });
    }

    res.status(200).json({
      success: true,
      academicYear: academicYear.toSafeObject(),
    });
  } catch (error) {
    next(error);
  }
};

// 4. Update Academic Year (OWNER)
exports.updateAcademicYear = async (req, res, next) => {
  try {
    const { id } = req.params;
    const validation = validateAcademicYearInput(req.body, true);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.message,
        errors: validation.errors,
      });
    }

    let academicYear = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      academicYear = await AcademicYear.findById(id);
    }
    if (!academicYear) {
      academicYear = await AcademicYear.findOne({ academicYearId: id.toUpperCase() });
    }

    if (!academicYear) {
      return res.status(404).json({
        success: false,
        message: 'Academic Year not found.',
      });
    }

    const { name, startDate, endDate, isCurrent, status } = req.body;

    if (name && name.trim() !== academicYear.name) {
      const duplicate = await AcademicYear.findOne({
        _id: { $ne: academicYear._id },
        name: name.trim(),
      });
      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: `Academic Year '${name.trim()}' already exists.`,
        });
      }
      academicYear.name = name.trim();
    }

    if (startDate) academicYear.startDate = new Date(startDate);
    if (endDate) academicYear.endDate = new Date(endDate);
    if (status) academicYear.status = status.toUpperCase();

    if (isCurrent !== undefined) {
      const setAsCurrent = Boolean(isCurrent);
      if (setAsCurrent) {
        await AcademicYear.updateMany(
          { _id: { $ne: academicYear._id } },
          { $set: { isCurrent: false } }
        );
      }
      academicYear.isCurrent = setAsCurrent;
    }

    academicYear.updatedBy = req.user?.email || req.user?.id || 'OWNER';
    await academicYear.save();

    res.status(200).json({
      success: true,
      message: `Academic Year '${academicYear.name}' updated successfully.`,
      academicYear: academicYear.toSafeObject(),
    });
  } catch (error) {
    next(error);
  }
};

// 5. Update Status (Safe Deactivation)
exports.updateAcademicYearStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const validation = validateAcademicStatusUpdate(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.message,
      });
    }

    let academicYear = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      academicYear = await AcademicYear.findById(id);
    }
    if (!academicYear) {
      academicYear = await AcademicYear.findOne({ academicYearId: id.toUpperCase() });
    }

    if (!academicYear) {
      return res.status(404).json({
        success: false,
        message: 'Academic Year not found.',
      });
    }

    academicYear.status = req.body.status.toUpperCase();
    academicYear.updatedBy = req.user?.email || req.user?.id || 'OWNER';
    await academicYear.save();

    res.status(200).json({
      success: true,
      message: `Academic Year status changed to '${academicYear.status}'.`,
      academicYear: academicYear.toSafeObject(),
    });
  } catch (error) {
    next(error);
  }
};

// 6. Set Current Academic Year
exports.setCurrentAcademicYear = async (req, res, next) => {
  try {
    const { id } = req.params;

    let academicYear = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      academicYear = await AcademicYear.findById(id);
    }
    if (!academicYear) {
      academicYear = await AcademicYear.findOne({ academicYearId: id.toUpperCase() });
    }

    if (!academicYear) {
      return res.status(404).json({
        success: false,
        message: 'Academic Year not found.',
      });
    }

    // Unset current on all others
    await AcademicYear.updateMany({}, { $set: { isCurrent: false } });

    academicYear.isCurrent = true;
    academicYear.status = 'ACTIVE'; // Current academic year must be active
    academicYear.updatedBy = req.user?.email || req.user?.id || 'OWNER';
    await academicYear.save();

    res.status(200).json({
      success: true,
      message: `'${academicYear.name}' is now set as the Current Academic Year.`,
      academicYear: academicYear.toSafeObject(),
    });
  } catch (error) {
    next(error);
  }
};

// 7. Academic Year Statistics
exports.getAcademicYearStats = async (req, res, next) => {
  try {
    const total = await AcademicYear.countDocuments();
    const active = await AcademicYear.countDocuments({ status: 'ACTIVE' });
    const inactive = await AcademicYear.countDocuments({ status: 'INACTIVE' });
    const current = await AcademicYear.findOne({ isCurrent: true });

    res.status(200).json({
      success: true,
      stats: {
        total,
        active,
        inactive,
        currentYear: current ? current.toSafeObject() : null,
      },
    });
  } catch (error) {
    next(error);
  }
};
