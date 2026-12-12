const Faculty = require('../models/Faculty');
const User = require('../models/User');
const TeachingAssignment = require('../models/TeachingAssignment');
const AcademicYear = require('../models/AcademicYear');
const {
  validateFacultyProfileUpdate,
} = require('../validators/facultyProfileValidator');

/**
 * GET /api/faculty/me
 * Retrieves full profile for authenticated TEACHER, including academic context
 */
const getFacultySelfProfile = async (req, res, next) => {
  try {
    const currentUserId = req.user.userId;
    const currentUserEmail = req.user.email;

    const faculty = await Faculty.findOne({
      $or: [
        { userId: currentUserId },
        { facultyId: currentUserId },
        { email: currentUserEmail.toLowerCase() },
      ],
    })
      .populate('programId', 'programId name shortName')
      .populate('departmentId', 'departmentId name shortName')
      .populate('branchId', 'branchId name shortName code')
      .populate('semesterId', 'semesterId semesterNumber semesterName')
      .lean();

    if (!faculty) {
      return res.status(404).json({
        success: false,
        message: 'Faculty profile not found for authenticated user.',
      });
    }

    // Active assignment count
    const [assignedSubjectCount, assignedClassCount] = await Promise.all([
      TeachingAssignment.distinct('subjectId', { facultyId: faculty._id, status: 'ACTIVE' }),
      TeachingAssignment.countDocuments({ facultyId: faculty._id, status: 'ACTIVE' }),
    ]);

    // Current Academic Year
    let currentAcademicYear = await AcademicYear.findOne({ isCurrent: true }).lean();
    if (!currentAcademicYear) {
      currentAcademicYear = await AcademicYear.findOne({ status: 'ACTIVE' }).sort({ createdAt: -1 }).lean();
    }

    return res.status(200).json({
      success: true,
      faculty,
      teachingSummary: {
        totalSubjects: assignedSubjectCount.length,
        totalClasses: assignedClassCount,
        academicYear: currentAcademicYear ? currentAcademicYear.name : (faculty.academicYear || '2026-2027'),
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/faculty/me
 * Allows authenticated TEACHER to update permitted contact/personal details.
 * Strictly guards designation, department, branch, facultyId, and academic assignments.
 */
const updateFacultySelfProfile = async (req, res, next) => {
  try {
    const currentUserId = req.user.userId;
    const currentUserEmail = req.user.email;

    // Validate and sanitize
    const { isValid, errors, sanitized } = validateFacultyProfileUpdate(req.body);

    if (!isValid) {
      return res.status(400).json({
        success: false,
        message: errors[0] || 'Invalid input data.',
        errors,
      });
    }

    const faculty = await Faculty.findOne({
      $or: [
        { userId: currentUserId },
        { facultyId: currentUserId },
        { email: currentUserEmail.toLowerCase() },
      ],
    });

    if (!faculty) {
      return res.status(404).json({
        success: false,
        message: 'Faculty profile not found.',
      });
    }

    if (faculty.status !== 'ACTIVE') {
      return res.status(403).json({
        success: false,
        message: `Faculty account status is ${faculty.status}. You cannot update your profile.`,
      });
    }

    // Apply only sanitized allowed fields
    Object.keys(sanitized).forEach((key) => {
      faculty[key] = sanitized[key];
    });

    // If profilePhoto is updated, sync to linked User record
    if (sanitized.profilePhoto !== undefined) {
      await User.updateOne(
        { userId: faculty.userId },
        { profilePhoto: sanitized.profilePhoto }
      );
    }

    faculty.updatedBy = faculty.facultyId;
    await faculty.save();

    const updated = await Faculty.findById(faculty._id)
      .populate('programId', 'programId name shortName')
      .populate('departmentId', 'departmentId name shortName')
      .populate('branchId', 'branchId name shortName code')
      .lean();

    return res.status(200).json({
      success: true,
      message: 'Contact details updated successfully.',
      faculty: updated,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/faculty/me/subjects
 * Retrieves subjects assigned to the authenticated faculty member from TeachingAssignment
 */
const getFacultySelfSubjects = async (req, res, next) => {
  try {
    const currentUserId = req.user.userId;
    const currentUserEmail = req.user.email;

    const faculty = await Faculty.findOne({
      $or: [
        { userId: currentUserId },
        { facultyId: currentUserId },
        { email: currentUserEmail.toLowerCase() },
      ],
    });

    if (!faculty) {
      return res.status(404).json({
        success: false,
        message: 'Faculty profile not found.',
      });
    }

    const assignments = await TeachingAssignment.find({
      facultyId: faculty._id,
      status: 'ACTIVE',
    })
      .populate('programId', 'name shortName')
      .populate('branchId', 'name shortName code')
      .populate('academicYearId', 'name')
      .populate('semesterId', 'semesterNumber semesterName')
      .populate('subjectId')
      .lean();

    // Group or format assigned subjects
    const subjectsMap = new Map();

    for (const a of assignments) {
      if (!a.subjectId) continue;
      const sub = a.subjectId;
      const subKey = sub._id.toString();

      if (!subjectsMap.has(subKey)) {
        subjectsMap.set(subKey, {
          _id: sub._id,
          subjectId: sub.subjectId,
          subjectCode: sub.subjectCode,
          subjectName: sub.subjectName,
          shortName: sub.shortName || '',
          subjectType: sub.subjectType,
          credits: sub.credits,
          lectureHours: sub.lectureHours,
          practicalHours: sub.practicalHours,
          tutorialHours: sub.tutorialHours,
          totalHours: sub.totalHours,
          description: sub.description || '',
          program: a.programId ? (a.programId.shortName || a.programId.name) : 'B.Tech',
          branch: a.branchId ? (a.branchId.shortName || a.branchId.name) : '',
          semester: a.semesterId ? a.semesterId.semesterNumber : 1,
          academicYear: a.academicYearId ? a.academicYearId.name : a.academicYear,
          sections: [a.section],
          components: [a.component],
          assignments: [
            {
              assignmentId: a.assignmentId,
              section: a.section,
              batch: a.batch || 'All',
              component: a.component,
              academicYear: a.academicYear,
            },
          ],
        });
      } else {
        const existing = subjectsMap.get(subKey);
        if (!existing.sections.includes(a.section)) {
          existing.sections.push(a.section);
        }
        if (!existing.components.includes(a.component)) {
          existing.components.push(a.component);
        }
        existing.assignments.push({
          assignmentId: a.assignmentId,
          section: a.section,
          batch: a.batch || 'All',
          component: a.component,
          academicYear: a.academicYear,
        });
      }
    }

    const assignedSubjects = Array.from(subjectsMap.values());

    return res.status(200).json({
      success: true,
      count: assignedSubjects.length,
      subjects: assignedSubjects,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/faculty/me/classes
 * Retrieves classes / sections assigned to the authenticated faculty
 */
const getFacultySelfClasses = async (req, res, next) => {
  try {
    const currentUserId = req.user.userId;
    const currentUserEmail = req.user.email;

    const faculty = await Faculty.findOne({
      $or: [
        { userId: currentUserId },
        { facultyId: currentUserId },
        { email: currentUserEmail.toLowerCase() },
      ],
    });

    if (!faculty) {
      return res.status(404).json({
        success: false,
        message: 'Faculty profile not found.',
      });
    }

    const assignments = await TeachingAssignment.find({
      facultyId: faculty._id,
      status: 'ACTIVE',
    })
      .populate('programId', 'name shortName')
      .populate('branchId', 'name shortName code')
      .populate('academicYearId', 'name')
      .populate('semesterId', 'semesterNumber semesterName')
      .populate('subjectId', 'subjectCode subjectName subjectType credits')
      .sort({ 'semesterId.semesterNumber': 1, section: 1 })
      .lean();

    const classes = assignments.map((a) => ({
      assignmentId: a.assignmentId,
      program: a.programId ? (a.programId.shortName || a.programId.name) : 'B.Tech',
      branch: a.branchId ? (a.branchId.shortName || a.branchId.code) : '',
      branchFullName: a.branchId ? a.branchId.name : '',
      semester: a.semesterId ? a.semesterId.semesterNumber : 1,
      semesterName: a.semesterId ? a.semesterId.semesterName : 'Semester',
      section: a.section,
      batch: a.batch || 'All',
      component: a.component,
      subjectCode: a.subjectId ? a.subjectId.subjectCode : '',
      subjectName: a.subjectId ? a.subjectId.subjectName : '',
      credits: a.subjectId ? a.subjectId.credits : 0,
      subjectType: a.subjectId ? a.subjectId.subjectType : 'THEORY',
      academicYear: a.academicYearId ? a.academicYearId.name : a.academicYear,
      assignedDate: a.assignedDate,
      notes: a.notes,
    }));

    return res.status(200).json({
      success: true,
      count: classes.length,
      classes,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/faculty/me/stats
 * Dashboard metrics for authenticated faculty
 */
const getFacultySelfStats = async (req, res, next) => {
  try {
    const currentUserId = req.user.userId;
    const currentUserEmail = req.user.email;

    const faculty = await Faculty.findOne({
      $or: [
        { userId: currentUserId },
        { facultyId: currentUserId },
        { email: currentUserEmail.toLowerCase() },
      ],
    });

    if (!faculty) {
      return res.status(404).json({
        success: false,
        message: 'Faculty profile not found.',
      });
    }

    const assignments = await TeachingAssignment.find({
      facultyId: faculty._id,
      status: 'ACTIVE',
    }).populate('subjectId', 'credits');

    const subjectIds = new Set();
    let totalCredits = 0;

    for (const a of assignments) {
      if (a.subjectId) {
        subjectIds.add(a.subjectId._id.toString());
        totalCredits += a.subjectId.credits || 0;
      }
    }

    return res.status(200).json({
      success: true,
      stats: {
        totalAssignedSubjects: subjectIds.size,
        totalAssignedClasses: assignments.length,
        totalCredits,
        department: faculty.department,
        branch: faculty.branch,
        designation: faculty.designation,
        status: faculty.status,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getFacultySelfProfile,
  updateFacultySelfProfile,
  getFacultySelfSubjects,
  getFacultySelfClasses,
  getFacultySelfStats,
};
