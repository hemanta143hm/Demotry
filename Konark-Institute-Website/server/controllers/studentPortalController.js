/**
 * Konark Institute of Science and Technology (KIST)
 * Student Portal Controller - Phase 6
 * Manages Student Self-Profile, Academic Hierarchy View, and Enrolled Subjects
 */

const Student = require('../models/Student');
const User = require('../models/User');
const Program = require('../models/Program');
const Department = require('../models/Department');
const Branch = require('../models/Branch');
const AcademicYear = require('../models/AcademicYear');
const Semester = require('../models/Semester');
const Curriculum = require('../models/Curriculum');
const Subject = require('../models/Subject');
const {
  validateStudentProfileUpdate,
  calculateProfileCompletion,
} = require('../validators/studentProfileValidator');

/**
 * GET /api/students/me
 * Retrieves full profile of the authenticated student from JWT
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

    // Check student status
    if (student.status && student.status !== 'ACTIVE' && student.studentStatus !== 'ACTIVE') {
      return res.status(403).json({
        success: false,
        message: `Student account is ${student.status || student.studentStatus}. Access denied.`,
      });
    }

    // Resolve current academic context
    let academicYearInfo = student.academicYearId;
    if (!academicYearInfo) {
      academicYearInfo = await AcademicYear.findOne({ isCurrent: true }).lean();
    }

    // Resolve curriculum if available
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

    const profileCompletion = calculateProfileCompletion(student);

    return res.status(200).json({
      success: true,
      student,
      academicContext: {
        program: student.programId ? student.programId.name : student.program,
        programShortName: student.programId ? student.programId.shortName : 'B.Tech',
        branch: student.branchId ? student.branchId.name : student.branch,
        branchCode: student.branchId ? (student.branchId.code || student.branchId.shortName) : '',
        department: student.departmentId ? student.departmentId.name : student.department,
        currentYear: student.currentYear || Math.ceil((student.currentSemester || 1) / 2),
        currentSemester: student.currentSemester || 1,
        academicYear: academicYearInfo ? academicYearInfo.name : '2026-27',
        batch: student.batch,
        section: student.section || 'A',
        university: student.university || 'Biju Patnaik University of Technology (BPUT)',
        universityRegistrationNumber: student.universityRegistrationNumber || '',
        rollNumber: student.rollNumber || '',
        admissionNumber: student.admissionNumber || '',
        admissionDate: student.admissionDate,
        curriculum: curriculum || null,
      },
      profileCompletion,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/students/me
 * Allows authenticated student to update permitted contact/personal information
 * Strictly guards official academic and identity fields
 */
const updateStudentSelfProfile = async (req, res, next) => {
  try {
    const currentUserId = req.user.userId;
    const currentUserEmail = req.user.email;

    // Validate and sanitize incoming payload
    const { isValid, errors, sanitized } = validateStudentProfileUpdate(req.body);

    if (!isValid) {
      return res.status(400).json({
        success: false,
        message: errors[0] || 'Invalid input data.',
        errors,
      });
    }

    // Find student document
    const student = await Student.findOne({
      $or: [{ userId: currentUserId }, { email: currentUserEmail.toLowerCase() }],
    });

    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student record not found.',
      });
    }

    if (student.status && student.status !== 'ACTIVE' && student.studentStatus !== 'ACTIVE') {
      return res.status(403).json({
        success: false,
        message: 'Inactive or suspended accounts cannot modify profile information.',
      });
    }

    // Apply only sanitized, permitted fields
    Object.keys(sanitized).forEach((key) => {
      student[key] = sanitized[key];
    });

    // Keep documents photo in sync if provided
    if (sanitized.profilePhoto !== undefined) {
      student.photo = sanitized.profilePhoto;
      if (!student.documents) student.documents = {};
      student.documents.photo = sanitized.profilePhoto;

      // Sync to User record
      await User.updateOne(
        { userId: student.userId },
        { profilePhoto: sanitized.profilePhoto }
      );
    }

    student.updatedBy = student.studentId;
    await student.save();

    // Re-fetch populated student for response
    const updatedStudent = await Student.findById(student._id)
      .populate('programId', 'programId name shortName')
      .populate('departmentId', 'departmentId name shortName')
      .populate('branchId', 'branchId name shortName code')
      .populate('academicYearId', 'academicYearId name isCurrent')
      .populate('semesterId', 'semesterId semesterNumber semesterName yearNumber')
      .lean();

    const profileCompletion = calculateProfileCompletion(updatedStudent);

    return res.status(200).json({
      success: true,
      message: 'Profile contact information updated successfully.',
      student: updatedStudent,
      profileCompletion,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/students/me/subjects
 * Retrieves enrolled curriculum subjects for the authenticated student's current academic structure
 */
const getStudentSelfSubjects = async (req, res, next) => {
  try {
    const currentUserId = req.user.userId;
    const currentUserEmail = req.user.email;

    const student = await Student.findOne({
      $or: [{ userId: currentUserId }, { email: currentUserEmail.toLowerCase() }],
    }).lean();

    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student record not found.',
      });
    }

    // Resolve Branch ID
    let branchId = student.branchId;
    if (!branchId && student.branch) {
      const foundBranch = await Branch.findOne({
        $or: [{ name: student.branch }, { code: student.branch }, { shortName: student.branch }],
      }).lean();
      if (foundBranch) branchId = foundBranch._id;
    }

    // Resolve Semester ID
    let semesterId = student.semesterId;
    if (!semesterId && student.currentSemester) {
      const foundSem = await Semester.findOne({
        semesterNumber: student.currentSemester,
      }).lean();
      if (foundSem) semesterId = foundSem._id;
    }

    // Resolve Academic Year
    let academicYearInfo = null;
    if (student.academicYearId) {
      academicYearInfo = await AcademicYear.findById(student.academicYearId).lean();
    }
    if (!academicYearInfo) {
      academicYearInfo = await AcademicYear.findOne({ isCurrent: true }).lean();
    }

    let curriculum = null;
    let subjects = [];

    // Query active Curriculum scheme
    if (branchId) {
      const currQuery = {
        branchId: branchId,
        status: 'ACTIVE',
      };
      if (semesterId) currQuery.semesterId = semesterId;
      if (academicYearInfo) currQuery.academicYearId = academicYearInfo._id;
      if (student.programId) currQuery.programId = student.programId;

      curriculum = await Curriculum.findOne(currQuery)
        .populate('subjects')
        .sort({ version: -1 })
        .lean();

      // If not found with exact academic year, fallback to latest active curriculum for branch + semester
      if (!curriculum && semesterId) {
        curriculum = await Curriculum.findOne({
          branchId,
          semesterId,
          status: 'ACTIVE',
        })
          .populate('subjects')
          .sort({ version: -1 })
          .lean();
      }
    }

    if (curriculum && curriculum.subjects && curriculum.subjects.length > 0) {
      subjects = curriculum.subjects;
    } else if (branchId) {
      // Fallback: direct subjects in repository for this branch
      const subQuery = { branchId, status: 'ACTIVE' };
      if (semesterId) subQuery.semesterId = semesterId;
      subjects = await Subject.find(subQuery).lean();
    }

    return res.status(200).json({
      success: true,
      academicContext: {
        program: student.program || 'B.Tech',
        branch: student.branch,
        currentSemester: student.currentSemester || 1,
        currentYear: student.currentYear || Math.ceil((student.currentSemester || 1) / 2),
        academicYear: academicYearInfo ? academicYearInfo.name : '2026-27',
        curriculumVersion: curriculum ? curriculum.version : null,
        curriculumId: curriculum ? curriculum.curriculumId : null,
      },
      subjects: subjects || [],
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getStudentSelfProfile,
  updateStudentSelfProfile,
  getStudentSelfSubjects,
};
