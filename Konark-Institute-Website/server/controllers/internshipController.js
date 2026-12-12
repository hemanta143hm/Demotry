/**
 * Konark Institute of Science and Technology (KIST)
 * Internship Controller - Phase 12 Step 4
 * Student Internship Management & Owner Verification System
 */

const mongoose = require('mongoose');
const Internship = require('../models/Internship');
const Student = require('../models/Student');
const Faculty = require('../models/Faculty');
const Semester = require('../models/Semester');
const Program = require('../models/Program');
const Branch = require('../models/Branch');
const AcademicYear = require('../models/AcademicYear');

const {
  validateInternshipInput,
  validateVerificationInput,
} = require('../validators/internshipValidator');

/**
 * Helper: Resolve logged-in student from req.user JWT
 */
async function resolveStudent(user) {
  if (!user) return null;
  return await Student.findOne({
    $or: [
      { userId: user.userId },
      { studentId: user.userId },
      { email: (user.email || '').toLowerCase() },
    ],
  });
}

/**
 * Helper: Resolve logged-in faculty from req.user JWT
 */
async function resolveFaculty(user) {
  if (!user) return null;
  return await Faculty.findOne({
    $or: [
      { userId: user.userId },
      { facultyId: user.userId },
      { email: (user.email || '').toLowerCase() },
    ],
  });
}

/**
 * Helper: Calculate approximate duration string between two dates
 */
function calculateDuration(start, end) {
  if (!start || !end) return '';
  const diffTime = Math.abs(end - start);
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  if (diffDays < 30) {
    return `${Math.ceil(diffDays / 7)} Weeks`;
  }
  const months = Math.round(diffDays / 30);
  return `${months} Month${months > 1 ? 's' : ''}`;
}

/**
 * POST /api/internships
 * Student creates their own internship record.
 * Academic context (program, branch, academicYear, studentId, userId) derived strictly from authenticated Student profile.
 */
async function createInternship(req, res, next) {
  try {
    if (req.user.role !== 'STUDENT') {
      return res.status(403).json({
        success: false,
        message: 'Only students can register internships.',
      });
    }

    const student = await resolveStudent(req.user);
    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student profile not found for authenticated user.',
      });
    }

    // Validate inputs
    const validation = validateInternshipInput(req.body, false);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.errors[0],
        errors: validation.errors,
      });
    }

    // Resolve semester
    let semesterId = req.body.semesterId || student.semesterId;
    if (!semesterId) {
      return res.status(400).json({
        success: false,
        message: 'Semester is required.',
      });
    }
    const semesterDoc = await Semester.findById(semesterId);
    if (!semesterDoc) {
      return res.status(400).json({
        success: false,
        message: 'Invalid semester specified. Semester does not exist.',
      });
    }

    // Resolve academic profile hierarchy
    let programId = student.programId;
    if (!programId) {
      const prog = await Program.findOne({ $or: [{ name: student.program }, { shortName: student.program }] });
      if (prog) programId = prog._id;
    }
    let branchId = student.branchId;
    if (!branchId) {
      const br = await Branch.findOne({ $or: [{ name: student.branch }, { shortName: student.branch }, { code: student.branch }] });
      if (br) branchId = br._id;
    }
    let academicYearId = student.academicYearId;
    if (!academicYearId) {
      const ay = await AcademicYear.findOne({ isCurrent: true }) || await AcademicYear.findOne({ status: 'ACTIVE' }).sort({ createdAt: -1 });
      if (ay) academicYearId = ay._id;
    }

    if (!programId || !branchId || !academicYearId) {
      return res.status(400).json({
        success: false,
        message: 'Academic profile is incomplete. Please contact the administrator.',
      });
    }

    // Validate mentor faculty if provided
    let mentorFacultyDoc = null;
    if (req.body.mentorFacultyId) {
      mentorFacultyDoc = await Faculty.findById(req.body.mentorFacultyId);
      if (!mentorFacultyDoc) {
        return res.status(400).json({
          success: false,
          message: 'Selected mentor faculty does not exist.',
        });
      }
      if (mentorFacultyDoc.status !== 'ACTIVE') {
        return res.status(400).json({
          success: false,
          message: 'Selected mentor faculty is currently inactive and cannot be assigned.',
        });
      }
    }

    const startDate = new Date(req.body.startDate);
    const endDate = new Date(req.body.endDate);
    const duration = req.body.duration || calculateDuration(startDate, endDate);

    const internship = new Internship({
      studentId: student._id,
      userId: req.user.userId || student.userId,
      programId,
      branchId,
      academicYearId,
      semesterId: semesterDoc._id,
      companyName: req.body.companyName.trim(),
      companyWebsite: req.body.companyWebsite ? req.body.companyWebsite.trim() : '',
      role: req.body.role.trim(),
      domain: req.body.domain.trim(),
      location: req.body.location ? req.body.location.trim() : '',
      internshipType: req.body.internshipType || 'SUMMER',
      startDate,
      endDate,
      duration,
      mentorName: req.body.mentorName ? req.body.mentorName.trim() : '',
      mentorFacultyId: mentorFacultyDoc ? mentorFacultyDoc._id : null,
      description: req.body.description ? req.body.description.trim() : '',
      certificateReference: req.body.certificateReference ? req.body.certificateReference.trim() : '',
      offerLetterReference: req.body.offerLetterReference ? req.body.offerLetterReference.trim() : '',
      status: req.body.status || 'PLANNED',
      verificationStatus: 'PENDING',
      createdBy: req.user.userId,
      updatedBy: req.user.userId,
    });

    await internship.save();

    const populated = await Internship.findById(internship._id)
      .populate('studentId', 'studentId rollNumber name email section')
      .populate('mentorFacultyId', 'facultyId name email designation department')
      .populate('programId', 'name shortName')
      .populate('branchId', 'name code')
      .populate('semesterId', 'semesterNumber')
      .populate('academicYearId', 'name')
      .lean();

    return res.status(201).json({
      success: true,
      message: 'Internship registered successfully.',
      internship: populated,
      data: populated,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/internships/my
 * Student views their own internships only
 */
async function getMyInternships(req, res, next) {
  try {
    if (req.user.role !== 'STUDENT') {
      return res.status(403).json({
        success: false,
        message: 'Only students can access their personal internships.',
      });
    }

    const student = await resolveStudent(req.user);
    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student profile not found.',
      });
    }

    const filter = { studentId: student._id };
    if (req.query.status) filter.status = req.query.status;
    if (req.query.internshipType) filter.internshipType = req.query.internshipType;
    if (req.query.verificationStatus) filter.verificationStatus = req.query.verificationStatus;

    const internships = await Internship.find(filter)
      .populate('mentorFacultyId', 'facultyId name email designation department')
      .populate('programId', 'name shortName')
      .populate('branchId', 'name code')
      .populate('semesterId', 'semesterNumber')
      .populate('academicYearId', 'name')
      .sort({ createdAt: -1 })
      .lean();

    // Sanitize credentials
    internships.forEach(item => {
      if (item.mentorFacultyId) {
        delete item.mentorFacultyId.password;
        delete item.mentorFacultyId.passwordHash;
      }
    });

    return res.status(200).json({
      success: true,
      count: internships.length,
      internships,
      data: internships,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/internships/:id
 * Retrieve single internship details with strict ownership enforcement
 */
async function getInternshipById(req, res, next) {
  try {
    const { id } = req.params;
    let internship = null;

    if (mongoose.Types.ObjectId.isValid(id)) {
      internship = await Internship.findById(id)
        .populate('studentId', 'studentId rollNumber name email section branchId')
        .populate('mentorFacultyId', 'facultyId name email designation department')
        .populate('programId', 'name shortName')
        .populate('branchId', 'name code')
        .populate('semesterId', 'semesterNumber semesterName')
        .populate('academicYearId', 'name')
        .populate('verifiedBy', 'name email')
        .lean();
    } else {
      internship = await Internship.findOne({ internshipId: id.toUpperCase() })
        .populate('studentId', 'studentId rollNumber name email section branchId')
        .populate('mentorFacultyId', 'facultyId name email designation department')
        .populate('programId', 'name shortName')
        .populate('branchId', 'name code')
        .populate('semesterId', 'semesterNumber semesterName')
        .populate('academicYearId', 'name')
        .populate('verifiedBy', 'name email')
        .lean();
    }

    if (!internship) {
      return res.status(404).json({
        success: false,
        message: 'Internship not found.',
      });
    }

    // Role-based ownership checks
    if (req.user.role === 'STUDENT') {
      const student = await resolveStudent(req.user);
      if (!student || internship.studentId._id.toString() !== student._id.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You cannot view another student’s private internship.',
        });
      }
    } else if (req.user.role === 'TEACHER') {
      const faculty = await resolveFaculty(req.user);
      if (!faculty || !internship.mentorFacultyId || internship.mentorFacultyId._id.toString() !== faculty._id.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You are not the assigned mentor for this internship.',
        });
      }
    } else if (req.user.role !== 'OWNER') {
      return res.status(403).json({
        success: false,
        message: 'Access denied.',
      });
    }

    // Sanitize credentials
    if (internship.studentId) {
      delete internship.studentId.password;
      delete internship.studentId.passwordHash;
    }
    if (internship.mentorFacultyId) {
      delete internship.mentorFacultyId.password;
      delete internship.mentorFacultyId.passwordHash;
    }

    return res.status(200).json({
      success: true,
      internship,
      data: internship,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /api/internships/:id
 * Update internship. Students can only edit their own internship. Owner has admin rights.
 */
async function updateInternship(req, res, next) {
  try {
    const { id } = req.params;
    const internship = await Internship.findById(id);

    if (!internship) {
      return res.status(404).json({
        success: false,
        message: 'Internship not found.',
      });
    }

    // Ownership check
    if (req.user.role === 'STUDENT') {
      const student = await resolveStudent(req.user);
      if (!student || internship.studentId.toString() !== student._id.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You cannot edit another student’s internship.',
        });
      }
    } else if (req.user.role !== 'OWNER') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Only the student author or owner can update internship details.',
      });
    }

    // Validate input
    const validation = validateInternshipInput(req.body, true);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.errors[0],
        errors: validation.errors,
      });
    }

    // Update fields
    if (req.body.companyName !== undefined) internship.companyName = req.body.companyName.trim();
    if (req.body.companyWebsite !== undefined) internship.companyWebsite = req.body.companyWebsite.trim();
    if (req.body.role !== undefined) internship.role = req.body.role.trim();
    if (req.body.domain !== undefined) internship.domain = req.body.domain.trim();
    if (req.body.location !== undefined) internship.location = req.body.location.trim();
    if (req.body.internshipType !== undefined) internship.internshipType = req.body.internshipType;
    if (req.body.description !== undefined) internship.description = req.body.description.trim();
    if (req.body.mentorName !== undefined) internship.mentorName = req.body.mentorName.trim();
    if (req.body.certificateReference !== undefined) internship.certificateReference = req.body.certificateReference.trim();
    if (req.body.offerLetterReference !== undefined) internship.offerLetterReference = req.body.offerLetterReference.trim();
    if (req.body.status !== undefined) internship.status = req.body.status;

    if (req.body.startDate !== undefined) internship.startDate = new Date(req.body.startDate);
    if (req.body.endDate !== undefined) internship.endDate = new Date(req.body.endDate);
    if (req.body.duration !== undefined) {
      internship.duration = req.body.duration;
    } else if (req.body.startDate || req.body.endDate) {
      internship.duration = calculateDuration(internship.startDate, internship.endDate);
    }

    // Mentor update
    if (req.body.mentorFacultyId !== undefined) {
      if (req.body.mentorFacultyId) {
        const mentorDoc = await Faculty.findById(req.body.mentorFacultyId);
        if (!mentorDoc || mentorDoc.status !== 'ACTIVE') {
          return res.status(400).json({
            success: false,
            message: 'Selected mentor faculty is invalid or inactive.',
          });
        }
        internship.mentorFacultyId = mentorDoc._id;
      } else {
        internship.mentorFacultyId = null;
      }
    }

    // If student updates a rejected internship, it goes back to PENDING for review
    if (req.user.role === 'STUDENT' && internship.verificationStatus === 'REJECTED') {
      internship.verificationStatus = 'PENDING';
    }

    internship.updatedBy = req.user.userId;
    internship.updatedAt = new Date();
    await internship.save();

    const updated = await Internship.findById(internship._id)
      .populate('studentId', 'studentId rollNumber name email section')
      .populate('mentorFacultyId', 'facultyId name email designation department')
      .populate('programId', 'name shortName')
      .populate('branchId', 'name code')
      .populate('semesterId', 'semesterNumber')
      .lean();

    return res.status(200).json({
      success: true,
      message: 'Internship updated successfully.',
      internship: updated,
      data: updated,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/internships/:id/status
 * Updates internship status (PLANNED -> ONGOING -> COMPLETED -> ARCHIVED)
 */
async function updateInternshipStatus(req, res, next) {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const validStatuses = ['PLANNED', 'ONGOING', 'COMPLETED', 'ARCHIVED'];
    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Must be one of: ${validStatuses.join(', ')}`,
      });
    }

    const internship = await Internship.findById(id);
    if (!internship) {
      return res.status(404).json({
        success: false,
        message: 'Internship not found.',
      });
    }

    // Role ownership check
    if (req.user.role === 'STUDENT') {
      const student = await resolveStudent(req.user);
      if (!student || internship.studentId.toString() !== student._id.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You cannot modify another student’s internship status.',
        });
      }
    } else if (req.user.role !== 'OWNER') {
      return res.status(403).json({
        success: false,
        message: 'Access denied.',
      });
    }

    internship.status = status;
    internship.updatedBy = req.user.userId;
    internship.updatedAt = new Date();
    await internship.save();

    return res.status(200).json({
      success: true,
      message: `Internship status updated to ${status}.`,
      internship,
      data: internship,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/internships/:id/verification
 * Owner / Admin verification endpoint (VERIFIED or REJECTED with remarks)
 */
async function verifyInternship(req, res, next) {
  try {
    if (req.user.role !== 'OWNER') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Only Owner / Institutional Administrator can verify internships.',
      });
    }

    const { id } = req.params;
    const internship = await Internship.findById(id);

    if (!internship) {
      return res.status(404).json({
        success: false,
        message: 'Internship not found.',
      });
    }

    // Validate verification body
    const validation = validateVerificationInput(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.errors[0],
        errors: validation.errors,
      });
    }

    internship.verificationStatus = req.body.verificationStatus;
    if (req.body.verificationRemarks !== undefined) {
      internship.verificationRemarks = req.body.verificationRemarks.trim();
    }
    internship.verifiedBy = req.user._id || null;
    internship.verifiedAt = new Date();
    internship.updatedBy = req.user.userId;

    await internship.save();

    const updated = await Internship.findById(internship._id)
      .populate('studentId', 'studentId rollNumber name email section')
      .populate('mentorFacultyId', 'facultyId name email designation department')
      .lean();

    return res.status(200).json({
      success: true,
      message: `Internship verification set to ${internship.verificationStatus}.`,
      internship: updated,
      data: updated,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/internships/:id
 * Soft delete / archive
 */
async function archiveInternship(req, res, next) {
  try {
    const { id } = req.params;
    const internship = await Internship.findById(id);

    if (!internship) {
      return res.status(404).json({
        success: false,
        message: 'Internship not found.',
      });
    }

    if (req.user.role === 'STUDENT') {
      const student = await resolveStudent(req.user);
      if (!student || internship.studentId.toString() !== student._id.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You cannot archive another student’s internship.',
        });
      }
    } else if (req.user.role !== 'OWNER') {
      return res.status(403).json({
        success: false,
        message: 'Access denied.',
      });
    }

    internship.status = 'ARCHIVED';
    internship.updatedBy = req.user.userId;
    await internship.save();

    return res.status(200).json({
      success: true,
      message: 'Internship archived successfully.',
      internship,
      data: internship,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/internships
 * Owner lists all internships with rich search and filtering
 */
async function getAllInternships(req, res, next) {
  try {
    if (req.user.role !== 'OWNER') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Owner privilege required.',
      });
    }

    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.internshipType) filter.internshipType = req.query.internshipType;
    if (req.query.verificationStatus) filter.verificationStatus = req.query.verificationStatus;
    if (req.query.companyName) filter.companyName = { $regex: req.query.companyName.trim(), $options: 'i' };
    if (req.query.programId) filter.programId = req.query.programId;
    if (req.query.branchId) filter.branchId = req.query.branchId;
    if (req.query.academicYearId) filter.academicYearId = req.query.academicYearId;
    if (req.query.semesterId) filter.semesterId = req.query.semesterId;

    if (req.query.search) {
      const q = req.query.search.trim();
      filter.$or = [
        { companyName: { $regex: q, $options: 'i' } },
        { internshipId: { $regex: q, $options: 'i' } },
        { role: { $regex: q, $options: 'i' } },
        { domain: { $regex: q, $options: 'i' } },
      ];
    }

    const internships = await Internship.find(filter)
      .populate('studentId', 'studentId rollNumber name email section branchId')
      .populate('mentorFacultyId', 'facultyId name email designation department')
      .populate('programId', 'name shortName')
      .populate('branchId', 'name code')
      .populate('semesterId', 'semesterNumber')
      .populate('academicYearId', 'name')
      .sort({ createdAt: -1 })
      .lean();

    // Sanitize credentials
    internships.forEach(item => {
      if (item.studentId) {
        delete item.studentId.password;
        delete item.studentId.passwordHash;
      }
      if (item.mentorFacultyId) {
        delete item.mentorFacultyId.password;
        delete item.mentorFacultyId.passwordHash;
      }
    });

    return res.status(200).json({
      success: true,
      count: internships.length,
      internships,
      data: internships,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/faculty/me/internships
 * Faculty retrieves internships where they are assigned as mentor
 */
async function getFacultyMentoredInternships(req, res, next) {
  try {
    if (req.user.role !== 'TEACHER' && req.user.role !== 'OWNER') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Faculty access required.',
      });
    }

    const faculty = await resolveFaculty(req.user);
    if (!faculty) {
      return res.status(404).json({
        success: false,
        message: 'Faculty profile not found for authenticated user.',
      });
    }

    const filter = { mentorFacultyId: faculty._id };
    if (req.query.status) filter.status = req.query.status;
    if (req.query.verificationStatus) filter.verificationStatus = req.query.verificationStatus;

    const internships = await Internship.find(filter)
      .populate('studentId', 'studentId rollNumber name email section branchId')
      .populate('programId', 'name shortName')
      .populate('branchId', 'name code')
      .populate('semesterId', 'semesterNumber')
      .populate('academicYearId', 'name')
      .sort({ createdAt: -1 })
      .lean();

    internships.forEach(item => {
      if (item.studentId) {
        delete item.studentId.password;
        delete item.studentId.passwordHash;
      }
    });

    return res.status(200).json({
      success: true,
      count: internships.length,
      internships,
      data: internships,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createInternship,
  getMyInternships,
  getInternshipById,
  updateInternship,
  updateInternshipStatus,
  verifyInternship,
  archiveInternship,
  getAllInternships,
  getFacultyMentoredInternships,
};
