const mongoose = require('mongoose');
const Notice = require('../models/Notice');
const Program = require('../models/Program');
const Branch = require('../models/Branch');
const Semester = require('../models/Semester');
const AcademicYear = require('../models/AcademicYear');
const Student = require('../models/Student');
const Faculty = require('../models/Faculty');
const User = require('../models/User');
const { validateNoticeInput } = require('../validators/noticeValidator');
const {
  saveNoticeAttachmentFile,
  getNoticeStorageFilePath,
  isFirebaseConfigured,
  getStorageBucket,
} = require('../services/storageService');
const fs = require('fs');
const NoticeRead = require('../models/NoticeRead');
const { createNotificationsForNotice } = require('../services/notificationService');

/**
 * Helper to dynamically synchronize expired notices in database.
 */
async function syncExpiredNotices() {
  try {
    const now = new Date();
    await Notice.updateMany(
      {
        status: { $in: ['PUBLISHED', 'SCHEDULED'] },
        expiryAt: { $ne: null, $lt: now },
      },
      {
        $set: { status: 'EXPIRED' },
      }
    );
  } catch (err) {
    console.error('Error syncing expired notices:', err.message);
  }
}

/**
 * Helper: Resolve logged-in student from req.user JWT
 */
async function resolveStudent(user) {
  if (!user) return null;
  const student = await Student.findOne({
    $or: [
      { userId: user.userId },
      { studentId: user.userId },
      { email: (user.email || '').toLowerCase() },
    ],
  });
  if (!student) return null;

  // Auto-resolve references if missing on student record
  if (!student.programId && student.program) {
    const prog = await Program.findOne({
      $or: [{ name: student.program }, { programCode: student.program }],
    });
    if (prog) student.programId = prog._id;
  }
  if (!student.branchId && student.branch) {
    const br = await Branch.findOne({
      $or: [{ name: student.branch }, { branchCode: student.branch }],
    });
    if (br) student.branchId = br._id;
  }
  if (!student.semesterId && (student.currentSemester || student.semester)) {
    const semNum = student.currentSemester || student.semester;
    const sem = await Semester.findOne({ semesterNumber: semNum });
    if (sem) student.semesterId = sem._id;
  }
  return student;
}

/**
 * Helper: Resolve logged-in faculty from req.user JWT
 */
async function resolveFaculty(user) {
  if (!user) return null;
  const faculty = await Faculty.findOne({
    $or: [
      { userId: user.userId },
      { facultyId: user.userId },
      { email: (user.email || '').toLowerCase() },
    ],
  });
  if (!faculty) return null;

  if (!faculty.branchId && faculty.branch) {
    const br = await Branch.findOne({
      $or: [{ name: faculty.branch }, { branchCode: faculty.branch }],
    });
    if (br) faculty.branchId = br._id;
  }
  return faculty;
}

/**
 * Helper: Determine if a notice is strictly applicable to a user based on audience targets
 */
function isNoticeApplicableToUser(notice, user, student, faculty) {
  if (!user) return false;
  if (user.role === 'OWNER') return true;

  const now = new Date();
  if (notice.status && notice.status !== 'PUBLISHED') return false;
  if (notice.publishAt && new Date(notice.publishAt) > now) return false;
  if (notice.expiryAt && new Date(notice.expiryAt) <= now) return false;

  const targetType = notice.targetType || 'ALL';

  if (user.role === 'STUDENT') {
    if (targetType === 'FACULTY' || targetType === 'FACULTY_SPECIFIC') return false;
    if (targetType === 'ALL' || targetType === 'STUDENTS') return true;

    if (!student) return false;

    if (targetType === 'STUDENT_SPECIFIC') {
      const targetStuId = (notice.targetStudentId && notice.targetStudentId._id)
        ? notice.targetStudentId._id.toString()
        : (notice.targetStudentId ? notice.targetStudentId.toString() : '');
      const sId = student._id ? student._id.toString() : '';
      const sCode = student.studentId ? student.studentId.toString() : '';
      const sUser = student.userId ? student.userId.toString() : '';
      return targetStuId === sId || targetStuId === sCode || targetStuId === sUser;
    }

    if (targetType === 'PROGRAM') {
      const progId = (notice.targetProgramId && notice.targetProgramId._id)
        ? notice.targetProgramId._id.toString()
        : (notice.targetProgramId ? notice.targetProgramId.toString() : '');
      const stuProgId = student.programId ? student.programId.toString() : '';
      return Boolean(progId && stuProgId && progId === stuProgId);
    }

    if (targetType === 'BRANCH') {
      const brId = (notice.targetBranchId && notice.targetBranchId._id)
        ? notice.targetBranchId._id.toString()
        : (notice.targetBranchId ? notice.targetBranchId.toString() : '');
      const stuBrId = student.branchId ? student.branchId.toString() : '';
      return Boolean(brId && stuBrId && brId === stuBrId);
    }

    if (targetType === 'ACADEMIC_YEAR') {
      const ayId = (notice.targetAcademicYearId && notice.targetAcademicYearId._id)
        ? notice.targetAcademicYearId._id.toString()
        : (notice.targetAcademicYearId ? notice.targetAcademicYearId.toString() : '');
      const stuAyId = student.academicYearId ? student.academicYearId.toString() : '';
      return Boolean(ayId && stuAyId && ayId === stuAyId);
    }

    if (targetType === 'SEMESTER') {
      const semId = (notice.targetSemesterId && notice.targetSemesterId._id)
        ? notice.targetSemesterId._id.toString()
        : (notice.targetSemesterId ? notice.targetSemesterId.toString() : '');
      const stuSemId = student.semesterId ? student.semesterId.toString() : '';
      return Boolean(semId && stuSemId && semId === stuSemId);
    }

    if (targetType === 'SECTION') {
      const sec = (notice.targetSection || '').trim().toUpperCase();
      const stuSec = (student.section || '').trim().toUpperCase();
      return Boolean(sec && stuSec && sec === stuSec);
    }

    return false;
  }

  if (user.role === 'FACULTY') {
    if (targetType === 'STUDENTS' || targetType === 'STUDENT_SPECIFIC') return false;
    if (targetType === 'PROGRAM' || targetType === 'BRANCH' || targetType === 'SEMESTER' || targetType === 'SECTION') return false;
    if (targetType === 'ALL' || targetType === 'FACULTY') return true;

    if (!faculty) return false;

    if (targetType === 'FACULTY_SPECIFIC') {
      const targetFacId = (notice.targetFacultyId && notice.targetFacultyId._id)
        ? notice.targetFacultyId._id.toString()
        : (notice.targetFacultyId ? notice.targetFacultyId.toString() : '');
      const fId = faculty._id ? faculty._id.toString() : '';
      const fCode = faculty.facultyId ? faculty.facultyId.toString() : '';
      const fUser = faculty.userId ? faculty.userId.toString() : '';
      return targetFacId === fId || targetFacId === fCode || targetFacId === fUser;
    }

    return false;
  }

  return false;
}

/**
 * Helper: Build audience MongoDB query for student or faculty
 */
async function buildUserAudienceQuery(user, resolvedStudent = null, resolvedFaculty = null) {
  const now = new Date();
  const baseActive = {
    status: 'PUBLISHED',
    publishAt: { $lte: now },
    $or: [{ expiryAt: null }, { expiryAt: { $gt: now } }],
  };

  if (user.role === 'OWNER') {
    return { ...baseActive };
  }

  if (user.role === 'STUDENT') {
    const student = resolvedStudent || (await resolveStudent(user));
    const audienceConditions = [
      { targetType: 'ALL' },
      { targetType: 'STUDENTS' },
    ];

    if (student) {
      if (student._id) {
        audienceConditions.push({
          targetType: 'STUDENT_SPECIFIC',
          targetStudentId: student._id,
        });
      }
      if (student.studentId) {
        audienceConditions.push({
          targetType: 'STUDENT_SPECIFIC',
          targetStudentId: student.studentId,
        });
      }
      if (student.programId) {
        audienceConditions.push({
          targetType: 'PROGRAM',
          targetProgramId: student.programId,
        });
      }
      if (student.branchId) {
        audienceConditions.push({
          targetType: 'BRANCH',
          targetBranchId: student.branchId,
        });
      }
      if (student.academicYearId) {
        audienceConditions.push({
          targetType: 'ACADEMIC_YEAR',
          targetAcademicYearId: student.academicYearId,
        });
      }
      if (student.semesterId) {
        audienceConditions.push({
          targetType: 'SEMESTER',
          targetSemesterId: student.semesterId,
        });
      }
      if (student.section) {
        audienceConditions.push({
          targetType: 'SECTION',
          targetSection: new RegExp(`^${student.section.trim()}$`, 'i'),
        });
      }
    }

    return {
      ...baseActive,
      $and: [
        { $or: audienceConditions },
        { targetType: { $nin: ['FACULTY', 'FACULTY_SPECIFIC'] } },
      ],
    };
  }

  if (user.role === 'FACULTY') {
    const faculty = resolvedFaculty || (await resolveFaculty(user));
    const audienceConditions = [
      { targetType: 'ALL' },
      { targetType: 'FACULTY' },
    ];

    if (faculty) {
      if (faculty._id) {
        audienceConditions.push({
          targetType: 'FACULTY_SPECIFIC',
          targetFacultyId: faculty._id,
        });
      }
      if (faculty.facultyId) {
        audienceConditions.push({
          targetType: 'FACULTY_SPECIFIC',
          targetFacultyId: faculty.facultyId,
        });
      }
    }

    return {
      ...baseActive,
      $and: [
        { $or: audienceConditions },
        { targetType: { $nin: ['STUDENTS', 'STUDENT_SPECIFIC', 'PROGRAM', 'BRANCH', 'SEMESTER', 'SECTION'] } },
      ],
    };
  }

  return { _id: null };
}

/**
 * POST /api/notices
 * Create a new notice (Owner / Admin only)
 */
async function createNotice(req, res) {
  try {
    if (!req.user || req.user.role !== 'OWNER') {
      return res.status(403).json({
        success: false,
        message: 'Access denied: Only OWNER can create institutional notices.',
      });
    }

    const validation = validateNoticeInput(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.errors[0],
        errors: validation.errors,
      });
    }

    const {
      title,
      summary,
      content,
      noticeType,
      targetType,
      targetProgramId,
      targetBranchId,
      targetAcademicYearId,
      targetSemesterId,
      targetSection,
      targetStudentId,
      targetFacultyId,
      publishAt,
      expiryAt,
      priority,
      status,
      action,
      fileName,
      fileData,
      mimeType,
      fileSize,
    } = req.body;

    // Verify academic targets if provided
    if (targetType === 'PROGRAM') {
      const prog = await Program.findById(targetProgramId);
      if (!prog) {
        return res.status(400).json({
          success: false,
          message: 'The selected target Program does not exist.',
        });
      }
    } else if (targetType === 'BRANCH') {
      const br = await Branch.findById(targetBranchId);
      if (!br) {
        return res.status(400).json({
          success: false,
          message: 'The selected target Branch does not exist.',
        });
      }
    } else if (targetType === 'SEMESTER') {
      const sem = await Semester.findById(targetSemesterId);
      if (!sem) {
        return res.status(400).json({
          success: false,
          message: 'The selected target Semester does not exist.',
        });
      }
    } else if (targetType === 'STUDENT_SPECIFIC') {
      const stu = await Student.findById(targetStudentId);
      if (!stu) {
        return res.status(400).json({
          success: false,
          message: 'The selected target Student does not exist.',
        });
      }
    } else if (targetType === 'FACULTY_SPECIFIC') {
      const fac = await Faculty.findById(targetFacultyId);
      if (!fac) {
        return res.status(400).json({
          success: false,
          message: 'The selected target Faculty does not exist.',
        });
      }
    }

    // Process attachment if provided
    let attachmentData = {
      attachmentReference: '',
      fileName: '',
      fileUrl: '',
      fileSize: 0,
      mimeType: '',
    };

    if (fileName && (fileData || req.body.attachmentReference)) {
      if (fileData) {
        const attachResult = await saveNoticeAttachmentFile({
          fileName,
          fileData,
          mimeType,
          fileSize,
        });

        if (!attachResult.success) {
          return res.status(400).json({
            success: false,
            message: attachResult.errors[0],
            errors: attachResult.errors,
          });
        }

        attachmentData = {
          attachmentReference: attachResult.storageReference,
          storageProvider: attachResult.storageProvider || 'local',
          storagePath: attachResult.storagePath || (attachResult.storageReference ? `notices/${attachResult.storageReference}` : ''),
          fileName: attachResult.fileName,
          fileUrl: attachResult.fileUrl,
          fileSize: attachResult.fileSize,
          mimeType: attachResult.mimeType,
        };
      } else if (req.body.attachmentReference) {
        attachmentData.attachmentReference = req.body.attachmentReference;
        attachmentData.fileName = fileName;
        attachmentData.fileUrl = `/api/notices/download/${req.body.attachmentReference}`;
      }
    }

    // Determine status and timestamps
    let finalStatus = status || 'DRAFT';
    let finalPublishAt = publishAt ? new Date(publishAt) : null;
    let finalExpiryAt = expiryAt ? new Date(expiryAt) : null;
    let publishedBy = null;

    if (action === 'PUBLISH_NOW' || finalStatus === 'PUBLISHED') {
      finalStatus = 'PUBLISHED';
      finalPublishAt = finalPublishAt || new Date();
      publishedBy = req.user.id || req.user._id;
    } else if (action === 'SCHEDULE' || finalStatus === 'SCHEDULED') {
      finalStatus = 'SCHEDULED';
      finalPublishAt = finalPublishAt || new Date();
    } else if (action === 'DRAFT' || finalStatus === 'DRAFT') {
      finalStatus = 'DRAFT';
    }

    // Check if notice has expired immediately
    if (finalExpiryAt && new Date() > finalExpiryAt && finalStatus === 'PUBLISHED') {
      finalStatus = 'EXPIRED';
    }

    const notice = new Notice({
      title: title.trim(),
      summary: summary ? summary.trim() : '',
      content: content.trim(),
      noticeType,
      targetType,
      targetProgramId: targetProgramId || null,
      targetBranchId: targetBranchId || null,
      targetAcademicYearId: targetAcademicYearId || null,
      targetSemesterId: targetSemesterId || null,
      targetSection: targetSection ? targetSection.trim() : '',
      targetStudentId: targetStudentId || null,
      targetFacultyId: targetFacultyId || null,
      attachmentReference: attachmentData.attachmentReference,
      fileName: attachmentData.fileName,
      fileUrl: attachmentData.fileUrl,
      fileSize: attachmentData.fileSize,
      mimeType: attachmentData.mimeType,
      publishedBy,
      createdBy: req.user.id || req.user._id,
      publishAt: finalPublishAt,
      expiryAt: finalExpiryAt,
      priority: priority || 'NORMAL',
      status: finalStatus,
    });

    await notice.save();

    if (finalStatus === 'PUBLISHED') {
      try {
        await createNotificationsForNotice(notice);
      } catch (notifErr) {
        console.error('Error creating notifications for new notice:', notifErr.message);
      }
    }

    const populated = await Notice.findById(notice._id)
      .populate('targetProgramId', 'name programCode')
      .populate('targetBranchId', 'name branchCode')
      .populate('targetSemesterId', 'semesterNumber name')
      .populate('targetStudentId', 'studentId firstName lastName')
      .populate('targetFacultyId', 'facultyId firstName lastName name')
      .populate('createdBy', 'name email userId role')
      .populate('publishedBy', 'name email userId role');

    return res.status(201).json({
      success: true,
      message: 'Notice created successfully.',
      data: populated,
    });
  } catch (error) {
    console.error('Error creating notice:', error);
    return res.status(500).json({
      success: false,
      message: 'An error occurred while creating notice.',
    });
  }
}

/**
 * GET /api/notices
 * List notices with search and filtering
 */
async function getNotices(req, res) {
  try {
    await syncExpiredNotices();

    const {
      search,
      noticeType,
      priority,
      status,
      targetType,
      programId,
      branchId,
      semesterId,
      page = 1,
      limit = 20,
    } = req.query;

    const query = {};

    if (search && search.trim()) {
      const term = search.trim();
      query.$or = [
        { title: { $regex: term, $options: 'i' } },
        { content: { $regex: term, $options: 'i' } },
        { summary: { $regex: term, $options: 'i' } },
        { noticeId: { $regex: term, $options: 'i' } },
      ];
    }

    if (noticeType) {
      query.noticeType = noticeType;
    }

    if (priority) {
      query.priority = priority;
    }

    if (status) {
      query.status = status;
    }

    if (targetType) {
      query.targetType = targetType;
    }

    if (programId) {
      query.targetProgramId = programId;
    }

    if (branchId) {
      query.targetBranchId = branchId;
    }

    if (semesterId) {
      query.targetSemesterId = semesterId;
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const skip = (pageNum - 1) * limitNum;

    const total = await Notice.countDocuments(query);
    const notices = await Notice.find(query)
      .populate('targetProgramId', 'name programCode')
      .populate('targetBranchId', 'name branchCode')
      .populate('targetSemesterId', 'semesterNumber name')
      .populate('targetStudentId', 'studentId firstName lastName')
      .populate('targetFacultyId', 'facultyId firstName lastName name')
      .populate('createdBy', 'name email userId role')
      .populate('publishedBy', 'name email userId role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum);

    return res.status(200).json({
      success: true,
      count: notices.length,
      total,
      page: pageNum,
      totalPages: Math.ceil(total / limitNum) || 1,
      data: notices,
    });
  } catch (error) {
    console.error('Error fetching notices:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve notices.',
    });
  }
}

/**
 * GET /api/notices/owner
 * Owner Notice Dashboard API
 */
async function getOwnerNotices(req, res) {
  try {
    await syncExpiredNotices();

    const [
      totalCount,
      publishedCount,
      scheduledCount,
      draftCount,
      expiredCount,
      archivedCount,
    ] = await Promise.all([
      Notice.countDocuments(),
      Notice.countDocuments({ status: 'PUBLISHED' }),
      Notice.countDocuments({ status: 'SCHEDULED' }),
      Notice.countDocuments({ status: 'DRAFT' }),
      Notice.countDocuments({ status: 'EXPIRED' }),
      Notice.countDocuments({ status: 'ARCHIVED' }),
    ]);

    const recentNotices = await Notice.find()
      .populate('targetProgramId', 'name programCode')
      .populate('targetBranchId', 'name branchCode')
      .populate('targetSemesterId', 'semesterNumber name')
      .populate('createdBy', 'name email userId role')
      .populate('publishedBy', 'name email userId role')
      .sort({ createdAt: -1 })
      .limit(10);

    return res.status(200).json({
      success: true,
      metrics: {
        total: totalCount,
        published: publishedCount,
        scheduled: scheduledCount,
        draft: draftCount,
        expired: expiredCount,
        archived: archivedCount,
      },
      recentNotices,
    });
  } catch (error) {
    console.error('Error fetching owner notice overview:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve owner notice overview.',
    });
  }
}

/**
 * GET /api/notices/stats
 * Basic notice metrics for dashboard
 */
async function getNoticeStats(req, res) {
  try {
    await syncExpiredNotices();

    const [total, published, scheduled, expired, draft, archived] = await Promise.all([
      Notice.countDocuments(),
      Notice.countDocuments({ status: 'PUBLISHED' }),
      Notice.countDocuments({ status: 'SCHEDULED' }),
      Notice.countDocuments({ status: 'EXPIRED' }),
      Notice.countDocuments({ status: 'DRAFT' }),
      Notice.countDocuments({ status: 'ARCHIVED' }),
    ]);

    return res.status(200).json({
      success: true,
      stats: {
        total,
        published,
        scheduled,
        expired,
        draft,
        archived,
      },
    });
  } catch (error) {
    console.error('Error fetching notice stats:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve notice statistics.',
    });
  }
}

/**
 * GET /api/notices/:id
 * Retrieve notice details by ID or noticeId
 */
async function getNoticeById(req, res) {
  try {
    await syncExpiredNotices();

    const { id } = req.params;
    let notice = null;

    if (mongoose.Types.ObjectId.isValid(id)) {
      notice = await Notice.findById(id);
    }

    if (!notice) {
      notice = await Notice.findOne({ noticeId: id.toUpperCase() });
    }

    if (!notice) {
      return res.status(404).json({
        success: false,
        message: 'Notice not found.',
      });
    }

    // Dynamic expiry verification
    if (
      notice.status === 'PUBLISHED' &&
      notice.expiryAt &&
      new Date() > new Date(notice.expiryAt)
    ) {
      notice.status = 'EXPIRED';
      await notice.save();
    }

    // Audience and authorization verification for non-owners
    if (req.user && req.user.role !== 'OWNER') {
      let student = null;
      let faculty = null;
      if (req.user.role === 'STUDENT') {
        student = await resolveStudent(req.user);
      } else if (req.user.role === 'FACULTY') {
        faculty = await resolveFaculty(req.user);
      }

      const isAllowed = isNoticeApplicableToUser(notice, req.user, student, faculty);
      if (!isAllowed) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: You are not authorized to view this notice.',
        });
      }
    }

    // Automatically mark as read when opened by an authenticated user
    let isRead = false;
    let readAt = null;
    if (req.user) {
      const userIdentifier = req.user.userId || req.user.id;
      if (userIdentifier) {
        const readDoc = await NoticeRead.findOneAndUpdate(
          { noticeId: notice._id, userId: userIdentifier },
          { $setOnInsert: { readAt: new Date() } },
          { upsert: true, new: true }
        );
        isRead = true;
        readAt = readDoc.readAt;
      }
    }

    const populated = await Notice.findById(notice._id)
      .populate('targetProgramId', 'name programCode')
      .populate('targetBranchId', 'name branchCode')
      .populate('targetAcademicYearId', 'yearLabel yearCode')
      .populate('targetSemesterId', 'semesterNumber name')
      .populate('targetStudentId', 'studentId firstName lastName email')
      .populate('targetFacultyId', 'facultyId firstName lastName name email')
      .populate('createdBy', 'name email userId role')
      .populate('publishedBy', 'name email userId role')
      .populate('updatedBy', 'name email userId role')
      .lean();

    populated.isRead = isRead;
    populated.readAt = readAt;

    return res.status(200).json({
      success: true,
      data: populated,
    });
  } catch (error) {
    console.error('Error fetching notice details:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve notice details.',
    });
  }
}

/**
 * GET /api/notices/my
 * Retrieve all active notices applicable to the authenticated user (Student or Faculty)
 */
async function getMyNotices(req, res) {
  try {
    await syncExpiredNotices();

    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }

    const {
      search,
      noticeType,
      priority,
      readStatus,
      unreadOnly,
      page = 1,
      limit = 20,
    } = req.query;

    const baseQuery = await buildUserAudienceQuery(req.user);
    const query = { ...baseQuery };

    if (search && search.trim()) {
      const term = search.trim();
      const searchCondition = {
        $or: [
          { title: { $regex: term, $options: 'i' } },
          { content: { $regex: term, $options: 'i' } },
          { summary: { $regex: term, $options: 'i' } },
          { noticeId: { $regex: term, $options: 'i' } },
        ],
      };
      if (query.$and) {
        query.$and.push(searchCondition);
      } else {
        query.$and = [searchCondition];
      }
    }

    if (noticeType) {
      query.noticeType = noticeType;
    }

    if (priority) {
      query.priority = priority;
    }

    // Resolve read status
    const userIds = [req.user.userId, req.user.id].filter(Boolean);
    const readDocs = await NoticeRead.find({ userId: { $in: userIds } });
    const readMap = new Map();
    readDocs.forEach(r => readMap.set(r.noticeId.toString(), r.readAt));

    if (readStatus === 'READ') {
      const readNoticeIds = Array.from(readMap.keys());
      query._id = { $in: readNoticeIds };
    } else if (readStatus === 'UNREAD' || unreadOnly === 'true' || unreadOnly === true) {
      const readNoticeIds = Array.from(readMap.keys());
      query._id = { $nin: readNoticeIds };
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const skip = (pageNum - 1) * limitNum;

    const total = await Notice.countDocuments(query);
    const notices = await Notice.find(query)
      .populate('targetProgramId', 'name programCode')
      .populate('targetBranchId', 'name branchCode')
      .populate('targetSemesterId', 'semesterNumber name')
      .populate('targetStudentId', 'studentId firstName lastName')
      .populate('targetFacultyId', 'facultyId firstName lastName name')
      .populate('createdBy', 'name email userId role')
      .populate('publishedBy', 'name email userId role')
      .sort({ priority: -1, publishAt: -1, createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean();

    const noticesWithRead = notices.map(n => {
      const idStr = n._id.toString();
      return {
        ...n,
        isRead: readMap.has(idStr),
        readAt: readMap.get(idStr) || null,
      };
    });

    // Calculate unread count across all user audience notices
    const allAudienceNotices = await Notice.find(baseQuery).select('_id').lean();
    let totalUnreadCount = 0;
    allAudienceNotices.forEach(n => {
      if (!readMap.has(n._id.toString())) {
        totalUnreadCount++;
      }
    });

    return res.status(200).json({
      success: true,
      count: noticesWithRead.length,
      total,
      unreadCount: totalUnreadCount,
      page: pageNum,
      totalPages: Math.ceil(total / limitNum) || 1,
      data: noticesWithRead,
    });
  } catch (error) {
    console.error('Error fetching applicable notices:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve notices.',
    });
  }
}

/**
 * GET /api/notices/unread-count
 * Return unread notice count for logged-in user
 */
async function getUnreadNoticeCount(req, res) {
  try {
    await syncExpiredNotices();

    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }

    const baseQuery = await buildUserAudienceQuery(req.user);
    const audienceNotices = await Notice.find(baseQuery).select('_id').lean();

    const userIds = [req.user.userId, req.user.id].filter(Boolean);
    const readDocs = await NoticeRead.find({ userId: { $in: userIds } }).select('noticeId').lean();
    const readSet = new Set(readDocs.map(r => r.noticeId.toString()));

    let unreadCount = 0;
    audienceNotices.forEach(n => {
      if (!readSet.has(n._id.toString())) {
        unreadCount++;
      }
    });

    return res.status(200).json({
      success: true,
      unreadCount,
    });
  } catch (error) {
    console.error('Error counting unread notices:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to calculate unread notices count.',
    });
  }
}

/**
 * POST /api/notices/:id/read
 * Mark notice as read for authenticated user
 */
async function markNoticeAsRead(req, res) {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }

    const { id } = req.params;
    let notice = null;

    if (mongoose.Types.ObjectId.isValid(id)) {
      notice = await Notice.findById(id);
    }
    if (!notice) {
      notice = await Notice.findOne({ noticeId: id.toUpperCase() });
    }
    if (!notice) {
      return res.status(404).json({
        success: false,
        message: 'Notice not found.',
      });
    }

    // Dynamic expiry verification
    if (
      notice.status === 'PUBLISHED' &&
      notice.expiryAt &&
      new Date() > new Date(notice.expiryAt)
    ) {
      notice.status = 'EXPIRED';
      await notice.save();
    }

    // Non-owner audience authorization check
    if (req.user.role !== 'OWNER') {
      let student = null;
      let faculty = null;
      if (req.user.role === 'STUDENT') {
        student = await resolveStudent(req.user);
      } else if (req.user.role === 'FACULTY') {
        faculty = await resolveFaculty(req.user);
      }

      if (!isNoticeApplicableToUser(notice, req.user, student, faculty)) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: You do not have permission to access this notice.',
        });
      }
    }

    const userIdentifier = req.user.userId || req.user.id;
    const readDoc = await NoticeRead.findOneAndUpdate(
      { noticeId: notice._id, userId: userIdentifier },
      { $setOnInsert: { readAt: new Date() } },
      { upsert: true, new: true }
    );

    return res.status(200).json({
      success: true,
      message: 'Notice marked as read.',
      readAt: readDoc.readAt,
    });
  } catch (error) {
    console.error('Error marking notice as read:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to mark notice as read.',
    });
  }
}

/**
 * PUT /api/notices/:id
 * Update notice (Owner / Admin only)
 */
async function updateNotice(req, res) {
  try {
    const { id } = req.params;
    let notice = null;

    if (mongoose.Types.ObjectId.isValid(id)) {
      notice = await Notice.findById(id);
    }
    if (!notice) {
      notice = await Notice.findOne({ noticeId: id.toUpperCase() });
    }

    if (!notice) {
      return res.status(404).json({
        success: false,
        message: 'Notice not found.',
      });
    }

    // Ensure immutable identity fields are never overwritten
    delete req.body.noticeId;
    delete req.body.createdBy;
    delete req.body.createdAt;

    const validation = validateNoticeInput(req.body, true);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.errors[0],
        errors: validation.errors,
      });
    }

    // Update editable fields
    if (req.body.title !== undefined) notice.title = req.body.title.trim();
    if (req.body.summary !== undefined) notice.summary = req.body.summary.trim();
    if (req.body.content !== undefined) notice.content = req.body.content.trim();
    if (req.body.noticeType !== undefined) notice.noticeType = req.body.noticeType;
    if (req.body.priority !== undefined) notice.priority = req.body.priority;
    if (req.body.targetType !== undefined) notice.targetType = req.body.targetType;

    if (req.body.targetProgramId !== undefined) {
      notice.targetProgramId = req.body.targetProgramId || null;
    }
    if (req.body.targetBranchId !== undefined) {
      notice.targetBranchId = req.body.targetBranchId || null;
    }
    if (req.body.targetAcademicYearId !== undefined) {
      notice.targetAcademicYearId = req.body.targetAcademicYearId || null;
    }
    if (req.body.targetSemesterId !== undefined) {
      notice.targetSemesterId = req.body.targetSemesterId || null;
    }
    if (req.body.targetSection !== undefined) {
      notice.targetSection = req.body.targetSection.trim();
    }
    if (req.body.targetStudentId !== undefined) {
      notice.targetStudentId = req.body.targetStudentId || null;
    }
    if (req.body.targetFacultyId !== undefined) {
      notice.targetFacultyId = req.body.targetFacultyId || null;
    }

    if (req.body.publishAt !== undefined) {
      notice.publishAt = req.body.publishAt ? new Date(req.body.publishAt) : null;
    }
    if (req.body.expiryAt !== undefined) {
      notice.expiryAt = req.body.expiryAt ? new Date(req.body.expiryAt) : null;
    }

    // If new attachment provided
    if (req.body.fileName && req.body.fileData) {
      const attachResult = await saveNoticeAttachmentFile({
        fileName: req.body.fileName,
        fileData: req.body.fileData,
        mimeType: req.body.mimeType,
        fileSize: req.body.fileSize,
      });

      if (!attachResult.success) {
        return res.status(400).json({
          success: false,
          message: attachResult.errors[0],
          errors: attachResult.errors,
        });
      }

      notice.attachmentReference = attachResult.storageReference;
      notice.storageProvider = attachResult.storageProvider || 'local';
      notice.storagePath = attachResult.storagePath || (attachResult.storageReference ? `notices/${attachResult.storageReference}` : '');
      notice.fileName = attachResult.fileName;
      notice.fileUrl = attachResult.fileUrl;
      notice.fileSize = attachResult.fileSize;
      notice.mimeType = attachResult.mimeType;
    } else if (req.body.attachmentReference !== undefined) {
      notice.attachmentReference = req.body.attachmentReference;
      if (req.body.fileName) notice.fileName = req.body.fileName;
    }

    // Status change
    if (req.body.status) {
      notice.status = req.body.status;
      if (req.body.status === 'PUBLISHED') {
        notice.publishedBy = req.user.id || req.user._id;
        if (!notice.publishAt) {
          notice.publishAt = new Date();
        }
      }
    }

    // Check expiry
    if (notice.expiryAt && new Date() > new Date(notice.expiryAt) && notice.status === 'PUBLISHED') {
      notice.status = 'EXPIRED';
    }

    // Immutable fields check:
    // Notice ID, createdAt, createdBy must not change
    notice.updatedBy = req.user.id || req.user._id;

    await notice.save();

    if (notice.status === 'PUBLISHED') {
      try {
        await createNotificationsForNotice(notice);
      } catch (notifErr) {
        console.error('Error creating notifications on notice update:', notifErr.message);
      }
    }

    const populated = await Notice.findById(notice._id)
      .populate('targetProgramId', 'name programCode')
      .populate('targetBranchId', 'name branchCode')
      .populate('targetSemesterId', 'semesterNumber name')
      .populate('targetStudentId', 'studentId firstName lastName')
      .populate('targetFacultyId', 'facultyId firstName lastName name')
      .populate('createdBy', 'name email userId role')
      .populate('publishedBy', 'name email userId role')
      .populate('updatedBy', 'name email userId role');

    return res.status(200).json({
      success: true,
      message: 'Notice updated successfully.',
      data: populated,
    });
  } catch (error) {
    console.error('Error updating notice:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update notice.',
    });
  }
}

/**
 * PATCH /api/notices/:id/status
 * Update notice status (Owner / Admin only)
 */
async function updateNoticeStatus(req, res) {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const validStatuses = ['DRAFT', 'SCHEDULED', 'PUBLISHED', 'EXPIRED', 'ARCHIVED'];
    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Allowed values: ${validStatuses.join(', ')}`,
      });
    }

    let notice = null;
    if (mongoose.Types.ObjectId.isValid(id)) {
      notice = await Notice.findById(id);
    }
    if (!notice) {
      notice = await Notice.findOne({ noticeId: id.toUpperCase() });
    }

    if (!notice) {
      return res.status(404).json({
        success: false,
        message: 'Notice not found.',
      });
    }

    notice.status = status;
    notice.updatedBy = req.user.id || req.user._id;

    if (status === 'PUBLISHED') {
      notice.publishedBy = req.user.id || req.user._id;
      if (!notice.publishAt) {
        notice.publishAt = new Date();
      }
    }

    await notice.save();

    if (status === 'PUBLISHED') {
      try {
        await createNotificationsForNotice(notice);
      } catch (notifErr) {
        console.error('Error creating notifications on notice status publish:', notifErr.message);
      }
    }

    return res.status(200).json({
      success: true,
      message: `Notice status updated to ${status}.`,
      data: {
        noticeId: notice.noticeId,
        status: notice.status,
        publishedBy: notice.publishedBy,
        publishAt: notice.publishAt,
        updatedAt: notice.updatedAt,
      },
    });
  } catch (error) {
    console.error('Error changing notice status:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to change notice status.',
    });
  }
}

/**
 * GET /api/notices/download/:ref
 * Secure download of notice attachment
 */
async function downloadNoticeAttachment(req, res) {
  try {
    const { ref } = req.params;
    const notice = await Notice.findOne({ attachmentReference: ref });
    const downloadName = notice && notice.fileName ? notice.fileName : ref;

    // 1. If stored in Firebase Storage or Firebase is configured, stream from Cloud Storage
    if ((notice && notice.storageProvider === 'firebase') || isFirebaseConfigured()) {
      const bucket = getStorageBucket();
      if (bucket) {
        const cloudPath = (notice && notice.storagePath) || `notices/${path.basename(ref)}`;
        const file = bucket.file(cloudPath);
        const [exists] = await file.exists();
        if (exists) {
          res.setHeader('Content-Type', (notice && notice.mimeType) || 'application/octet-stream');
          res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(downloadName)}"`);
          return file.createReadStream().pipe(res);
        }
      }
    }

    // 2. Fall back to local disk
    const filePath = getNoticeStorageFilePath(ref);

    if (!filePath || !fs.existsSync(filePath)) {
      return res.status(404).json({
        success: false,
        message: 'Attachment file not found.',
      });
    }

    res.download(filePath, downloadName);
  } catch (error) {
    console.error('Error downloading notice attachment:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to download attachment.',
    });
  }
}

module.exports = {
  createNotice,
  getNotices,
  getOwnerNotices,
  getNoticeStats,
  getNoticeById,
  getMyNotices,
  getUnreadNoticeCount,
  markNoticeAsRead,
  updateNotice,
  updateNoticeStatus,
  downloadNoticeAttachment,
  resolveStudent,
  resolveFaculty,
  isNoticeApplicableToUser,
  buildUserAudienceQuery,
};
