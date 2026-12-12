const bcrypt = require('bcryptjs');
const Faculty = require('../models/Faculty');
const User = require('../models/User');
const { validateFacultyInput } = require('../validators/facultyValidator');
const { generateFacultyId, generateTemporaryPassword } = require('../utils/facultyIdGenerator');

/**
 * POST /api/faculty
 * Atomically creates User authentication account (role: TEACHER) and Faculty profile
 * Accessible by OWNER
 */
const createFaculty = async (req, res, next) => {
  let createdUser = null;

  try {
    const data = req.body;

    // 1. Input Validation
    const validation = validateFacultyInput(data);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.message,
        errors: validation.errors,
      });
    }

    const email = data.email.toLowerCase().trim();

    // 2. Duplicate Check: Email
    const existingUserWithEmail = await User.findOne({ email });
    if (existingUserWithEmail) {
      return res.status(400).json({
        success: false,
        message: 'Faculty with this email already exists.',
      });
    }

    const existingFacultyWithEmail = await Faculty.findOne({ email });
    if (existingFacultyWithEmail) {
      return res.status(400).json({
        success: false,
        message: 'Faculty with this email already exists.',
      });
    }

    // Duplicate Check: Employee ID (if provided)
    if (data.employeeId && data.employeeId.trim()) {
      const empId = data.employeeId.trim();
      const existingEmp = await Faculty.findOne({ employeeId: empId });
      if (existingEmp) {
        return res.status(400).json({
          success: false,
          message: 'Employee ID already exists.',
        });
      }
    }

    // 3. Generate unique Faculty ID (or validate custom one)
    let facultyId = (data.facultyId || '').trim().toUpperCase();
    if (!facultyId) {
      facultyId = await generateFacultyId();
    } else {
      const existingFacultyId = await Faculty.findOne({ facultyId });
      const existingUserId = await User.findOne({ userId: facultyId });
      if (existingFacultyId || existingUserId) {
        return res.status(400).json({
          success: false,
          message: `Faculty ID '${facultyId}' already exists. Please choose another or let the system auto-generate it.`,
        });
      }
    }

    // 4. Generate & Hash Password
    const plainPassword = data.password || generateTemporaryPassword();
    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(plainPassword, salt);

    // 5. Create User Record (role: TEACHER)
    createdUser = new User({
      userId: facultyId,
      name: data.name.trim(),
      email: email,
      role: 'TEACHER',
      status: data.status || 'ACTIVE',
      passwordHash: passwordHash,
      profilePhoto: data.profilePhoto || '',
    });

    await createdUser.save();

    // 6. Normalize Array Fields for Academic Association
    let teachingPrograms = ['B.Tech'];
    if (Array.isArray(data.teachingPrograms) && data.teachingPrograms.length > 0) {
      teachingPrograms = data.teachingPrograms.map((p) => String(p).trim()).filter(Boolean);
    } else if (typeof data.teachingPrograms === 'string' && data.teachingPrograms.trim()) {
      teachingPrograms = data.teachingPrograms.split(',').map((p) => p.trim()).filter(Boolean);
    }

    let teachingBranches = [];
    if (Array.isArray(data.teachingBranches)) {
      teachingBranches = data.teachingBranches.map((b) => String(b).trim()).filter(Boolean);
    } else if (typeof data.teachingBranches === 'string' && data.teachingBranches.trim()) {
      teachingBranches = data.teachingBranches.split(',').map((b) => b.trim()).filter(Boolean);
    }

    // 7. Create Faculty Record linked to User
    const faculty = new Faculty({
      userId: createdUser.userId,
      facultyId: facultyId,
      employeeId: (data.employeeId || '').trim(),

      // Personal
      name: data.name.trim(),
      profilePhoto: data.profilePhoto || '',
      dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null,
      gender: data.gender || 'MALE',
      bloodGroup: (data.bloodGroup || '').trim(),
      nationality: (data.nationality || 'Indian').trim(),

      // Contact
      email: email,
      phone: data.phone.trim(),
      alternatePhone: (data.alternatePhone || '').trim(),
      address: (data.address || '').trim(),
      city: (data.city || '').trim(),
      district: (data.district || '').trim(),
      state: (data.state || 'Odisha').trim(),
      pincode: (data.pincode || '').toString().trim(),

      // Professional
      designation: data.designation.trim(),
      department: data.department.trim(),
      branch: (data.branch || '').trim(),
      programId: data.programId || null,
      departmentId: data.departmentId || null,
      branchId: data.branchId || null,
      qualification: data.qualification.trim(),
      specialization: (data.specialization || '').trim(),
      experience: (data.experience || '').trim(),
      previousInstitution: (data.previousInstitution || '').trim(),
      joiningDate: data.joiningDate ? new Date(data.joiningDate) : new Date(),
      employmentType: (data.employmentType || 'Full Time').trim(),
      facultyType: (data.facultyType || 'Teaching Faculty').trim(),

      // Academic Association
      teachingPrograms: teachingPrograms,
      teachingBranches: teachingBranches,
      academicYear: (data.academicYear || '2026-2027').trim(),

      // Future-Ready Fields
      assignedSubjects: [],
      assignedClasses: [],

      // Status
      status: data.status || 'ACTIVE',
      createdBy: req.user ? req.user.userId : 'ADMIN',
      updatedBy: req.user ? req.user.userId : 'ADMIN',
    });

    await faculty.save();

    return res.status(201).json({
      success: true,
      message: 'Faculty admitted and account created successfully.',
      faculty: faculty.toSafeObject(),
      account: {
        userId: createdUser.userId,
        facultyId: faculty.facultyId,
        employeeId: faculty.employeeId,
        email: createdUser.email,
        temporaryPassword: plainPassword,
        role: createdUser.role,
        status: createdUser.status,
      },
    });
  } catch (error) {
    // Atomic Rollback: remove orphan user if Faculty creation failed
    if (createdUser && createdUser._id) {
      try {
        await User.findByIdAndDelete(createdUser._id);
        console.warn(`[Atomic Rollback] Deleted orphan User ${createdUser.userId} after Faculty save failure.`);
      } catch (rollbackErr) {
        console.error('[Rollback Error] Failed to delete orphan User:', rollbackErr.message);
      }
    }
    next(error);
  }
};

/**
 * GET /api/faculty
 * List faculty members with search, filters, and pagination
 * Accessible by OWNER
 */
const getFaculty = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const skip = (page - 1) * limit;

    const query = {};

    // 1. Text Search across multiple fields
    if (req.query.search && req.query.search.trim()) {
      const searchRegex = new RegExp(req.query.search.trim(), 'i');
      query.$or = [
        { name: searchRegex },
        { facultyId: searchRegex },
        { employeeId: searchRegex },
        { email: searchRegex },
        { phone: searchRegex },
        { department: searchRegex },
        { branch: searchRegex },
        { designation: searchRegex },
        { specialization: searchRegex },
      ];
    }

    // 2. Structured Filters
    if (req.query.department && req.query.department.trim()) {
      query.department = new RegExp(`^${req.query.department.trim()}$`, 'i');
    }

    if (req.query.branch && req.query.branch.trim()) {
      query.branch = new RegExp(`^${req.query.branch.trim()}$`, 'i');
    }

    if (req.query.designation && req.query.designation.trim()) {
      query.designation = new RegExp(`^${req.query.designation.trim()}$`, 'i');
    }

    if (req.query.employmentType && req.query.employmentType.trim()) {
      query.employmentType = new RegExp(`^${req.query.employmentType.trim()}$`, 'i');
    }

    if (req.query.facultyType && req.query.facultyType.trim()) {
      query.facultyType = new RegExp(`^${req.query.facultyType.trim()}$`, 'i');
    }

    if (req.query.status && req.query.status.trim()) {
      query.status = req.query.status.toUpperCase().trim();
    }

    if (req.query.academicYear && req.query.academicYear.trim()) {
      query.academicYear = req.query.academicYear.trim();
    }

    // Execute query with pagination
    const [facultyList, totalCount] = await Promise.all([
      Faculty.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit),
      Faculty.countDocuments(query),
    ]);

    const totalPages = Math.ceil(totalCount / limit) || 1;

    return res.status(200).json({
      success: true,
      count: facultyList.length,
      total: totalCount,
      page,
      totalPages,
      faculty: facultyList.map((f) => f.toSafeObject()),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/faculty/stats
 * Aggregate live faculty counts by status for Owner dashboard
 * Accessible by OWNER
 */
const getFacultyStats = async (req, res, next) => {
  try {
    const [total, active, inactive, suspended, retired, resigned] = await Promise.all([
      Faculty.countDocuments(),
      Faculty.countDocuments({ status: 'ACTIVE' }),
      Faculty.countDocuments({ status: 'INACTIVE' }),
      Faculty.countDocuments({ status: 'SUSPENDED' }),
      Faculty.countDocuments({ status: 'RETIRED' }),
      Faculty.countDocuments({ status: 'RESIGNED' }),
    ]);

    return res.status(200).json({
      success: true,
      stats: {
        total,
        active,
        inactive,
        suspended,
        retired,
        resigned,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/faculty/me
 * Retrieve self profile for authenticated TEACHER
 * Prevents faculty from accessing other faculty members' profiles
 */
const getFacultySelfProfile = async (req, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }

    const faculty = await Faculty.findOne({
      $or: [
        { userId: req.user.userId },
        { facultyId: req.user.userId },
        { email: req.user.email.toLowerCase() },
      ],
    });

    if (!faculty) {
      return res.status(404).json({
        success: false,
        message: 'Faculty profile not found for this user account.',
      });
    }

    return res.status(200).json({
      success: true,
      faculty: faculty.toSafeObject(),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/faculty/:id
 * Retrieve individual faculty record by Mongo _id, facultyId, or employeeId
 * Accessible by OWNER
 */
const getFacultyById = async (req, res, next) => {
  try {
    const id = req.params.id;
    let faculty = null;

    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      faculty = await Faculty.findById(id);
    }

    if (!faculty) {
      faculty = await Faculty.findOne({
        $or: [
          { facultyId: id.toUpperCase() },
          { userId: id },
          { employeeId: id },
        ],
      });
    }

    if (!faculty) {
      return res.status(404).json({
        success: false,
        message: 'Faculty record not found.',
      });
    }

    return res.status(200).json({
      success: true,
      faculty: faculty.toSafeObject(),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/faculty/:id
 * Update faculty information and synchronize with linked User account
 * Accessible by OWNER
 */
const updateFaculty = async (req, res, next) => {
  try {
    const id = req.params.id;
    const updates = req.body;

    // Validate update fields
    const validation = validateFacultyInput(updates, true);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.message,
        errors: validation.errors,
      });
    }

    let faculty = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      faculty = await Faculty.findById(id);
    }
    if (!faculty) {
      faculty = await Faculty.findOne({
        $or: [
          { facultyId: id.toUpperCase() },
          { userId: id },
          { employeeId: id },
        ],
      });
    }

    if (!faculty) {
      return res.status(404).json({
        success: false,
        message: 'Faculty record not found.',
      });
    }

    // Check duplicate email if email is being modified
    if (updates.email && updates.email.toLowerCase().trim() !== faculty.email.toLowerCase()) {
      const newEmail = updates.email.toLowerCase().trim();
      const existingUser = await User.findOne({ email: newEmail, userId: { $ne: faculty.userId } });
      if (existingUser) {
        return res.status(400).json({
          success: false,
          message: 'An account with this email address already exists.',
        });
      }
      const existingFaculty = await Faculty.findOne({ email: newEmail, _id: { $ne: faculty._id } });
      if (existingFaculty) {
        return res.status(400).json({
          success: false,
          message: 'Faculty with this email already exists.',
        });
      }
      faculty.email = newEmail;
    }

    // Check duplicate employeeId if being modified
    if (updates.employeeId !== undefined && updates.employeeId.trim() !== faculty.employeeId) {
      const newEmpId = updates.employeeId.trim();
      if (newEmpId) {
        const existingEmp = await Faculty.findOne({ employeeId: newEmpId, _id: { $ne: faculty._id } });
        if (existingEmp) {
          return res.status(400).json({
            success: false,
            message: 'Employee ID already exists.',
          });
        }
      }
      faculty.employeeId = newEmpId;
    }

    // Apply personal updates
    if (updates.name !== undefined) faculty.name = updates.name.trim();
    if (updates.phone !== undefined) faculty.phone = updates.phone.trim();
    if (updates.alternatePhone !== undefined) faculty.alternatePhone = updates.alternatePhone.trim();
    if (updates.profilePhoto !== undefined) faculty.profilePhoto = updates.profilePhoto;
    if (updates.dateOfBirth !== undefined)
      faculty.dateOfBirth = updates.dateOfBirth ? new Date(updates.dateOfBirth) : null;
    if (updates.gender !== undefined) faculty.gender = updates.gender;
    if (updates.bloodGroup !== undefined) faculty.bloodGroup = updates.bloodGroup.trim();
    if (updates.nationality !== undefined) faculty.nationality = updates.nationality.trim();
    if (updates.address !== undefined) faculty.address = updates.address.trim();
    if (updates.city !== undefined) faculty.city = updates.city.trim();
    if (updates.district !== undefined) faculty.district = updates.district.trim();
    if (updates.state !== undefined) faculty.state = updates.state.trim();
    if (updates.pincode !== undefined) faculty.pincode = updates.pincode.toString().trim();

    // Professional updates
    if (updates.designation !== undefined) faculty.designation = updates.designation.trim();
    if (updates.department !== undefined) faculty.department = updates.department.trim();
    if (updates.branch !== undefined) faculty.branch = updates.branch.trim();
    if (updates.qualification !== undefined) faculty.qualification = updates.qualification.trim();
    if (updates.specialization !== undefined) faculty.specialization = updates.specialization.trim();
    if (updates.experience !== undefined) faculty.experience = updates.experience.trim();
    if (updates.previousInstitution !== undefined) faculty.previousInstitution = updates.previousInstitution.trim();
    if (updates.joiningDate !== undefined) faculty.joiningDate = updates.joiningDate ? new Date(updates.joiningDate) : faculty.joiningDate;
    if (updates.employmentType !== undefined) faculty.employmentType = updates.employmentType.trim();
    if (updates.facultyType !== undefined) faculty.facultyType = updates.facultyType.trim();

    // Academic updates
    if (updates.teachingPrograms !== undefined) {
      if (Array.isArray(updates.teachingPrograms)) {
        faculty.teachingPrograms = updates.teachingPrograms.map((p) => String(p).trim()).filter(Boolean);
      } else if (typeof updates.teachingPrograms === 'string') {
        faculty.teachingPrograms = updates.teachingPrograms.split(',').map((p) => p.trim()).filter(Boolean);
      }
    }

    if (updates.teachingBranches !== undefined) {
      if (Array.isArray(updates.teachingBranches)) {
        faculty.teachingBranches = updates.teachingBranches.map((b) => String(b).trim()).filter(Boolean);
      } else if (typeof updates.teachingBranches === 'string') {
        faculty.teachingBranches = updates.teachingBranches.split(',').map((b) => b.trim()).filter(Boolean);
      }
    }

    if (updates.academicYear !== undefined) faculty.academicYear = updates.academicYear.trim();

    // Status update if provided
    if (updates.status !== undefined) {
      const allowedStatuses = ['ACTIVE', 'INACTIVE', 'SUSPENDED', 'RETIRED', 'RESIGNED'];
      const st = updates.status.toUpperCase().trim();
      if (allowedStatuses.includes(st)) {
        faculty.status = st;
      }
    }

    faculty.updatedBy = req.user ? req.user.userId : 'ADMIN';
    await faculty.save();

    // Synchronize with linked User account (name, email, status, profilePhoto)
    await User.findOneAndUpdate(
      { userId: faculty.userId },
      {
        name: faculty.name,
        email: faculty.email,
        status: faculty.status,
        profilePhoto: faculty.profilePhoto,
      }
    );

    return res.status(200).json({
      success: true,
      message: 'Faculty updated successfully',
      faculty: faculty.toSafeObject(),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/faculty/:id/status
 * Activate, deactivate, or suspend a faculty and immediately reflect in User auth
 * Accessible by OWNER
 */
const updateFacultyStatus = async (req, res, next) => {
  try {
    const id = req.params.id;
    const { status } = req.body;

    const allowedStatuses = ['ACTIVE', 'INACTIVE', 'SUSPENDED', 'RETIRED', 'RESIGNED'];
    const targetStatus = (status || '').toUpperCase().trim();

    if (!allowedStatuses.includes(targetStatus)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Must be one of: ${allowedStatuses.join(', ')}`,
      });
    }

    let faculty = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      faculty = await Faculty.findById(id);
    }
    if (!faculty) {
      faculty = await Faculty.findOne({
        $or: [
          { facultyId: id.toUpperCase() },
          { userId: id },
          { employeeId: id },
        ],
      });
    }

    if (!faculty) {
      return res.status(404).json({
        success: false,
        message: 'Faculty record not found.',
      });
    }

    faculty.status = targetStatus;
    faculty.updatedBy = req.user ? req.user.userId : 'ADMIN';
    await faculty.save();

    // Synchronize User status immediately
    await User.findOneAndUpdate(
      { userId: faculty.userId },
      { status: targetStatus }
    );

    return res.status(200).json({
      success: true,
      message: `Faculty status updated to ${targetStatus}.`,
      faculty: faculty.toSafeObject(),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/faculty/:id/reset-password
 * Reset faculty account password with a secure new temporary password
 * Accessible by OWNER
 */
const resetFacultyPassword = async (req, res, next) => {
  try {
    const id = req.params.id;
    const newPassword = req.body.password || generateTemporaryPassword();

    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters long (at least 6 characters).',
      });
    }

    let faculty = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      faculty = await Faculty.findById(id);
    }
    if (!faculty) {
      faculty = await Faculty.findOne({
        $or: [
          { facultyId: id.toUpperCase() },
          { userId: id },
          { employeeId: id },
        ],
      });
    }

    if (!faculty) {
      return res.status(404).json({
        success: false,
        message: 'Faculty record not found.',
      });
    }

    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(newPassword, salt);

    const updatedUser = await User.findOneAndUpdate(
      { userId: faculty.userId },
      {
        passwordHash: passwordHash,
        passwordChangedAt: new Date(),
        mustChangePassword: true,
      },
      { new: true }
    );

    if (!updatedUser) {
      return res.status(404).json({
        success: false,
        message: 'Linked authentication user account not found.',
      });
    }

    // Invalidate faculty sessions
    const { invalidateUserSessions } = require('../middleware/auth');
    if (invalidateUserSessions) {
      invalidateUserSessions(faculty.userId);
    }

    return res.status(200).json({
      success: true,
      message: 'Faculty password has been reset successfully.',
      facultyId: faculty.facultyId,
      email: faculty.email,
      temporaryPassword: newPassword,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createFaculty,
  getFaculty,
  getFacultyStats,
  getFacultySelfProfile,
  getFacultyById,
  updateFaculty,
  updateFacultyStatus,
  resetFacultyPassword,
};
