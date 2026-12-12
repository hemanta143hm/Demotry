const mongoose = require('mongoose');
const Attendance = require('../models/Attendance');
const TeachingAssignment = require('../models/TeachingAssignment');
const Faculty = require('../models/Faculty');
const Student = require('../models/Student');
const Subject = require('../models/Subject');

const {
  ATTENDANCE_THRESHOLD,
  normalizeAttendanceDate,
  calculateAttendancePercentage,
} = require('../config/attendanceConfig');

const {
  validateBulkAttendanceInput,
  validateAttendanceCorrectionInput,
} = require('../validators/attendanceValidator');

const {
  verifyAssignmentAuthorization,
  getEnrolledClassRoster,
  saveBulkAttendanceSession,
  getStudentAttendanceSummaryData,
} = require('../services/attendanceService');

// =================================================================
// 1. FACULTY ATTENDANCE CONTROLLERS
// =================================================================

/**
 * GET /api/attendance/my-classes
 * Retrieves all active TeachingAssignments assigned to the logged-in faculty member.
 */
async function getMyClasses(req, res, next) {
  try {
    const isOwner = req.user.role === 'OWNER';
    let query = { status: 'ACTIVE' };

    if (!isOwner) {
      const faculty = await Faculty.findOne({ userId: req.user.id });
      if (!faculty) {
        return res.status(404).json({
          success: false,
          message: 'Faculty profile not found for this account.',
        });
      }
      query.facultyId = faculty._id;
    }

    const assignments = await TeachingAssignment.find(query)
      .populate('facultyId', 'facultyId name email department status')
      .populate('programId', 'name shortName code')
      .populate('branchId', 'name code')
      .populate('academicYearId', 'name')
      .populate('semesterId', 'semesterNumber semesterCode')
      .populate('subjectId', 'subjectCode subjectName type credits')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: assignments.length,
      data: assignments,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/attendance/roster
 * Fetches the student roster for a specific TeachingAssignment and checks existing attendance on the given date.
 */
async function getClassRoster(req, res, next) {
  try {
    const { assignmentId, date } = req.query;

    if (!assignmentId || !mongoose.Types.ObjectId.isValid(assignmentId)) {
      return res.status(400).json({
        success: false,
        message: 'Valid assignmentId query parameter is required.',
      });
    }

    const isOwner = req.user.role === 'OWNER';
    const authResult = await verifyAssignmentAuthorization(req.user.id, assignmentId, isOwner);

    if (!authResult.isAuthorized) {
      return res.status(403).json({
        success: false,
        message: authResult.error,
      });
    }

    const assignment = authResult.assignment;
    const students = await getEnrolledClassRoster(assignment);

    // Normalize date (default to today if omitted)
    const targetDate = date ? new Date(date) : new Date();
    const normalizedDate = normalizeAttendanceDate(targetDate);

    // Check if attendance is already recorded for this assignment + date
    const existingAttendance = await Attendance.find({
      assignmentId: assignment._id,
      attendanceDate: normalizedDate,
    }).select('studentId status remarks attendanceId isLocked sessionStatus');

    const attendanceMap = new Map();
    let isSessionLocked = false;
    existingAttendance.forEach((att) => {
      attendanceMap.set(att.studentId.toString(), att);
      if (att.isLocked || att.sessionStatus === 'LOCKED') {
        isSessionLocked = true;
      }
    });

    const isAlreadyMarked = existingAttendance.length > 0;

    // Attach current or default attendance status to each student in roster
    const rosterWithStatus = students.map((s) => {
      const existing = attendanceMap.get(s._id.toString());
      return {
        _id: s._id,
        studentId: s.studentId,
        rollNumber: s.rollNumber || '—',
        name: s.name,
        email: s.email,
        section: s.section,
        currentSemester: s.currentSemester,
        status: existing ? existing.status : 'PRESENT',
        remarks: existing ? existing.remarks : '',
        attendanceId: existing ? existing.attendanceId : null,
      };
    });

    return res.status(200).json({
      success: true,
      data: {
        assignment: {
          _id: assignment._id,
          assignmentId: assignment.assignmentId,
          program: assignment.programId ? assignment.programId.name : '',
          branch: assignment.branchId ? assignment.branchId.name : '',
          academicYear: assignment.academicYearId ? assignment.academicYearId.name : assignment.academicYear,
          semester: assignment.semesterId ? `Semester ${assignment.semesterId.semesterNumber}` : '',
          subject: assignment.subjectId
            ? `${assignment.subjectId.subjectName} (${assignment.subjectId.subjectCode})`
            : '',
          section: assignment.section,
          component: assignment.component,
        },
        attendanceDate: normalizedDate,
        isAlreadyMarked,
        isSessionLocked,
        totalStudents: students.length,
        students: rosterWithStatus,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/attendance/bulk
 * Saves bulk attendance records for a class session.
 */
async function markBulkAttendance(req, res, next) {
  try {
    const validation = validateBulkAttendanceInput(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.errors[0],
        errors: validation.errors,
      });
    }

    const { assignmentId, attendanceDate, records } = validation.sanitized;
    const isOwner = req.user.role === 'OWNER';

    const authResult = await verifyAssignmentAuthorization(req.user.id, assignmentId, isOwner);
    if (!authResult.isAuthorized) {
      return res.status(403).json({
        success: false,
        message: authResult.error,
      });
    }

    const result = await saveBulkAttendanceSession({
      assignment: authResult.assignment,
      faculty: authResult.faculty,
      attendanceDate,
      records,
      actorUserId: req.user.id,
      actorRole: req.user.role,
      isUpdate: false,
    });

    return res.status(201).json(result);
  } catch (err) {
    if (err.message && err.message.includes('Academic Integrity Violation')) {
      return res.status(400).json({ success: false, message: err.message });
    }
    if (err.message && err.message.includes('LOCKED')) {
      return res.status(403).json({ success: false, message: err.message });
    }
    next(err);
  }
}

/**
 * PUT /api/attendance/bulk
 * Updates / corrects previously marked bulk attendance for a class session.
 */
async function updateBulkAttendance(req, res, next) {
  try {
    const validation = validateBulkAttendanceInput(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.errors[0],
        errors: validation.errors,
      });
    }

    const { assignmentId, attendanceDate, records } = validation.sanitized;
    const isOwner = req.user.role === 'OWNER';

    const authResult = await verifyAssignmentAuthorization(req.user.id, assignmentId, isOwner);
    if (!authResult.isAuthorized) {
      return res.status(403).json({
        success: false,
        message: authResult.error,
      });
    }

    const result = await saveBulkAttendanceSession({
      assignment: authResult.assignment,
      faculty: authResult.faculty,
      attendanceDate,
      records,
      actorUserId: req.user.id,
      actorRole: req.user.role,
      isUpdate: true,
    });

    return res.status(200).json(result);
  } catch (err) {
    if (err.message && err.message.includes('Academic Integrity Violation')) {
      return res.status(400).json({ success: false, message: err.message });
    }
    if (err.message && err.message.includes('LOCKED')) {
      return res.status(403).json({ success: false, message: err.message });
    }
    next(err);
  }
}

/**
 * GET /api/attendance/history
 * Retrieves session-grouped attendance history marked by this faculty.
 */
async function getFacultyAttendanceHistory(req, res, next) {
  try {
    const isOwner = req.user.role === 'OWNER';
    let facultyFilter = {};

    if (!isOwner) {
      const faculty = await Faculty.findOne({ userId: req.user.id });
      if (!faculty) {
        return res.status(404).json({ success: false, message: 'Faculty profile not found.' });
      }
      facultyFilter.facultyId = faculty._id;
    }

    const { assignmentId, subjectId, section, startDate, endDate } = req.query;

    if (assignmentId && mongoose.Types.ObjectId.isValid(assignmentId)) {
      facultyFilter.assignmentId = assignmentId;
    }
    if (subjectId && mongoose.Types.ObjectId.isValid(subjectId)) {
      facultyFilter.subjectId = subjectId;
    }
    if (section) {
      facultyFilter.section = String(section).toUpperCase();
    }
    if (startDate || endDate) {
      facultyFilter.attendanceDate = {};
      if (startDate) facultyFilter.attendanceDate.$gte = normalizeAttendanceDate(startDate);
      if (endDate) facultyFilter.attendanceDate.$lte = normalizeAttendanceDate(endDate);
    }

    // Aggregate sessions grouped by assignmentId + attendanceDate
    const sessions = await Attendance.aggregate([
      { $match: facultyFilter },
      {
        $group: {
          _id: {
            assignmentId: '$assignmentId',
            attendanceDate: '$attendanceDate',
            subjectId: '$subjectId',
            section: '$section',
          },
          totalStudents: { $sum: 1 },
          present: {
            $sum: { $cond: [{ $eq: ['$status', 'PRESENT'] }, 1, 0] },
          },
          absent: {
            $sum: { $cond: [{ $eq: ['$status', 'ABSENT'] }, 1, 0] },
          },
          late: {
            $sum: { $cond: [{ $eq: ['$status', 'LATE'] }, 1, 0] },
          },
          excused: {
            $sum: { $cond: [{ $eq: ['$status', 'EXCUSED'] }, 1, 0] },
          },
        },
      },
      { $sort: { '_id.attendanceDate': -1 } },
    ]);

    // Populate assignment and subject details
    const populated = await Promise.all(
      sessions.map(async (sess) => {
        const assignment = await TeachingAssignment.findById(sess._id.assignmentId)
          .populate('subjectId', 'subjectCode subjectName type')
          .populate('programId', 'name shortName')
          .populate('branchId', 'name code')
          .populate('semesterId', 'semesterNumber');

        const pct = calculateAttendancePercentage(sess.present, sess.late, sess.absent, sess.excused);

        return {
          assignmentId: sess._id.assignmentId,
          attendanceDate: sess._id.attendanceDate,
          section: sess._id.section,
          subject: assignment && assignment.subjectId ? assignment.subjectId : null,
          program: assignment && assignment.programId ? assignment.programId : null,
          branch: assignment && assignment.branchId ? assignment.branchId : null,
          semester: assignment && assignment.semesterId ? assignment.semesterId : null,
          totalStudents: sess.totalStudents,
          present: sess.present,
          absent: sess.absent,
          late: sess.late,
          excused: sess.excused,
          percentage: pct,
        };
      })
    );

    return res.status(200).json({
      success: true,
      count: populated.length,
      data: populated,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/attendance/summary
 * Faculty summary metrics (total classes conducted, total student attendance records).
 */
async function getFacultyAttendanceSummary(req, res, next) {
  try {
    const isOwner = req.user.role === 'OWNER';
    let facultyFilter = {};

    if (!isOwner) {
      const faculty = await Faculty.findOne({ userId: req.user.id });
      if (!faculty) {
        return res.status(404).json({ success: false, message: 'Faculty profile not found.' });
      }
      facultyFilter.facultyId = faculty._id;
    }

    const stats = await Attendance.aggregate([
      { $match: facultyFilter },
      {
        $group: {
          _id: null,
          totalRecords: { $sum: 1 },
          present: { $sum: { $cond: [{ $eq: ['$status', 'PRESENT'] }, 1, 0] } },
          absent: { $sum: { $cond: [{ $eq: ['$status', 'ABSENT'] }, 1, 0] } },
          late: { $sum: { $cond: [{ $eq: ['$status', 'LATE'] }, 1, 0] } },
          excused: { $sum: { $cond: [{ $eq: ['$status', 'EXCUSED'] }, 1, 0] } },
          uniqueSessions: {
            $addToSet: {
              $concat: [
                { $toString: '$assignmentId' },
                '_',
                { $toString: '$attendanceDate' },
              ],
            },
          },
        },
      },
    ]);

    const resObj = stats[0] || {
      totalRecords: 0,
      present: 0,
      absent: 0,
      late: 0,
      excused: 0,
      uniqueSessions: [],
    };

    const avgPct = calculateAttendancePercentage(
      resObj.present,
      resObj.late,
      resObj.absent,
      resObj.excused
    );

    return res.status(200).json({
      success: true,
      data: {
        totalClassesConducted: resObj.uniqueSessions ? resObj.uniqueSessions.length : 0,
        totalRecordsMarked: resObj.totalRecords,
        presentCount: resObj.present,
        absentCount: resObj.absent,
        lateCount: resObj.late,
        excusedCount: resObj.excused,
        averageAttendance: avgPct,
      },
    });
  } catch (err) {
    next(err);
  }
}

// =================================================================
// 2. STUDENT SELF ATTENDANCE CONTROLLERS
// =================================================================

/**
 * Helper to identify student doc from JWT authenticated user.
 */
async function resolveAuthenticatedStudent(userId) {
  const student = await Student.findOne({ userId });
  return student;
}

/**
 * GET /api/students/me/attendance
 * Overall summary and current semester attendance.
 */
async function getStudentSelfAttendance(req, res, next) {
  try {
    const student = await resolveAuthenticatedStudent(req.user.id);
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student profile not found.' });
    }

    const summary = await getStudentAttendanceSummaryData(
      student,
      student.academicYearId,
      student.semesterId
    );

    return res.status(200).json({
      success: true,
      data: {
        student: {
          studentId: student.studentId,
          name: student.name,
          rollNumber: student.rollNumber,
          program: student.program,
          branch: student.branch,
          section: student.section,
          currentSemester: student.currentSemester,
        },
        ...summary,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/students/me/attendance/summary
 * KPI summary cards for student dashboard.
 */
async function getStudentSelfAttendanceSummary(req, res, next) {
  try {
    const student = await resolveAuthenticatedStudent(req.user.id);
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student profile not found.' });
    }

    const summary = await getStudentAttendanceSummaryData(
      student,
      student.academicYearId,
      student.semesterId
    );

    return res.status(200).json({
      success: true,
      data: {
        overallPercentage: summary.overallPercentage,
        totalClassesHeld: summary.totalClassesHeld,
        attendedClasses: summary.attendedClasses,
        missedClasses: summary.missedClasses,
        excusedClasses: summary.excusedClasses,
        threshold: summary.threshold,
        isLowAttendance: summary.isLowAttendance,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/students/me/attendance/subjects
 * Subject-wise breakdown for the student.
 */
async function getStudentSelfAttendanceSubjects(req, res, next) {
  try {
    const student = await resolveAuthenticatedStudent(req.user.id);
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student profile not found.' });
    }

    const summary = await getStudentAttendanceSummaryData(
      student,
      student.academicYearId,
      student.semesterId
    );

    return res.status(200).json({
      success: true,
      count: summary.subjects.length,
      data: summary.subjects,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/students/me/attendance/history
 * Detailed date-wise attendance records for the student.
 */
async function getStudentSelfAttendanceHistory(req, res, next) {
  try {
    const student = await resolveAuthenticatedStudent(req.user.id);
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student profile not found.' });
    }

    const { subjectId, month, year, status } = req.query;
    const query = { studentId: student._id };

    if (subjectId && mongoose.Types.ObjectId.isValid(subjectId)) {
      query.subjectId = subjectId;
    }

    if (status) {
      query.status = String(status).toUpperCase();
    }

    if (year && month) {
      const y = parseInt(year, 10);
      const m = parseInt(month, 10) - 1; // 0-indexed month
      const startOfMonth = new Date(Date.UTC(y, m, 1));
      const endOfMonth = new Date(Date.UTC(y, m + 1, 0, 23, 59, 59, 999));
      query.attendanceDate = { $gte: startOfMonth, $lte: endOfMonth };
    } else if (year) {
      const y = parseInt(year, 10);
      const startOfYear = new Date(Date.UTC(y, 0, 1));
      const endOfYear = new Date(Date.UTC(y, 11, 31, 23, 59, 59, 999));
      query.attendanceDate = { $gte: startOfYear, $lte: endOfYear };
    }

    const records = await Attendance.find(query)
      .populate('subjectId', 'subjectCode subjectName type credits')
      .populate('facultyId', 'name facultyId')
      .sort({ attendanceDate: -1 });

    const safeRecords = records.map((r) => ({
      attendanceId: r.attendanceId,
      attendanceDate: r.attendanceDate,
      status: r.status,
      remarks: r.remarks,
      subject: r.subjectId
        ? {
            _id: r.subjectId._id,
            subjectCode: r.subjectId.subjectCode,
            subjectName: r.subjectId.subjectName,
            type: r.subjectId.type,
          }
        : null,
      facultyName: r.facultyId ? r.facultyId.name : 'Faculty Member',
    }));

    return res.status(200).json({
      success: true,
      count: safeRecords.length,
      data: safeRecords,
    });
  } catch (err) {
    next(err);
  }
}

// =================================================================
// 3. OWNER / ADMIN ATTENDANCE CONTROLLERS
// =================================================================

/**
 * GET /api/attendance/admin
 * Multi-attribute filtered query of attendance records across the institution.
 */
async function getAdminAttendance(req, res, next) {
  try {
    const {
      programId,
      branchId,
      academicYearId,
      semesterId,
      subjectId,
      facultyId,
      section,
      date,
      status,
      limit = 50,
      page = 1,
    } = req.query;

    const query = {};

    if (programId && mongoose.Types.ObjectId.isValid(programId)) query.programId = programId;
    if (branchId && mongoose.Types.ObjectId.isValid(branchId)) query.branchId = branchId;
    if (academicYearId && mongoose.Types.ObjectId.isValid(academicYearId)) query.academicYearId = academicYearId;
    if (semesterId && mongoose.Types.ObjectId.isValid(semesterId)) query.semesterId = semesterId;
    if (subjectId && mongoose.Types.ObjectId.isValid(subjectId)) query.subjectId = subjectId;
    if (facultyId && mongoose.Types.ObjectId.isValid(facultyId)) query.facultyId = facultyId;
    if (section) query.section = String(section).toUpperCase();
    if (status) query.status = String(status).toUpperCase();
    if (date) query.attendanceDate = normalizeAttendanceDate(date);

    const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);
    const take = parseInt(limit, 10);

    const [total, records] = await Promise.all([
      Attendance.countDocuments(query),
      Attendance.find(query)
        .populate('studentId', 'studentId rollNumber name section')
        .populate('subjectId', 'subjectCode subjectName type')
        .populate('facultyId', 'facultyId name')
        .populate('programId', 'shortName name')
        .populate('branchId', 'code name')
        .populate('academicYearId', 'name')
        .populate('semesterId', 'semesterNumber')
        .sort({ attendanceDate: -1, createdAt: -1 })
        .skip(skip)
        .limit(take),
    ]);

    return res.status(200).json({
      success: true,
      total,
      page: parseInt(page, 10),
      totalPages: Math.ceil(total / take) || 1,
      data: records,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/attendance/admin/summary
 * Institution-wide metrics: Today's attendance, average attendance, total records, low attendance students count.
 */
async function getAdminAttendanceSummary(req, res, next) {
  try {
    const todayNormalized = normalizeAttendanceDate(new Date());

    const [totalRecords, todayCount, stats, lowAttendanceData] = await Promise.all([
      Attendance.countDocuments(),
      Attendance.countDocuments({ attendanceDate: todayNormalized }),
      Attendance.aggregate([
        {
          $group: {
            _id: null,
            present: { $sum: { $cond: [{ $eq: ['$status', 'PRESENT'] }, 1, 0] } },
            absent: { $sum: { $cond: [{ $eq: ['$status', 'ABSENT'] }, 1, 0] } },
            late: { $sum: { $cond: [{ $eq: ['$status', 'LATE'] }, 1, 0] } },
            excused: { $sum: { $cond: [{ $eq: ['$status', 'EXCUSED'] }, 1, 0] } },
          },
        },
      ]),
      // Find students whose overall attendance is below the configured threshold
      Attendance.aggregate([
        {
          $group: {
            _id: '$studentId',
            present: { $sum: { $cond: [{ $eq: ['$status', 'PRESENT'] }, 1, 0] } },
            absent: { $sum: { $cond: [{ $eq: ['$status', 'ABSENT'] }, 1, 0] } },
            late: { $sum: { $cond: [{ $eq: ['$status', 'LATE'] }, 1, 0] } },
            excused: { $sum: { $cond: [{ $eq: ['$status', 'EXCUSED'] }, 1, 0] } },
          },
        },
      ]),
    ]);

    const overallStats = stats[0] || { present: 0, absent: 0, late: 0, excused: 0 };
    const averageAttendance = calculateAttendancePercentage(
      overallStats.present,
      overallStats.late,
      overallStats.absent,
      overallStats.excused
    );

    let lowAttendanceStudentsCount = 0;
    lowAttendanceData.forEach((s) => {
      const pct = calculateAttendancePercentage(s.present, s.late, s.absent, s.excused);
      if (pct < ATTENDANCE_THRESHOLD) {
        lowAttendanceStudentsCount++;
      }
    });

    return res.status(200).json({
      success: true,
      data: {
        todayAttendanceCount: todayCount,
        averageAttendance,
        totalAttendanceRecords: totalRecords,
        lowAttendanceStudentsCount,
        threshold: ATTENDANCE_THRESHOLD,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/attendance/admin/student/:id
 * Retrieves attendance summary & records for a specific student.
 */
async function getAdminStudentAttendance(req, res, next) {
  try {
    const studentIdParam = req.params.id;
    let student = null;

    if (mongoose.Types.ObjectId.isValid(studentIdParam)) {
      student = await Student.findById(studentIdParam);
    }
    if (!student) {
      student = await Student.findOne({ studentId: studentIdParam.toUpperCase() });
    }

    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found.' });
    }

    const summary = await getStudentAttendanceSummaryData(student);
    const records = await Attendance.find({ studentId: student._id })
      .populate('subjectId', 'subjectCode subjectName type')
      .populate('facultyId', 'name facultyId')
      .sort({ attendanceDate: -1 });

    return res.status(200).json({
      success: true,
      data: {
        student: {
          _id: student._id,
          studentId: student.studentId,
          rollNumber: student.rollNumber,
          name: student.name,
          program: student.program,
          branch: student.branch,
          section: student.section,
          currentSemester: student.currentSemester,
        },
        summary,
        records,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/attendance/admin/class
 * Class-level attendance overview.
 */
async function getAdminClassAttendance(req, res, next) {
  try {
    const { branchId, semesterId, section, academicYearId } = req.query;
    const match = {};

    if (branchId && mongoose.Types.ObjectId.isValid(branchId)) match.branchId = branchId;
    if (semesterId && mongoose.Types.ObjectId.isValid(semesterId)) match.semesterId = semesterId;
    if (academicYearId && mongoose.Types.ObjectId.isValid(academicYearId)) match.academicYearId = academicYearId;
    if (section) match.section = String(section).toUpperCase();

    const classStats = await Attendance.aggregate([
      { $match: match },
      {
        $group: {
          _id: {
            programId: '$programId',
            branchId: '$branchId',
            semesterId: '$semesterId',
            section: '$section',
          },
          totalRecords: { $sum: 1 },
          present: { $sum: { $cond: [{ $eq: ['$status', 'PRESENT'] }, 1, 0] } },
          absent: { $sum: { $cond: [{ $eq: ['$status', 'ABSENT'] }, 1, 0] } },
          late: { $sum: { $cond: [{ $eq: ['$status', 'LATE'] }, 1, 0] } },
          excused: { $sum: { $cond: [{ $eq: ['$status', 'EXCUSED'] }, 1, 0] } },
        },
      },
    ]);

    const populated = await Promise.all(
      classStats.map(async (c) => {
        const [branch, sem] = await Promise.all([
          Branch.findById(c._id.branchId).select('name code'),
          Semester.findById(c._id.semesterId).select('semesterNumber'),
        ]);

        const pct = calculateAttendancePercentage(c.present, c.late, c.absent, c.excused);

        return {
          branch: branch || { name: 'Unknown' },
          semester: sem ? `Semester ${sem.semesterNumber}` : '—',
          section: c._id.section,
          totalRecords: c.totalRecords,
          present: c.present,
          absent: c.absent,
          late: c.late,
          excused: c.excused,
          attendancePercentage: pct,
        };
      })
    );

    return res.status(200).json({
      success: true,
      count: populated.length,
      data: populated,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /api/attendance/admin/record/:id
 * Controlled Owner correction of an individual attendance record.
 */
async function correctAttendanceRecord(req, res, next) {
  try {
    const { id } = req.params;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid attendance record ID.' });
    }

    const validation = validateAttendanceCorrectionInput(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.errors[0],
        errors: validation.errors,
      });
    }

    const record = await Attendance.findById(id);
    if (!record) {
      return res.status(404).json({ success: false, message: 'Attendance record not found.' });
    }

    if (validation.sanitized.status) {
      record.status = validation.sanitized.status;
    }
    if (validation.sanitized.remarks !== undefined) {
      record.remarks = validation.sanitized.remarks;
    }
    record.correctionReason = validation.sanitized.correctionReason || 'Owner administrative correction';
    record.updatedBy = req.user.email || req.user.id || 'OWNER';
    record.updatedAt = new Date();

    await record.save();

    return res.status(200).json({
      success: true,
      message: 'Attendance record corrected successfully.',
      data: record,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /api/attendance/admin/session/lock
 * Allows Owner to lock or unlock an attendance session.
 */
async function lockAttendanceSession(req, res, next) {
  try {
    const { assignmentId, attendanceDate, lockStatus } = req.body;

    if (!assignmentId || !attendanceDate) {
      return res.status(400).json({
        success: false,
        message: 'assignmentId and attendanceDate are required to lock/unlock a session.',
      });
    }

    const normalizedDate = normalizeAttendanceDate(attendanceDate);
    const targetStatus = lockStatus === 'LOCKED' ? 'LOCKED' : 'OPEN';
    const isLocked = targetStatus === 'LOCKED';

    const result = await Attendance.updateMany(
      { assignmentId, attendanceDate: normalizedDate },
      {
        $set: {
          sessionStatus: targetStatus,
          isLocked,
          updatedBy: req.user.email || 'OWNER',
        },
      }
    );

    return res.status(200).json({
      success: true,
      message: `Session has been ${targetStatus}. ${result.modifiedCount} records updated.`,
      modifiedCount: result.modifiedCount,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  // Faculty
  getMyClasses,
  getClassRoster,
  markBulkAttendance,
  updateBulkAttendance,
  getFacultyAttendanceHistory,
  getFacultyAttendanceSummary,

  // Student
  getStudentSelfAttendance,
  getStudentSelfAttendanceSummary,
  getStudentSelfAttendanceSubjects,
  getStudentSelfAttendanceHistory,

  // Owner
  getAdminAttendance,
  getAdminAttendanceSummary,
  getAdminStudentAttendance,
  getAdminClassAttendance,
  correctAttendanceRecord,
  lockAttendanceSession,
};
