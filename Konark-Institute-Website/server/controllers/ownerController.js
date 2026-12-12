const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const User = require('../models/User');
const Student = require('../models/Student');
const Faculty = require('../models/Faculty');
const Program = require('../models/Program');
const Department = require('../models/Department');
const Branch = require('../models/Branch');
const Subject = require('../models/Subject');
const AcademicYear = require('../models/AcademicYear');
const Semester = require('../models/Semester');
const Attendance = require('../models/Attendance');
const Examination = require('../models/Examination');
const SemesterResult = require('../models/SemesterResult');
const Backlog = require('../models/Backlog');
const Assignment = require('../models/Assignment');
const Project = require('../models/Project');
const Internship = require('../models/Internship');
const Notice = require('../models/Notice');
const Notification = require('../models/Notification');
const Discussion = require('../models/Discussion');
const Message = require('../models/Message');
const LibraryBook = require('../models/LibraryBook');
const LibraryTransaction = require('../models/LibraryTransaction');
const PlacementDrive = require('../models/PlacementDrive');
const PlacementApplication = require('../models/PlacementApplication');
const Scholarship = require('../models/Scholarship');
const ScholarshipApplication = require('../models/ScholarshipApplication');
const CampusEvent = require('../models/CampusEvent');
const EventRegistration = require('../models/EventRegistration');
const AuditLog = require('../models/AuditLog');
const { logAction } = require('../services/auditService');

/**
 * Global Search across institutional records
 */
exports.globalSearch = async (req, res) => {
  try {
    const q = (req.query.q || '').trim();
    const type = (req.query.type || 'all').toLowerCase();
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));

    if (!q || q.length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Search query must be at least 2 characters long.',
      });
    }

    const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const results = {};
    let totalMatches = 0;

    // Search Students
    if (type === 'all' || type === 'students') {
      const students = await Student.find({
        $or: [
          { studentId: regex },
          { admissionNumber: regex },
          { universityRegistrationNumber: regex },
          { 'personalDetails.fullName': regex },
          { 'personalDetails.primaryEmail': regex },
          { 'personalDetails.primaryPhone': regex },
        ],
      })
        .limit(limit)
        .lean();
      results.students = students.map((s) => ({
        id: s.studentId,
        title: s.personalDetails?.fullName || s.studentId,
        subtitle: `ID: ${s.studentId} | Reg: ${s.universityRegistrationNumber || 'N/A'} | ${s.academicDetails?.branchCode || ''}`,
        email: s.personalDetails?.primaryEmail || '',
        phone: s.personalDetails?.primaryPhone || '',
        type: 'Student',
        url: `students.html?id=${s.studentId}`,
      }));
      totalMatches += results.students.length;
    }

    // Search Faculty
    if (type === 'all' || type === 'faculty') {
      const faculty = await Faculty.find({
        $or: [
          { facultyId: regex },
          { employeeCode: regex },
          { name: regex },
          { email: regex },
          { phone: regex },
          { department: regex },
        ],
      })
        .limit(limit)
        .lean();
      results.faculty = faculty.map((f) => ({
        id: f.facultyId,
        title: f.name || f.facultyId,
        subtitle: `ID: ${f.facultyId} | Dept: ${f.department || 'N/A'} | Desig: ${f.designation || 'Faculty'}`,
        email: f.email || '',
        phone: f.phone || '',
        type: 'Faculty',
        url: `faculty.html?id=${f.facultyId}`,
      }));
      totalMatches += results.faculty.length;
    }

    // Search Subjects
    if (type === 'all' || type === 'subjects') {
      const subjects = await Subject.find({
        $or: [{ subjectCode: regex }, { name: regex }],
      })
        .limit(limit)
        .lean();
      results.subjects = subjects.map((s) => ({
        id: s.subjectCode,
        title: s.name,
        subtitle: `Code: ${s.subjectCode} | Credits: ${s.credits || 3}`,
        type: 'Subject',
        url: `subjects.html?code=${s.subjectCode}`,
      }));
      totalMatches += results.subjects.length;
    }

    // Search Programs & Branches
    if (type === 'all' || type === 'programs') {
      const programs = await Program.find({
        $or: [{ programCode: regex }, { name: regex }],
      })
        .limit(limit)
        .lean();
      results.programs = programs.map((p) => ({
        id: p.programCode,
        title: p.name,
        subtitle: `Code: ${p.programCode} | Type: ${p.programType || 'UG'}`,
        type: 'Program',
        url: `programs.html`,
      }));
      totalMatches += results.programs.length;
    }

    // Search Notices
    if (type === 'all' || type === 'notices') {
      const notices = await Notice.find({
        $or: [{ noticeId: regex }, { title: regex }],
      })
        .limit(limit)
        .lean();
      results.notices = notices.map((n) => ({
        id: n.noticeId,
        title: n.title,
        subtitle: `Notice: ${n.noticeId} | Category: ${n.category || 'General'}`,
        type: 'Notice',
        url: `notices.html?id=${n.noticeId}`,
      }));
      totalMatches += results.notices.length;
    }

    // Search Library
    if (type === 'all' || type === 'library') {
      const books = await LibraryBook.find({
        $or: [{ bookId: regex }, { isbn: regex }, { title: regex }, { author: regex }],
      })
        .limit(limit)
        .lean();
      results.library = books.map((b) => ({
        id: b.bookId,
        title: b.title,
        subtitle: `Book ID: ${b.bookId} | Author: ${b.author} | ISBN: ${b.isbn}`,
        type: 'Library Book',
        url: `library.html?id=${b.bookId}`,
      }));
      totalMatches += results.library.length;
    }

    // Search Placement Drives
    if (type === 'all' || type === 'placements') {
      const drives = await PlacementDrive.find({
        $or: [{ driveId: regex }, { company: regex }, { jobTitle: regex }],
      })
        .limit(limit)
        .lean();
      results.placements = drives.map((d) => ({
        id: d.driveId,
        title: `${d.company} - ${d.jobTitle}`,
        subtitle: `Drive ID: ${d.driveId} | Package: ${d.salaryPackage || 'N/A'}`,
        type: 'Placement Drive',
        url: `placement.html?id=${d.driveId}`,
      }));
      totalMatches += results.placements.length;
    }

    // Search Scholarships
    if (type === 'all' || type === 'scholarships') {
      const schols = await Scholarship.find({
        $or: [{ scholarshipId: regex }, { name: regex }, { provider: regex }],
      })
        .limit(limit)
        .lean();
      results.scholarships = schols.map((s) => ({
        id: s.scholarshipId,
        title: s.name,
        subtitle: `Provider: ${s.provider} | Grant: ₹${s.amount}`,
        type: 'Scholarship',
        url: `scholarship.html?id=${s.scholarshipId}`,
      }));
      totalMatches += results.scholarships.length;
    }

    // Search Campus Events
    if (type === 'all' || type === 'events') {
      const events = await CampusEvent.find({
        $or: [{ eventId: regex }, { title: regex }, { venue: regex }],
      })
        .limit(limit)
        .lean();
      results.events = events.map((e) => ({
        id: e.eventId,
        title: e.title,
        subtitle: `Venue: ${e.venue} | Date: ${new Date(e.startDate).toLocaleDateString()}`,
        type: 'Campus Event',
        url: `events.html?id=${e.eventId}`,
      }));
      totalMatches += results.events.length;
    }

    return res.status(200).json({
      success: true,
      query: q,
      totalMatches,
      data: results,
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: 'Failed to execute global search.',
      error: err.message,
    });
  }
};

/**
 * Institutional Analytics Dashboard
 * Real MongoDB statistics
 */
exports.getAnalytics = async (req, res) => {
  try {
    const [
      totalStudents,
      activeStudents,
      inactiveStudents,
      studentsByBranch,
      studentsByProgram,
      studentsBySemester,
      totalFaculty,
      activeFaculty,
      facultyByDept,
      totalSubjects,
      totalAttendanceRecords,
      lowAttendanceCount,
      totalExams,
      totalResults,
      totalBacklogs,
      totalAssignments,
      totalProjects,
      totalInternships,
      totalNotices,
      totalNotifications,
      totalDiscussions,
      totalMessages,
      totalBooks,
      availableBookCopies,
      issuedBookLoans,
      overdueBookLoans,
      totalDrives,
      activeDrives,
      totalPlacementApps,
      totalScholarships,
      totalScholarshipApps,
      totalEvents,
      upcomingEvents,
      totalEventRegistrations,
    ] = await Promise.all([
      // Student metrics
      Student.countDocuments(),
      Student.countDocuments({ status: 'ACTIVE' }),
      Student.countDocuments({ status: { $ne: 'ACTIVE' } }),
      Student.aggregate([
        { $group: { _id: '$academicDetails.branchCode', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      Student.aggregate([
        { $group: { _id: '$academicDetails.programCode', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      Student.aggregate([
        { $group: { _id: '$academicDetails.currentSemester', count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),

      // Faculty metrics
      Faculty.countDocuments(),
      Faculty.countDocuments({ status: 'ACTIVE' }),
      Faculty.aggregate([
        { $group: { _id: '$department', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),

      // Academic metrics
      Subject.countDocuments(),
      Attendance.countDocuments(),
      Attendance.countDocuments({ percentage: { $lt: 75 } }),
      Examination.countDocuments(),
      SemesterResult.countDocuments(),
      Backlog.countDocuments({ status: 'PENDING' }),
      Assignment.countDocuments(),
      Project.countDocuments(),
      Internship.countDocuments(),

      // Communication metrics
      Notice.countDocuments(),
      Notification.countDocuments(),
      Discussion.countDocuments(),
      Message.countDocuments(),

      // Campus Services metrics
      LibraryBook.countDocuments(),
      LibraryBook.aggregate([
        { $group: { _id: null, totalAvail: { $sum: '$availableCopies' } } },
      ]).then((r) => r[0]?.totalAvail || 0),
      LibraryTransaction.countDocuments({ status: 'ISSUED' }),
      LibraryTransaction.countDocuments({
        status: 'ISSUED',
        dueDate: { $lt: new Date() },
      }),

      // Placement metrics
      PlacementDrive.countDocuments(),
      PlacementDrive.countDocuments({ status: 'ACTIVE' }),
      PlacementApplication.countDocuments(),

      // Scholarship metrics
      Scholarship.countDocuments(),
      ScholarshipApplication.countDocuments(),

      // Events metrics
      CampusEvent.countDocuments(),
      CampusEvent.countDocuments({ startDate: { $gte: new Date() } }),
      EventRegistration.countDocuments({ status: 'REGISTERED' }),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        students: {
          total: totalStudents,
          active: activeStudents,
          inactive: inactiveStudents,
          byBranch: studentsByBranch.map((b) => ({ branch: b._id || 'Unassigned', count: b.count })),
          byProgram: studentsByProgram.map((p) => ({ program: p._id || 'Unassigned', count: p.count })),
          bySemester: studentsBySemester.map((s) => ({ semester: s._id ? `Sem ${s._id}` : 'Unassigned', count: s.count })),
        },
        faculty: {
          total: totalFaculty,
          active: activeFaculty,
          byDepartment: facultyByDept.map((d) => ({ department: d._id || 'General', count: d.count })),
        },
        academics: {
          subjects: totalSubjects,
          attendanceRecords: totalAttendanceRecords,
          shortageAttendanceCount: lowAttendanceCount,
          examinations: totalExams,
          results: totalResults,
          activeBacklogs: totalBacklogs,
          assignments: totalAssignments,
          projects: totalProjects,
          internships: totalInternships,
        },
        campusServices: {
          library: {
            totalBooks,
            availableCopies: availableBookCopies,
            issuedLoans: issuedBookLoans,
            overdueLoans: overdueBookLoans,
          },
          placements: {
            totalDrives,
            activeDrives,
            totalApplications: totalPlacementApps,
          },
          scholarships: {
            totalSchemes: totalScholarships,
            totalApplications: totalScholarshipApps,
          },
          events: {
            totalEvents,
            upcomingEvents,
            totalRegistrations: totalEventRegistrations,
          },
        },
        communication: {
          notices: totalNotices,
          notifications: totalNotifications,
          discussions: totalDiscussions,
          messages: totalMessages,
        },
      },
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: 'Failed to aggregate institutional analytics.',
      error: err.message,
    });
  }
};

/**
 * Audit Logs Retrieval
 */
exports.getAuditLogs = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 25));
    const skip = (page - 1) * limit;

    const query = {};

    if (req.query.actorUserId) {
      query.actorUserId = req.query.actorUserId.trim();
    }
    if (req.query.actorRole) {
      query.actorRole = req.query.actorRole.trim().toUpperCase();
    }
    if (req.query.module) {
      query.module = req.query.module.trim().toUpperCase();
    }
    if (req.query.action) {
      query.action = req.query.action.trim().toUpperCase();
    }
    if (req.query.entityId) {
      query.entityId = req.query.entityId.trim();
    }
    if (req.query.search) {
      const regex = new RegExp(req.query.search.trim(), 'i');
      query.$or = [
        { logId: regex },
        { description: regex },
        { actorName: regex },
        { entityId: regex },
      ];
    }
    if (req.query.startDate || req.query.endDate) {
      query.createdAt = {};
      if (req.query.startDate) query.createdAt.$gte = new Date(req.query.startDate);
      if (req.query.endDate) query.createdAt.$lte = new Date(req.query.endDate);
    }

    const sortDir = req.query.sort === 'asc' ? 1 : -1;

    const [logs, total] = await Promise.all([
      AuditLog.find(query).sort({ createdAt: sortDir }).skip(skip).limit(limit).lean(),
      AuditLog.countDocuments(query),
    ]);

    return res.status(200).json({
      success: true,
      data: logs,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve audit logs.',
      error: err.message,
    });
  }
};

/**
 * Single Audit Log Details
 */
exports.getAuditLogById = async (req, res) => {
  try {
    const id = req.params.id;
    const log = await AuditLog.findOne({
      $or: [{ logId: id }, ...(mongoose.Types.ObjectId.isValid(id) ? [{ _id: id }] : [])],
    }).lean();

    if (!log) {
      return res.status(404).json({
        success: false,
        message: 'Audit log not found.',
      });
    }

    return res.status(200).json({
      success: true,
      data: log,
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve audit log details.',
      error: err.message,
    });
  }
};

/**
 * System Activity Stream
 */
exports.getSystemActivity = async (req, res) => {
  try {
    const [recentUsers, recentNotices, recentLoans, recentDrives, recentEvents, recentLogs] =
      await Promise.all([
        User.find().sort({ createdAt: -1 }).limit(6).select('-passwordHash').lean(),
        Notice.find().sort({ createdAt: -1 }).limit(5).lean(),
        LibraryTransaction.find().sort({ createdAt: -1 }).limit(5).lean(),
        PlacementDrive.find().sort({ createdAt: -1 }).limit(5).lean(),
        CampusEvent.find().sort({ createdAt: -1 }).limit(5).lean(),
        AuditLog.find().sort({ createdAt: -1 }).limit(8).lean(),
      ]);

    return res.status(200).json({
      success: true,
      data: {
        recentUsers,
        recentNotices,
        recentLoans,
        recentDrives,
        recentEvents,
        recentLogs,
      },
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch system activity feed.',
      error: err.message,
    });
  }
};

/**
 * User Management - List Users
 */
exports.getUsers = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const query = {};
    if (req.query.role) query.role = req.query.role.trim().toUpperCase();
    if (req.query.status) query.status = req.query.status.trim().toUpperCase();
    if (req.query.search) {
      const regex = new RegExp(req.query.search.trim(), 'i');
      query.$or = [{ userId: regex }, { name: regex }, { email: regex }];
    }

    const [users, total] = await Promise.all([
      User.find(query).select('-passwordHash').sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      User.countDocuments(query),
    ]);

    return res.status(200).json({
      success: true,
      data: users,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: 'Failed to list users.',
      error: err.message,
    });
  }
};

/**
 * User Management - Get User Profile + Linkage
 */
exports.getUserById = async (req, res) => {
  try {
    const id = req.params.id;
    const user = await User.findOne({
      $or: [{ userId: id }, ...(mongoose.Types.ObjectId.isValid(id) ? [{ _id: id }] : [])],
    })
      .select('-passwordHash')
      .lean();

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    let profile = null;
    if (user.role === 'STUDENT') {
      profile = await Student.findOne({ userId: user.userId }).lean();
    } else if (user.role === 'TEACHER') {
      profile = await Faculty.findOne({ $or: [{ userId: user.userId }, { email: user.email }] }).lean();
    }

    return res.status(200).json({
      success: true,
      data: {
        user,
        profile,
      },
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve user profile.',
      error: err.message,
    });
  }
};

/**
 * User Management - Update User Status
 */
exports.updateUserStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const validStatuses = ['ACTIVE', 'INACTIVE', 'SUSPENDED', 'GRADUATED', 'TRANSFERRED'];

    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Must be one of: ${validStatuses.join(', ')}`,
      });
    }

    const id = req.params.id;
    const user = await User.findOne({
      $or: [{ userId: id }, ...(mongoose.Types.ObjectId.isValid(id) ? [{ _id: id }] : [])],
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    if (user.role === 'OWNER' && user.userId === req.user?.userId && status !== 'ACTIVE') {
      return res.status(400).json({
        success: false,
        message: 'Cannot deactivate or suspend your own Owner account.',
      });
    }

    const previousStatus = user.status;
    user.status = status;
    await user.save();

    await logAction({
      req,
      action: 'STATUS_CHANGE',
      module: 'USERS',
      entityType: 'User',
      entityId: user.userId,
      description: `User ${user.userId} (${user.name}) status changed from ${previousStatus} to ${status}`,
      metadata: { previousStatus, newStatus: status, userId: user.userId },
    });

    return res.status(200).json({
      success: true,
      message: `User status successfully changed to ${status}.`,
      data: {
        userId: user.userId,
        name: user.name,
        status: user.status,
      },
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: 'Failed to update user status.',
      error: err.message,
    });
  }
};

/**
 * User Management - Reset Password
 */
exports.resetUserPassword = async (req, res) => {
  try {
    const id = req.params.id;
    const { newPassword } = req.body;

    const passwordToSet = newPassword || `Kist@${Math.floor(100000 + Math.random() * 900000)}`;

    if (passwordToSet.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters long (at least 6 characters).',
      });
    }

    let user = null;
    if (mongoose.connection.readyState === 1) {
      user = await User.findOne({
        $or: [{ userId: id }, ...(mongoose.Types.ObjectId.isValid(id) ? [{ _id: id }] : [])],
      }).select('+passwordHash');
    } else {
      const authCtrl = require('./authController');
      const memUsers = await authCtrl.getInMemoryUsers();
      user = memUsers.find((u) => u.userId === id || (mongoose.Types.ObjectId.isValid(id) && String(u._id) === id));
    }

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    const salt = await bcrypt.genSalt(12);
    user.passwordHash = await bcrypt.hash(passwordToSet, salt);
    user.passwordChangedAt = new Date();
    user.mustChangePassword = true;

    if (mongoose.connection.readyState === 1) {
      await user.save();
    }

    // Invalidate user active sessions
    const { invalidateUserSessions } = require('../middleware/auth');
    if (invalidateUserSessions) {
      invalidateUserSessions(user.userId);
    }

    try {
      await logAction({
        req,
        action: 'PASSWORD_RESET',
        module: 'USERS',
        entityType: 'User',
        entityId: user.userId,
        description: `Administrative password reset executed for user ${user.userId}`,
        metadata: { userId: user.userId, userRole: user.role },
      });
    } catch (_) {}

    return res.status(200).json({
      success: true,
      message: 'Password successfully reset.',
      data: {
        userId: user.userId,
        temporaryPassword: passwordToSet,
      },
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: 'Failed to reset user password.',
      error: err.message,
    });
  }
};

/**
 * CSV Export for Institutional Datasets
 */
exports.exportDataset = async (req, res) => {
  try {
    const dataset = (req.params.dataset || '').toLowerCase();
    let records = [];
    let filename = `kist-${dataset}-${Date.now()}.csv`;
    let headers = [];

    switch (dataset) {
      case 'students': {
        records = await Student.find().lean();
        headers = ['Student ID', 'Full Name', 'Email', 'Phone', 'Reg Number', 'Branch', 'Semester', 'Status'];
        records = records.map((s) => [
          s.studentId,
          `"${(s.personalDetails?.fullName || '').replace(/"/g, '""')}"`,
          s.personalDetails?.primaryEmail || '',
          s.personalDetails?.primaryPhone || '',
          s.universityRegistrationNumber || '',
          s.academicDetails?.branchCode || '',
          s.academicDetails?.currentSemester || '',
          s.status || 'ACTIVE',
        ]);
        break;
      }
      case 'faculty': {
        records = await Faculty.find().lean();
        headers = ['Faculty ID', 'Name', 'Email', 'Phone', 'Department', 'Designation', 'Status'];
        records = records.map((f) => [
          f.facultyId,
          `"${(f.name || '').replace(/"/g, '""')}"`,
          f.email || '',
          f.phone || '',
          f.department || '',
          f.designation || '',
          f.status || 'ACTIVE',
        ]);
        break;
      }
      case 'attendance': {
        records = await Attendance.find().limit(1000).lean();
        headers = ['Attendance ID', 'Student ID', 'Subject Code', 'Total Classes', 'Attended', 'Percentage'];
        records = records.map((a) => [
          a.attendanceId || a._id,
          a.studentId,
          a.subjectCode,
          a.totalClasses || 0,
          a.attendedClasses || 0,
          a.percentage || 0,
        ]);
        break;
      }
      case 'results': {
        records = await SemesterResult.find().limit(1000).lean();
        headers = ['Result ID', 'Student ID', 'Semester', 'SGPA', 'CGPA', 'Status'];
        records = records.map((r) => [
          r.resultId || r._id,
          r.studentId,
          r.semesterNumber || '',
          r.sgpa || 0,
          r.cgpa || 0,
          r.resultStatus || 'PASSED',
        ]);
        break;
      }
      case 'library': {
        records = await LibraryTransaction.find().lean();
        headers = ['Transaction ID', 'Book ID', 'Student ID', 'Issue Date', 'Due Date', 'Status', 'Fine Amount'];
        records = records.map((t) => [
          t.transactionId,
          t.bookId,
          t.studentId,
          new Date(t.issueDate).toLocaleDateString(),
          new Date(t.dueDate).toLocaleDateString(),
          t.status,
          t.fineAmount || 0,
        ]);
        break;
      }
      case 'placements': {
        records = await PlacementApplication.find().populate('drive').lean();
        headers = ['Application ID', 'Drive ID', 'Company', 'Student ID', 'Status', 'Applied At'];
        records = records.map((p) => [
          p.applicationId,
          p.driveId,
          `"${(p.drive?.company || '').replace(/"/g, '""')}"`,
          p.studentId,
          p.status,
          new Date(p.appliedAt).toLocaleDateString(),
        ]);
        break;
      }
      case 'scholarships': {
        records = await ScholarshipApplication.find().populate('scholarship').lean();
        headers = ['Application ID', 'Scholarship ID', 'Scheme Name', 'Student ID', 'Status', 'Submitted At'];
        records = records.map((s) => [
          s.applicationId,
          s.scholarshipId,
          `"${(s.scholarship?.name || '').replace(/"/g, '""')}"`,
          s.studentId,
          s.status,
          new Date(s.submittedAt).toLocaleDateString(),
        ]);
        break;
      }
      case 'events': {
        records = await EventRegistration.find().populate('event').lean();
        headers = ['Registration ID', 'Event ID', 'Event Title', 'User ID', 'Role', 'Status', 'Registered At'];
        records = records.map((e) => [
          e.registrationId,
          e.eventId,
          `"${(e.event?.title || '').replace(/"/g, '""')}"`,
          e.userId,
          e.userRole,
          e.status,
          new Date(e.registeredAt).toLocaleDateString(),
        ]);
        break;
      }
      case 'audit-logs': {
        records = await AuditLog.find().sort({ createdAt: -1 }).limit(1000).lean();
        headers = ['Log ID', 'Actor User ID', 'Actor Role', 'Action', 'Module', 'Description', 'Timestamp'];
        records = records.map((l) => [
          l.logId,
          l.actorUserId,
          l.actorRole,
          l.action,
          l.module,
          `"${(l.description || '').replace(/"/g, '""')}"`,
          new Date(l.createdAt).toISOString(),
        ]);
        break;
      }
      default:
        return res.status(400).json({
          success: false,
          message: `Unknown dataset '${dataset}'. Supported: students, faculty, attendance, results, library, placements, scholarships, events, audit-logs`,
        });
    }

    const csvLines = [headers.join(',')];
    for (const row of records) {
      csvLines.push(row.join(','));
    }
    const csvContent = csvLines.join('\n');

    await logAction({
      req,
      action: 'EXPORT',
      module: 'EXPORT',
      entityType: dataset,
      description: `Owner exported ${records.length} records for dataset ${dataset}`,
      metadata: { dataset, recordCount: records.length },
    });

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.status(200).send(csvContent);
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: 'Failed to generate dataset export.',
      error: err.message,
    });
  }
};

/**
 * System Health
 */
exports.getSystemHealth = async (req, res) => {
  try {
    const mongoStatusMap = {
      0: 'disconnected',
      1: 'connected',
      2: 'connecting',
      3: 'disconnecting',
    };

    const readyState = mongoose.connection.readyState;
    const isDbConnected = readyState === 1;

    const health = {
      status: isDbConnected ? 'healthy' : 'degraded',
      backend: 'operational',
      database: {
        status: isDbConnected ? 'connected' : 'disconnected',
        readyState,
        stateName: mongoStatusMap[readyState] || 'unknown',
      },
      uptimeSeconds: Math.floor(process.uptime()),
      environment: process.env.NODE_ENV || 'production',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
    };

    return res.status(200).json({
      success: true,
      data: health,
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: 'Failed to inspect system health.',
      error: err.message,
    });
  }
};

/**
 * Settings Get and Update
 */
let institutionalSettings = {
  institutionName: 'Konark Institute of Science and Technology (KIST)',
  institutionCode: 'KIST-BBSR',
  affiliation: 'Biju Patnaik University of Technology (BPUT), Odisha',
  accreditation: 'AICTE Approved, NAAC Accredited',
  contactEmail: 'contact@kist.ac.in',
  contactPhone: '+91-674-2550123',
  address: 'Post: Jatni, District: Khurda, Bhubaneswar, Odisha, 752050',
  academicSession: '2026-2027',
  libraryRules: {
    studentLoanDays: 14,
    facultyLoanDays: 30,
    dailyFine: 2,
    maxStudentBooks: 3,
    maxFacultyBooks: 5,
  },
  notifications: {
    emailAlerts: true,
    pushAlerts: true,
    maintenanceMode: false,
  },
};

exports.getSettings = async (req, res) => {
  return res.status(200).json({
    success: true,
    data: institutionalSettings,
  });
};

exports.updateSettings = async (req, res) => {
  try {
    const updates = req.body;
    if (!updates || typeof updates !== 'object') {
      return res.status(400).json({ success: false, message: 'Invalid settings body' });
    }

    institutionalSettings = {
      ...institutionalSettings,
      ...updates,
      libraryRules: {
        ...institutionalSettings.libraryRules,
        ...(updates.libraryRules || {}),
      },
      notifications: {
        ...institutionalSettings.notifications,
        ...(updates.notifications || {}),
      },
    };

    await logAction({
      req,
      action: 'CONFIG_CHANGE',
      module: 'SETTINGS',
      description: 'Owner updated institutional system settings',
      metadata: updates,
    });

    return res.status(200).json({
      success: true,
      message: 'Institutional settings successfully updated.',
      data: institutionalSettings,
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: 'Failed to update settings.',
      error: err.message,
    });
  }
};
