const bcrypt = require('bcryptjs');
const Student = require('../models/Student');
const User = require('../models/User');
const Curriculum = require('../models/Curriculum');
const AcademicYear = require('../models/AcademicYear');
const Semester = require('../models/Semester');
const ACADEMIC_CONFIG = require('../config/academicConfig');
const { validateStudentInput } = require('../validators/studentValidator');
const { generateStudentId, generateTemporaryPassword } = require('../utils/studentIdGenerator');

/**
 * POST /api/students
 * Atomically creates User authentication account and Student academic profile
 */
const createStudent = async (req, res, next) => {
  let createdUser = null;

  try {
    const data = req.body;

    // 1. Input Validation
    const validation = validateStudentInput(data);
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
        message: 'An account with this email already exists.',
      });
    }

    const existingStudentWithEmail = await Student.findOne({ email });
    if (existingStudentWithEmail) {
      return res.status(400).json({
        success: false,
        message: 'A student with this email already exists.',
      });
    }

    // Duplicate Check: Roll Number (if provided)
    if (data.rollNumber && data.rollNumber.trim()) {
      const roll = data.rollNumber.trim();
      const existingRoll = await Student.findOne({ rollNumber: roll });
      if (existingRoll) {
        return res.status(400).json({
          success: false,
          message: `A student with roll number '${roll}' already exists.`,
        });
      }
    }

    // Duplicate Check: University Registration Number (if provided)
    if (data.universityRegistrationNumber && data.universityRegistrationNumber.trim()) {
      const regNo = data.universityRegistrationNumber.trim();
      const existingReg = await Student.findOne({ universityRegistrationNumber: regNo });
      if (existingReg) {
        return res.status(400).json({
          success: false,
          message: `A student with university registration number '${regNo}' already exists.`,
        });
      }
    }

    // Duplicate Check: Admission Number (if provided)
    if (data.admissionNumber && data.admissionNumber.trim()) {
      const admNo = data.admissionNumber.trim();
      const existingAdm = await Student.findOne({ admissionNumber: admNo });
      if (existingAdm) {
        return res.status(400).json({
          success: false,
          message: `A student with admission number '${admNo}' already exists.`,
        });
      }
    }

    // 3. Generate unique Student ID
    let studentId = (data.studentId || '').trim().toUpperCase();
    if (!studentId) {
      studentId = await generateStudentId();
    } else {
      // Validate custom Student ID uniqueness
      const existingId = await Student.findOne({ studentId });
      if (existingId) {
        return res.status(400).json({
          success: false,
          message: `Student ID '${studentId}' already exists. Please choose another or let the system auto-generate it.`,
        });
      }
    }

    // 4. Generate & Hash Password
    const plainPassword = data.password || generateTemporaryPassword();
    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(plainPassword, salt);

    // 5. Create User Record
    createdUser = new User({
      userId: studentId,
      name: data.name.trim(),
      email: email,
      role: 'STUDENT',
      status: data.status || 'ACTIVE',
      passwordHash: passwordHash,
      profilePhoto: data.profilePhoto || '',
    });

    await createdUser.save();

    // 6. Calculate Academic Year from Semester
    const currentSemester = parseInt(data.currentSemester, 10) || 1;
    const currentYear =
      data.currentYear !== undefined
        ? parseInt(data.currentYear, 10)
        : ACADEMIC_CONFIG.getYearFromSemester(currentSemester);

    // 7. Create Student Record linked to User
    const student = new Student({
      userId: createdUser.userId,
      studentId: studentId,
      admissionNumber: (data.admissionNumber || '').trim(),
      universityRegistrationNumber: (data.universityRegistrationNumber || '').trim(),
      rollNumber: (data.rollNumber || '').trim(),
      name: data.name.trim(),
      email: email,
      phone: data.phone.trim(),
      alternatePhone: (data.alternatePhone || '').trim(),
      profilePhoto: data.profilePhoto || '',
      dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null,
      gender: data.gender || 'MALE',
      bloodGroup: (data.bloodGroup || '').trim(),
      nationality: (data.nationality || 'Indian').trim(),
      category: data.category || 'GEN',
      address: (data.address || '').trim(),
      city: (data.city || '').trim(),
      district: (data.district || '').trim(),
      state: (data.state || 'Odisha').trim(),
      pincode: (data.pincode || '').toString().trim(),

      // Guardian
      fatherName: (data.fatherName || '').trim(),
      motherName: (data.motherName || '').trim(),
      guardianName: (data.guardianName || '').trim(),
      guardianPhone: (data.guardianPhone || '').trim(),
      guardianEmail: (data.guardianEmail || '').trim(),
      guardianOccupation: (data.guardianOccupation || '').trim(),

      // Academic
      program: (data.program || 'B.Tech').trim(),
      branch: data.branch.trim(),
      department: (data.department || '').trim(),
      programId: data.programId || null,
      departmentId: data.departmentId || null,
      branchId: data.branchId || null,
      academicYearId: data.academicYearId || null,
      semesterId: data.semesterId || null,
      university: (data.university || 'Biju Patnaik University of Technology (BPUT)').trim(),
      admissionYear: parseInt(data.admissionYear, 10) || new Date().getFullYear(),
      batch: data.batch.trim(),
      admissionDate: data.admissionDate ? new Date(data.admissionDate) : new Date(),
      currentYear: currentYear,
      currentSemester: currentSemester,
      section: (data.section || 'A').trim().toUpperCase(),
      studentStatus: data.status || 'ACTIVE',

      // Documents
      photo: data.photo || data.profilePhoto || '',
      identityDocument: data.identityDocument || '',
      admissionDocument: data.admissionDocument || '',
      otherDocument: data.otherDocument || '',

      // Status & Audit
      status: data.status || 'ACTIVE',
      createdBy: req.user ? req.user.userId : 'ADMIN',
      updatedBy: req.user ? req.user.userId : 'ADMIN',
    });

    await student.save();

    return res.status(201).json({
      success: true,
      message: 'Student admitted and account created successfully.',
      student: student.toSafeObject(),
      account: {
        userId: createdUser.userId,
        studentId: student.studentId,
        email: createdUser.email,
        temporaryPassword: plainPassword,
        role: createdUser.role,
        status: createdUser.status,
      },
    });
  } catch (error) {
    // Atomic Rollback: remove orphan user if Student creation failed
    if (createdUser && createdUser._id) {
      try {
        await User.findByIdAndDelete(createdUser._id);
        console.warn(`[Atomic Rollback] Deleted orphan User ${createdUser.userId} after Student save failure.`);
      } catch (rollbackErr) {
        console.error('[Rollback Error] Failed to delete orphan User:', rollbackErr.message);
      }
    }
    next(error);
  }
};

/**
 * GET /api/students
 * List students with search, filters, and pagination
 */
const getStudents = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const skip = (page - 1) * limit;

    const query = {};

    // 1. Text Search across multiple fields
    if (req.query.search && req.query.search.trim()) {
      const searchTerm = req.query.search.trim();
      const regex = new RegExp(searchTerm, 'i');
      query.$or = [
        { name: regex },
        { studentId: regex },
        { email: regex },
        { rollNumber: regex },
        { universityRegistrationNumber: regex },
        { admissionNumber: regex },
        { phone: regex },
      ];
    }

    // 2. Exact Filters
    if (req.query.program && req.query.program.trim()) {
      query.program = new RegExp(`^${req.query.program.trim()}$`, 'i');
    }

    if (req.query.branch && req.query.branch.trim()) {
      query.branch = new RegExp(req.query.branch.trim(), 'i');
    }

    if (req.query.batch && req.query.batch.trim()) {
      query.batch = req.query.batch.trim();
    }

    if (req.query.semester) {
      query.currentSemester = parseInt(req.query.semester, 10);
    }

    if (req.query.year) {
      query.currentYear = parseInt(req.query.year, 10);
    }

    if (req.query.section && req.query.section.trim()) {
      query.section = req.query.section.trim().toUpperCase();
    }

    if (req.query.status && req.query.status.trim()) {
      query.status = req.query.status.trim().toUpperCase();
    }

    // 3. Execute query with count
    const [total, students] = await Promise.all([
      Student.countDocuments(query),
      Student.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    const totalPages = Math.ceil(total / limit) || 1;

    return res.status(200).json({
      success: true,
      count: students.length,
      total,
      totalPages,
      currentPage: page,
      students,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/students/stats
 * Basic student population statistics for Owner dashboard
 */
const getStudentStats = async (req, res, next) => {
  try {
    const [total, active, inactive, suspended, graduated] = await Promise.all([
      Student.countDocuments(),
      Student.countDocuments({ status: 'ACTIVE' }),
      Student.countDocuments({ status: 'INACTIVE' }),
      Student.countDocuments({ status: 'SUSPENDED' }),
      Student.countDocuments({ status: 'GRADUATED' }),
    ]);

    return res.status(200).json({
      success: true,
      stats: {
        total,
        active,
        inactive,
        suspended,
        graduated,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/students/me
 * Student self-profile API for logged-in student
 */
const getStudentSelfProfile = async (req, res, next) => {
  try {
    const currentUserId = req.user.userId;
    const currentUserEmail = req.user.email;

    const student = await Student.findOne({
      $or: [{ userId: currentUserId }, { email: currentUserEmail.toLowerCase() }],
    })
      .populate('programId', 'programId name shortName durationYears totalSemesters')
      .populate('departmentId', 'departmentId name shortName')
      .populate('branchId', 'branchId name shortName code')
      .populate('academicYearId', 'academicYearId name isCurrent')
      .populate('semesterId', 'semesterId semesterNumber semesterName yearNumber')
      .lean();

    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student profile not found. Please contact the KIST administration.',
      });
    }

    // Resolve current academic context
    let academicYearInfo = student.academicYearId;
    if (!academicYearInfo) {
      academicYearInfo = await AcademicYear.findOne({ isCurrent: true }).lean();
    }

    // Attempt to resolve active Curriculum for student's branch and semester
    let curriculum = null;
    if (student.branchId && (student.semesterId || student.currentSemester)) {
      const currQuery = {
        branchId: student.branchId._id || student.branchId,
        status: 'ACTIVE',
      };
      if (student.semesterId) {
        currQuery.semesterId = student.semesterId._id || student.semesterId;
      }
      if (academicYearInfo) {
        currQuery.academicYearId = academicYearInfo._id;
      }

      curriculum = await Curriculum.findOne(currQuery)
        .populate('subjects')
        .sort({ version: -1 })
        .lean();
    }

    return res.status(200).json({
      success: true,
      student,
      academicContext: {
        program: student.programId ? student.programId.name : student.program,
        branch: student.branchId ? student.branchId.name : student.branch,
        currentYear: student.currentYear,
        currentSemester: student.currentSemester,
        academicYear: academicYearInfo ? academicYearInfo.name : '2026-27',
        curriculum: curriculum || null,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/students/:id
 * Retrieve a specific student by MongoDB ID, Student ID, or User ID
 */
const getStudentById = async (req, res, next) => {
  try {
    const id = req.params.id;

    let student = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      student = await Student.findById(id)
        .populate('programId', 'programId name shortName durationYears totalSemesters')
        .populate('departmentId', 'departmentId name shortName')
        .populate('branchId', 'branchId name shortName code')
        .populate('academicYearId', 'academicYearId name isCurrent')
        .populate('semesterId', 'semesterId semesterNumber semesterName yearNumber')
        .lean();
    }

    if (!student) {
      student = await Student.findOne({
        $or: [{ studentId: id.toUpperCase() }, { userId: id }],
      })
        .populate('programId', 'programId name shortName durationYears totalSemesters')
        .populate('departmentId', 'departmentId name shortName')
        .populate('branchId', 'branchId name shortName code')
        .populate('academicYearId', 'academicYearId name isCurrent')
        .populate('semesterId', 'semesterId semesterNumber semesterName yearNumber')
        .lean();
    }

    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student record not found.',
      });
    }

    return res.status(200).json({
      success: true,
      student,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/students/:id
 * Update student information and synchronize with linked User account
 */
const updateStudent = async (req, res, next) => {
  try {
    const id = req.params.id;
    const updates = req.body;

    // Validate update fields
    const validation = validateStudentInput(updates, true);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.message,
        errors: validation.errors,
      });
    }

    let student = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      student = await Student.findById(id);
    }
    if (!student) {
      student = await Student.findOne({
        $or: [{ studentId: id.toUpperCase() }, { userId: id }],
      });
    }

    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student record not found.',
      });
    }

    // Check duplicate email if email is being modified
    if (updates.email && updates.email.toLowerCase().trim() !== student.email.toLowerCase()) {
      const newEmail = updates.email.toLowerCase().trim();
      const existingUser = await User.findOne({ email: newEmail, userId: { $ne: student.userId } });
      if (existingUser) {
        return res.status(400).json({
          success: false,
          message: 'An account with this email address already exists.',
        });
      }
      student.email = newEmail;
    }

    // Check duplicate rollNumber
    if (updates.rollNumber && updates.rollNumber.trim() !== student.rollNumber) {
      const roll = updates.rollNumber.trim();
      const existingRoll = await Student.findOne({ rollNumber: roll, _id: { $ne: student._id } });
      if (existingRoll) {
        return res.status(400).json({
          success: false,
          message: `A student with roll number '${roll}' already exists.`,
        });
      }
      student.rollNumber = roll;
    }

    // Check duplicate registration number
    if (
      updates.universityRegistrationNumber &&
      updates.universityRegistrationNumber.trim() !== student.universityRegistrationNumber
    ) {
      const reg = updates.universityRegistrationNumber.trim();
      const existingReg = await Student.findOne({
        universityRegistrationNumber: reg,
        _id: { $ne: student._id },
      });
      if (existingReg) {
        return res.status(400).json({
          success: false,
          message: `A student with registration number '${reg}' already exists.`,
        });
      }
      student.universityRegistrationNumber = reg;
    }

    // Apply personal updates
    if (updates.name !== undefined) student.name = updates.name.trim();
    if (updates.phone !== undefined) student.phone = updates.phone.trim();
    if (updates.alternatePhone !== undefined) student.alternatePhone = updates.alternatePhone.trim();
    if (updates.profilePhoto !== undefined) student.profilePhoto = updates.profilePhoto;
    if (updates.dateOfBirth !== undefined)
      student.dateOfBirth = updates.dateOfBirth ? new Date(updates.dateOfBirth) : null;
    if (updates.gender !== undefined) student.gender = updates.gender;
    if (updates.bloodGroup !== undefined) student.bloodGroup = updates.bloodGroup.trim();
    if (updates.nationality !== undefined) student.nationality = updates.nationality.trim();
    if (updates.category !== undefined) student.category = updates.category;
    if (updates.address !== undefined) student.address = updates.address.trim();
    if (updates.city !== undefined) student.city = updates.city.trim();
    if (updates.district !== undefined) student.district = updates.district.trim();
    if (updates.state !== undefined) student.state = updates.state.trim();
    if (updates.pincode !== undefined) student.pincode = updates.pincode.toString().trim();

    // Guardian
    if (updates.fatherName !== undefined) student.fatherName = updates.fatherName.trim();
    if (updates.motherName !== undefined) student.motherName = updates.motherName.trim();
    if (updates.guardianName !== undefined) student.guardianName = updates.guardianName.trim();
    if (updates.guardianPhone !== undefined) student.guardianPhone = updates.guardianPhone.trim();
    if (updates.guardianEmail !== undefined) student.guardianEmail = updates.guardianEmail.trim();
    if (updates.guardianOccupation !== undefined) student.guardianOccupation = updates.guardianOccupation.trim();

    // Academic
    if (updates.program !== undefined) student.program = updates.program.trim();
    if (updates.branch !== undefined) student.branch = updates.branch.trim();
    if (updates.department !== undefined) student.department = updates.department.trim();
    if (updates.programId !== undefined) student.programId = updates.programId;
    if (updates.departmentId !== undefined) student.departmentId = updates.departmentId;
    if (updates.branchId !== undefined) student.branchId = updates.branchId;
    if (updates.academicYearId !== undefined) student.academicYearId = updates.academicYearId;
    if (updates.semesterId !== undefined) student.semesterId = updates.semesterId;
    if (updates.university !== undefined) student.university = updates.university.trim();
    if (updates.admissionYear !== undefined) student.admissionYear = parseInt(updates.admissionYear, 10);
    if (updates.batch !== undefined) student.batch = updates.batch.trim();
    if (updates.admissionNumber !== undefined) student.admissionNumber = updates.admissionNumber.trim();
    if (updates.section !== undefined) student.section = updates.section.trim().toUpperCase();

    // Semester and Year
    if (updates.currentSemester !== undefined) {
      const newSem = parseInt(updates.currentSemester, 10);
      student.currentSemester = newSem;
      student.currentYear =
        updates.currentYear !== undefined
          ? parseInt(updates.currentYear, 10)
          : ACADEMIC_CONFIG.getYearFromSemester(newSem);
    } else if (updates.currentYear !== undefined) {
      student.currentYear = parseInt(updates.currentYear, 10);
    }

    // Documents
    if (updates.photo !== undefined) student.photo = updates.photo;
    if (updates.identityDocument !== undefined) student.identityDocument = updates.identityDocument;
    if (updates.admissionDocument !== undefined) student.admissionDocument = updates.admissionDocument;
    if (updates.otherDocument !== undefined) student.otherDocument = updates.otherDocument;

    // Status sync
    if (updates.status !== undefined) {
      student.status = updates.status;
      student.studentStatus = updates.status;
    }

    student.updatedBy = req.user ? req.user.userId : 'ADMIN';
    await student.save();

    // Synchronize with linked User account
    await User.findOneAndUpdate(
      { userId: student.userId },
      {
        name: student.name,
        email: student.email,
        status: student.status,
        profilePhoto: student.profilePhoto || student.photo,
      }
    );

    return res.status(200).json({
      success: true,
      message: 'Student information updated successfully.',
      student: student.toSafeObject(),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/students/:id/status
 * Activate, deactivate, or suspend a student and immediately reflect in User auth
 */
const updateStudentStatus = async (req, res, next) => {
  try {
    const id = req.params.id;
    const { status } = req.body;

    const allowedStatuses = ['ACTIVE', 'INACTIVE', 'SUSPENDED', 'GRADUATED', 'TRANSFERRED'];
    const targetStatus = (status || '').toUpperCase().trim();

    if (!allowedStatuses.includes(targetStatus)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Must be one of: ${allowedStatuses.join(', ')}`,
      });
    }

    let student = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      student = await Student.findById(id);
    }
    if (!student) {
      student = await Student.findOne({
        $or: [{ studentId: id.toUpperCase() }, { userId: id }],
      });
    }

    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student record not found.',
      });
    }

    student.status = targetStatus;
    student.studentStatus = targetStatus;
    student.updatedBy = req.user ? req.user.userId : 'ADMIN';
    await student.save();

    // Synchronize User status immediately
    await User.findOneAndUpdate(
      { userId: student.userId },
      { status: targetStatus }
    );

    return res.status(200).json({
      success: true,
      message: `Student status updated to ${targetStatus}.`,
      student: student.toSafeObject(),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/students/:id/reset-password
 * Reset student account password with a secure new temporary password
 */
const resetStudentPassword = async (req, res, next) => {
  try {
    const id = req.params.id;
    const newPassword = req.body.password || generateTemporaryPassword();

    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters long (at least 6 characters).',
      });
    }

    let student = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      student = await Student.findById(id);
    }
    if (!student) {
      student = await Student.findOne({
        $or: [{ studentId: id.toUpperCase() }, { userId: id }],
      });
    }

    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student record not found.',
      });
    }

    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(newPassword, salt);

    const updatedUser = await User.findOneAndUpdate(
      { userId: student.userId },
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

    // Invalidate student sessions
    const { invalidateUserSessions } = require('../middleware/auth');
    if (invalidateUserSessions) {
      invalidateUserSessions(student.userId);
    }

    return res.status(200).json({
      success: true,
      message: 'Student password has been reset successfully.',
      studentId: student.studentId,
      email: student.email,
      temporaryPassword: newPassword,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createStudent,
  getStudents,
  getStudentStats,
  getStudentSelfProfile,
  getStudentById,
  updateStudent,
  updateStudentStatus,
  resetStudentPassword,
};
