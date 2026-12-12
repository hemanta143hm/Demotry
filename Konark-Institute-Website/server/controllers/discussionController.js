/**
 * Konark Institute of Science and Technology (KIST)
 * Discussion Controller - Phase 14 Step 1
 * Secure Student ↔ Faculty Academic Subject Discussion System
 */

const mongoose = require('mongoose');
const Discussion = require('../models/Discussion');
const DiscussionMessage = require('../models/DiscussionMessage');
const Student = require('../models/Student');
const Faculty = require('../models/Faculty');
const User = require('../models/User');
const Subject = require('../models/Subject');
const TeachingAssignment = require('../models/TeachingAssignment');
const Semester = require('../models/Semester');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const { createSingleNotification } = require('../services/notificationService');

const {
  validateDiscussionInput,
  validateMessageInput,
  validateStatusTransition,
} = require('../validators/discussionValidator');

/**
 * Helper: Resolve student record from JWT user token
 */
async function resolveStudent(user) {
  if (!user) return null;
  const userIdentifier = user.userId || user.id || user._id;
  return await Student.findOne({
    $or: [
      { userId: userIdentifier },
      { studentId: userIdentifier },
      { email: (user.email || '').toLowerCase() },
    ],
  });
}

/**
 * Helper: Resolve faculty record from JWT user token
 */
async function resolveFaculty(user) {
  if (!user) return null;
  const userIdentifier = user.userId || user.id || user._id;
  return await Faculty.findOne({
    $or: [
      { userId: userIdentifier },
      { facultyId: userIdentifier },
      { email: (user.email || '').toLowerCase() },
    ],
  });
}

/**
 * Helper: Resolve User database document for senderId / createdBy
 */
async function resolveUserDoc(user) {
  if (!user) return null;
  const userIdentifier = user.userId || user.id || user._id;
  let userDoc = null;
  if (mongoose.Types.ObjectId.isValid(userIdentifier)) {
    userDoc = await User.findById(userIdentifier).select('-passwordHash');
  }
  if (!userDoc) {
    userDoc = await User.findOne({
      $or: [
        { userId: userIdentifier },
        { email: (user.email || '').toLowerCase() },
      ],
    }).select('-passwordHash');
  }
  return userDoc;
}

/**
 * Helper: Check if user has permission to access a specific discussion
 */
async function checkDiscussionAccess(user, discussion, faculty = null, student = null) {
  const role = (user.role || '').toUpperCase();

  // Owner and Admin have institutional read/write access
  if (role === 'OWNER' || role === 'ADMIN') {
    return { hasAccess: true, role };
  }

  // Student Access Check
  if (role === 'STUDENT') {
    const studentDoc = student || (await resolveStudent(user));
    if (!studentDoc) return { hasAccess: false, message: 'Student profile not found' };

    const isOwner =
      (discussion.studentId && discussion.studentId.toString() === studentDoc._id.toString()) ||
      (discussion.createdBy && user._id && discussion.createdBy.toString() === user._id.toString());

    if (isOwner) {
      return { hasAccess: true, role, student: studentDoc };
    }
    return { hasAccess: false, message: 'Access denied. You cannot view unrelated student discussions.' };
  }

  // Faculty Access Check
  if (role === 'TEACHER' || role === 'FACULTY') {
    const facultyDoc = faculty || (await resolveFaculty(user));
    if (!facultyDoc) return { hasAccess: false, message: 'Faculty profile not found' };

    // Check if directly assigned as mentor / faculty on this discussion
    if (discussion.facultyId && discussion.facultyId.toString() === facultyDoc._id.toString()) {
      return { hasAccess: true, role, faculty: facultyDoc };
    }

    // Check if faculty teaches this subject in TeachingAssignment
    const assignment = await TeachingAssignment.findOne({
      facultyId: facultyDoc._id,
      subjectId: discussion.subjectId,
      status: { $ne: 'INACTIVE' },
    });

    if (assignment) {
      return { hasAccess: true, role, faculty: facultyDoc };
    }

    return {
      hasAccess: false,
      message: 'Access denied. You can only view discussions for your assigned subjects and classes.',
    };
  }

  return { hasAccess: false, message: 'Unauthorized role.' };
}

/**
 * POST /api/discussions
 * Student creates an academic discussion for one of their enrolled subjects.
 */
async function createDiscussion(req, res) {
  try {
    const role = (req.user.role || '').toUpperCase();
    if (role !== 'STUDENT') {
      return res.status(403).json({
        success: false,
        message: 'Only enrolled students can initiate academic discussions.',
      });
    }

    const validation = validateDiscussionInput(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: validation.errors,
      });
    }

    const student = await resolveStudent(req.user);
    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student record could not be resolved from authenticated identity.',
      });
    }

    const userDoc = await resolveUserDoc(req.user);
    const userIdRef = userDoc ? userDoc._id : student._id;

    // Resolve subject (support both ObjectId and subjectId string)
    let subject = null;
    if (mongoose.Types.ObjectId.isValid(req.body.subjectId)) {
      subject = await Subject.findById(req.body.subjectId);
    }
    if (!subject) {
      subject = await Subject.findOne({ subjectId: req.body.subjectId });
    }

    if (!subject) {
      return res.status(404).json({
        success: false,
        message: 'Subject not found. Please select a valid enrolled subject.',
      });
    }

    // Enforce Subject Academic Restriction:
    // Student can only create discussions for subjects belonging to their Program, Branch, and Semester
    let isAuthorizedSubject = true;

    // Check Program restriction
    if (subject.programId && student.programId) {
      if (subject.programId.toString() !== student.programId.toString()) {
        isAuthorizedSubject = false;
      }
    }

    // Check Branch restriction
    if (subject.branchId && student.branchId) {
      if (subject.branchId.toString() !== student.branchId.toString()) {
        isAuthorizedSubject = false;
      }
    }

    // Check Semester restriction
    if (subject.semesterId && student.semesterId) {
      if (subject.semesterId.toString() !== student.semesterId.toString()) {
        isAuthorizedSubject = false;
      }
    } else if (subject.semesterId && student.currentSemester) {
      const semDoc = await Semester.findById(subject.semesterId);
      if (semDoc && semDoc.semesterNumber && semDoc.semesterNumber !== student.currentSemester) {
        isAuthorizedSubject = false;
      }
    }

    if (!isAuthorizedSubject) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. You can only start discussions for subjects within your enrolled academic program, branch, and semester.',
      });
    }

    // Look up assigned faculty for this subject and section from TeachingAssignment
    let assignedFacultyId = null;
    const assignmentQuery = {
      subjectId: subject._id,
      status: { $ne: 'INACTIVE' },
    };
    if (student.section) {
      assignmentQuery.section = student.section.toUpperCase();
    }
    let teachingAssignment = await TeachingAssignment.findOne(assignmentQuery);
    if (!teachingAssignment) {
      // Fallback: any active assignment for this subject
      teachingAssignment = await TeachingAssignment.findOne({
        subjectId: subject._id,
        status: { $ne: 'INACTIVE' },
      });
    }
    if (teachingAssignment && teachingAssignment.facultyId) {
      assignedFacultyId = teachingAssignment.facultyId;
    }

    const priority = (req.body.priority || 'NORMAL').toUpperCase();

    // Create Discussion document
    const discussion = new Discussion({
      title: req.body.title.trim(),
      content: req.body.content.trim(),
      createdBy: userIdRef,
      createdByRole: 'STUDENT',
      studentId: student._id,
      facultyId: assignedFacultyId,
      programId: student.programId || subject.programId || null,
      branchId: student.branchId || subject.branchId || null,
      academicYearId: student.academicYearId || subject.academicYearId || null,
      semesterId: student.semesterId || subject.semesterId || null,
      sectionId: student.sectionId || null,
      section: student.section || 'A',
      subjectId: subject._id,
      status: 'OPEN',
      priority: priority,
      lastMessageAt: new Date(),
    });

    await discussion.save();

    // Create initial message
    const initialMessage = new DiscussionMessage({
      discussionId: discussion._id,
      senderId: userIdRef,
      senderRole: 'STUDENT',
      message: req.body.content.trim(),
    });
    await initialMessage.save();

    // Dispatch in-app notification to assigned faculty mentor if available
    if (assignedFacultyId) {
      Faculty.findById(assignedFacultyId)
        .select('userId name firstName lastName')
        .then((fac) => {
          if (fac && fac.userId) {
            const studentName = student.firstName
              ? `${student.firstName} ${student.lastName || ''}`.trim()
              : student.name || 'A student';
            const subjectName = subject.subjectName || subject.name || 'your subject';
            createSingleNotification({
              userId: fac.userId,
              title: `New Discussion: ${discussion.title.substring(0, 50)}`,
              message: `${studentName} opened an academic discussion in ${subjectName}.`,
              notificationType: 'SYSTEM',
              priority: priority === 'URGENT' ? 'URGENT' : (priority === 'HIGH' ? 'HIGH' : 'NORMAL'),
              actionUrl: `teacher/discussion-details.html?id=${discussion.discussionId}`,
            }).catch((err) => console.error('Safe discussion notification error:', err.message));
          }
        })
        .catch(() => {});
    }

    return res.status(201).json({
      success: true,
      message: 'Academic discussion started successfully',
      data: discussion,
      initialMessage,
    });
  } catch (error) {
    console.error('Error creating discussion:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to create discussion',
      error: error.message,
    });
  }
}

/**
 * GET /api/discussions/my
 * Returns discussions relevant to the authenticated user.
 */
async function getMyDiscussions(req, res) {
  try {
    const role = (req.user.role || '').toUpperCase();
    const { status, priority, subjectId, search, page = 1, limit = 20 } = req.query;

    const query = {};

    if (status) {
      query.status = status.toUpperCase();
    }
    if (priority) {
      query.priority = priority.toUpperCase();
    }
    if (subjectId) {
      if (mongoose.Types.ObjectId.isValid(subjectId)) {
        query.subjectId = subjectId;
      }
    }
    if (search && search.trim()) {
      const searchRegex = new RegExp(search.trim(), 'i');
      query.$or = [{ title: searchRegex }, { content: searchRegex }, { discussionId: searchRegex }];
    }

    if (role === 'STUDENT') {
      const student = await resolveStudent(req.user);
      if (!student) {
        return res.status(404).json({ success: false, message: 'Student profile not found' });
      }
      query.studentId = student._id;
    } else if (role === 'TEACHER' || role === 'FACULTY') {
      const faculty = await resolveFaculty(req.user);
      if (!faculty) {
        return res.status(404).json({ success: false, message: 'Faculty profile not found' });
      }
      // Get all subjects assigned to this faculty
      const assignments = await TeachingAssignment.find({
        facultyId: faculty._id,
        status: { $ne: 'INACTIVE' },
      }).select('subjectId');
      const assignedSubjectIds = assignments.map((a) => a.subjectId);

      query.$or = [
        { facultyId: faculty._id },
        { subjectId: { $in: assignedSubjectIds } },
      ];
    }
    // For OWNER and ADMIN: query has no user-specific scope filter, returns all

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 20));
    const skip = (pageNum - 1) * limitNum;

    const [discussions, total] = await Promise.all([
      Discussion.find(query)
        .populate('subjectId', 'subjectId subjectName subjectCode')
        .populate('studentId', 'studentId name rollNumber section')
        .populate('facultyId', 'facultyId name email')
        .sort({ lastMessageAt: -1, createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      Discussion.countDocuments(query),
    ]);

    return res.status(200).json({
      success: true,
      data: discussions,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    });
  } catch (error) {
    console.error('Error fetching discussions:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch discussions',
      error: error.message,
    });
  }
}

/**
 * GET /api/discussions
 * Institutional listing for Owner / Admin
 */
async function getAllDiscussions(req, res) {
  try {
    const role = (req.user.role || '').toUpperCase();
    if (role !== 'OWNER' && role !== 'ADMIN') {
      return res.status(403).json({
        success: false,
        message: 'Only Owner/Admin can access institutional discussion management.',
      });
    }

    const {
      programId,
      branchId,
      semesterId,
      subjectId,
      facultyId,
      status,
      priority,
      search,
      page = 1,
      limit = 20,
    } = req.query;

    const query = {};
    if (programId && mongoose.Types.ObjectId.isValid(programId)) query.programId = programId;
    if (branchId && mongoose.Types.ObjectId.isValid(branchId)) query.branchId = branchId;
    if (semesterId && mongoose.Types.ObjectId.isValid(semesterId)) query.semesterId = semesterId;
    if (subjectId && mongoose.Types.ObjectId.isValid(subjectId)) query.subjectId = subjectId;
    if (facultyId && mongoose.Types.ObjectId.isValid(facultyId)) query.facultyId = facultyId;
    if (status) query.status = status.toUpperCase();
    if (priority) query.priority = priority.toUpperCase();

    if (search && search.trim()) {
      const searchRegex = new RegExp(search.trim(), 'i');
      query.$or = [{ title: searchRegex }, { content: searchRegex }, { discussionId: searchRegex }];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 20));
    const skip = (pageNum - 1) * limitNum;

    const [discussions, total] = await Promise.all([
      Discussion.find(query)
        .populate('subjectId', 'subjectId subjectName subjectCode')
        .populate('studentId', 'studentId name rollNumber section program branch')
        .populate('facultyId', 'facultyId name email')
        .sort({ lastMessageAt: -1, createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      Discussion.countDocuments(query),
    ]);

    return res.status(200).json({
      success: true,
      data: discussions,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    });
  } catch (error) {
    console.error('Error fetching institutional discussions:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch institutional discussions',
      error: error.message,
    });
  }
}

/**
 * GET /api/discussions/:id
 * Retrieve discussion details + message timeline with authorization verification.
 */
async function getDiscussionById(req, res) {
  try {
    const idParam = req.params.id;
    let query = {};
    if (mongoose.Types.ObjectId.isValid(idParam)) {
      query._id = idParam;
    } else {
      query.discussionId = idParam.toUpperCase();
    }

    const discussion = await Discussion.findOne(query)
      .populate('subjectId', 'subjectId subjectName subjectCode')
      .populate('studentId', 'studentId name rollNumber section program branch')
      .populate('facultyId', 'facultyId name email')
      .populate('programId', 'programCode programName')
      .populate('branchId', 'branchCode branchName')
      .populate('semesterId', 'semesterCode semesterNumber');

    if (!discussion) {
      return res.status(404).json({
        success: false,
        message: 'Discussion not found.',
      });
    }

    // Verify participant authorization
    const access = await checkDiscussionAccess(req.user, discussion);
    if (!access.hasAccess) {
      return res.status(403).json({
        success: false,
        message: access.message || 'Access denied. You are not authorized to view this discussion.',
      });
    }

    // Retrieve messages in chronological order
    const messages = await DiscussionMessage.find({ discussionId: discussion._id })
      .populate('senderId', 'userId name email role')
      .sort({ createdAt: 1 });

    return res.status(200).json({
      success: true,
      data: discussion,
      messages,
    });
  } catch (error) {
    console.error('Error fetching discussion details:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch discussion details',
      error: error.message,
    });
  }
}

/**
 * POST /api/discussions/:id/messages
 * Send a reply message in an existing discussion.
 */
async function addMessage(req, res) {
  try {
    const idParam = req.params.id;
    let query = {};
    if (mongoose.Types.ObjectId.isValid(idParam)) {
      query._id = idParam;
    } else {
      query.discussionId = idParam.toUpperCase();
    }

    const discussion = await Discussion.findOne(query);
    if (!discussion) {
      return res.status(404).json({
        success: false,
        message: 'Discussion not found.',
      });
    }

    const userRole = (req.user.role || '').toUpperCase();

    // If discussion is ARCHIVED, strictly block replies from student and faculty
    if (discussion.status === 'ARCHIVED' && userRole !== 'OWNER' && userRole !== 'ADMIN') {
      return res.status(403).json({
        success: false,
        message: 'This discussion is ARCHIVED and locked for new messages.',
      });
    }

    // Check participation authorization
    const access = await checkDiscussionAccess(req.user, discussion);
    if (!access.hasAccess) {
      return res.status(403).json({
        success: false,
        message: access.message || 'You are not authorized to reply to this discussion.',
      });
    }

    const validation = validateMessageInput(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: validation.errors,
      });
    }

    const userDoc = await resolveUserDoc(req.user);
    const senderIdRef = userDoc ? userDoc._id : req.user.userId || req.user.id;

    const messageDoc = new DiscussionMessage({
      discussionId: discussion._id,
      senderId: senderIdRef,
      senderRole: userRole,
      message: req.body.message.trim(),
      attachmentReference: req.body.attachmentReference || null,
    });

    await messageDoc.save();

    // Update discussion lastMessageAt
    discussion.lastMessageAt = new Date();

    // If faculty replies and status was OPEN, transition to ANSWERED
    if ((userRole === 'TEACHER' || userRole === 'FACULTY') && discussion.status === 'OPEN') {
      discussion.status = 'ANSWERED';
    }

    // If student replies and discussion was ANSWERED, keep open or re-open
    if (userRole === 'STUDENT' && discussion.status === 'CLOSED') {
      discussion.status = 'OPEN';
    }

    await discussion.save();

    // Dispatch in-app notification to the other party on discussion reply
    try {
      if (userRole === 'STUDENT') {
        if (discussion.facultyId) {
          Faculty.findById(discussion.facultyId)
            .select('userId')
            .then((fac) => {
              if (fac && fac.userId) {
                createSingleNotification({
                  userId: fac.userId,
                  title: `Discussion Reply: ${discussion.title.substring(0, 40)}`,
                  message: `A student replied in discussion: ${discussion.title.substring(0, 50)}`,
                  notificationType: 'SYSTEM',
                  priority: 'NORMAL',
                  actionUrl: `teacher/discussion-details.html?id=${discussion.discussionId}`,
                }).catch((err) => console.error('Safe discussion reply notification error:', err.message));
              }
            })
            .catch(() => {});
        }
      } else if (userRole === 'TEACHER' || userRole === 'FACULTY') {
        if (discussion.studentId) {
          Student.findById(discussion.studentId)
            .select('userId')
            .then((stu) => {
              if (stu && stu.userId) {
                createSingleNotification({
                  userId: stu.userId,
                  title: `Faculty Replied: ${discussion.title.substring(0, 40)}`,
                  message: `Your instructor replied to your discussion: ${discussion.title.substring(0, 50)}`,
                  notificationType: 'SYSTEM',
                  priority: 'NORMAL',
                  actionUrl: `student/discussion-details.html?id=${discussion.discussionId}`,
                }).catch((err) => console.error('Safe faculty reply notification error:', err.message));
              }
            })
            .catch(() => {});
        }
      }
    } catch (notifErr) {
      console.error('Discussion notification safe error:', notifErr.message);
    }

    return res.status(201).json({
      success: true,
      message: 'Message sent successfully',
      data: messageDoc,
      discussionStatus: discussion.status,
    });
  } catch (error) {
    console.error('Error adding discussion message:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to send message',
      error: error.message,
    });
  }
}

/**
 * PATCH /api/discussions/:id/status
 * Update discussion status (OPEN, ANSWERED, CLOSED, ARCHIVED)
 */
async function updateDiscussionStatus(req, res) {
  try {
    const idParam = req.params.id;
    let query = {};
    if (mongoose.Types.ObjectId.isValid(idParam)) {
      query._id = idParam;
    } else {
      query.discussionId = idParam.toUpperCase();
    }

    const discussion = await Discussion.findOne(query);
    if (!discussion) {
      return res.status(404).json({ success: false, message: 'Discussion not found' });
    }

    const userRole = (req.user.role || '').toUpperCase();
    const nextStatus = (req.body.status || '').toUpperCase();

    // Access authorization check
    const access = await checkDiscussionAccess(req.user, discussion);
    if (!access.hasAccess) {
      return res.status(403).json({
        success: false,
        message: access.message || 'You are not authorized to update this discussion.',
      });
    }

    // Enforce workflow transitions
    const transition = validateStatusTransition(discussion.status, nextStatus, userRole);
    if (!transition.isValid) {
      return res.status(400).json({
        success: false,
        message: transition.message,
      });
    }

    discussion.status = nextStatus;
    await discussion.save();

    return res.status(200).json({
      success: true,
      message: `Discussion status successfully updated to ${nextStatus}`,
      data: discussion,
    });
  } catch (error) {
    console.error('Error updating discussion status:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update discussion status',
      error: error.message,
    });
  }
}

/**
 * PATCH /api/discussions/:id
 * Edit discussion title, content, or priority (Creator student or Owner only).
 */
async function updateDiscussion(req, res) {
  try {
    const idParam = req.params.id;
    let query = {};
    if (mongoose.Types.ObjectId.isValid(idParam)) {
      query._id = idParam;
    } else {
      query.discussionId = idParam.toUpperCase();
    }

    const discussion = await Discussion.findOne(query);
    if (!discussion) {
      return res.status(404).json({ success: false, message: 'Discussion not found' });
    }

    const userRole = (req.user.role || '').toUpperCase();

    if (discussion.status === 'ARCHIVED' && userRole !== 'OWNER' && userRole !== 'ADMIN') {
      return res.status(403).json({
        success: false,
        message: 'Archived discussions cannot be modified.',
      });
    }

    // Student can only edit own discussion
    if (userRole === 'STUDENT') {
      const student = await resolveStudent(req.user);
      if (!student || discussion.studentId.toString() !== student._id.toString()) {
        return res.status(403).json({
          success: false,
          message: 'You can only edit your own discussions.',
        });
      }
    } else if (userRole !== 'OWNER' && userRole !== 'ADMIN') {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to edit this discussion.',
      });
    }

    if (req.body.title && req.body.title.trim()) {
      if (req.body.title.trim().length > 200) {
        return res.status(400).json({ success: false, message: 'Title cannot exceed 200 characters' });
      }
      discussion.title = req.body.title.trim();
    }

    if (req.body.content && req.body.content.trim()) {
      if (req.body.content.trim().length > 5000) {
        return res.status(400).json({ success: false, message: 'Content cannot exceed 5000 characters' });
      }
      discussion.content = req.body.content.trim();
    }

    if (req.body.priority) {
      const p = req.body.priority.toUpperCase();
      if (['LOW', 'NORMAL', 'HIGH'].includes(p)) {
        discussion.priority = p;
      }
    }

    await discussion.save();

    return res.status(200).json({
      success: true,
      message: 'Discussion updated successfully',
      data: discussion,
    });
  } catch (error) {
    console.error('Error updating discussion:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update discussion',
      error: error.message,
    });
  }
}

/**
 * PATCH /api/discussions/:id/messages/:messageId
 * User can edit only their own message.
 */
async function editMessage(req, res) {
  try {
    const { id, messageId } = req.params;
    const { message } = req.body;

    if (!message || !message.trim()) {
      return res.status(400).json({ success: false, message: 'Message cannot be empty' });
    }
    if (message.trim().length > 4000) {
      return res.status(400).json({ success: false, message: 'Message cannot exceed 4000 characters' });
    }

    let messageDoc = null;
    if (mongoose.Types.ObjectId.isValid(messageId)) {
      messageDoc = await DiscussionMessage.findById(messageId);
    }
    if (!messageDoc) {
      messageDoc = await DiscussionMessage.findOne({ messageId: messageId.toUpperCase() });
    }

    if (!messageDoc) {
      return res.status(404).json({ success: false, message: 'Message not found' });
    }

    const userDoc = await resolveUserDoc(req.user);
    const userId = userDoc ? userDoc._id.toString() : (req.user.userId || req.user.id);

    // Only sender can edit their own message
    if (messageDoc.senderId.toString() !== userId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'You can only edit your own messages.',
      });
    }

    messageDoc.message = message.trim();
    messageDoc.isEdited = true;
    messageDoc.editedAt = new Date();

    await messageDoc.save();

    return res.status(200).json({
      success: true,
      message: 'Message edited successfully',
      data: messageDoc,
    });
  } catch (error) {
    console.error('Error editing message:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to edit message',
      error: error.message,
    });
  }
}

/**
 * GET /api/discussions/stats
 * Return overall communication and discussion stats for the current user
 */
async function getDiscussionStats(req, res) {
  try {
    const role = (req.user.role || '').toUpperCase();
    let stats = {
      role,
      totalDiscussions: 0,
      openDiscussions: 0,
      answeredDiscussions: 0,
      closedDiscussions: 0,
      archivedDiscussions: 0,
      totalConversations: 0,
      activeConversations: 0,
      unreadMessages: 0,
    };

    if (role === 'STUDENT') {
      const student = await resolveStudent(req.user);
      if (student) {
        const [
          totalDiscussions,
          openDiscussions,
          answeredDiscussions,
          closedDiscussions,
          archivedDiscussions,
          conversations,
        ] = await Promise.all([
          Discussion.countDocuments({ studentId: student._id }),
          Discussion.countDocuments({ studentId: student._id, status: 'OPEN' }),
          Discussion.countDocuments({ studentId: student._id, status: 'ANSWERED' }),
          Discussion.countDocuments({ studentId: student._id, status: 'CLOSED' }),
          Discussion.countDocuments({ studentId: student._id, status: 'ARCHIVED' }),
          Conversation.find({ studentId: student._id }).select('_id status').lean(),
        ]);

        stats.totalDiscussions = totalDiscussions;
        stats.openDiscussions = openDiscussions;
        stats.answeredDiscussions = answeredDiscussions;
        stats.closedDiscussions = closedDiscussions;
        stats.archivedDiscussions = archivedDiscussions;
        stats.totalConversations = conversations.length;
        stats.activeConversations = conversations.filter((c) => c.status === 'ACTIVE').length;

        if (conversations.length > 0) {
          const convIds = conversations.map((c) => c._id);
          const userDoc = await resolveUserDoc(req.user);
          const userDocId = userDoc ? userDoc._id : null;
          stats.unreadMessages = await Message.countDocuments({
            conversationId: { $in: convIds },
            isRead: false,
            ...(userDocId ? { senderId: { $ne: userDocId } } : {}),
          });
        }
      }
    } else if (role === 'TEACHER' || role === 'FACULTY') {
      const faculty = await resolveFaculty(req.user);
      if (faculty) {
        const assignments = await TeachingAssignment.find({
          facultyId: faculty._id,
          status: { $ne: 'INACTIVE' },
        }).select('subjectId');
        const assignedSubjectIds = assignments.map((a) => a.subjectId);

        const discQuery = {
          $or: [
            { facultyId: faculty._id },
            { subjectId: { $in: assignedSubjectIds } },
          ],
        };

        const [
          totalDiscussions,
          openDiscussions,
          answeredDiscussions,
          closedDiscussions,
          archivedDiscussions,
          conversations,
        ] = await Promise.all([
          Discussion.countDocuments(discQuery),
          Discussion.countDocuments({ ...discQuery, status: 'OPEN' }),
          Discussion.countDocuments({ ...discQuery, status: 'ANSWERED' }),
          Discussion.countDocuments({ ...discQuery, status: 'CLOSED' }),
          Discussion.countDocuments({ ...discQuery, status: 'ARCHIVED' }),
          Conversation.find({ facultyId: faculty._id }).select('_id status').lean(),
        ]);

        stats.totalDiscussions = totalDiscussions;
        stats.openDiscussions = openDiscussions;
        stats.answeredDiscussions = answeredDiscussions;
        stats.closedDiscussions = closedDiscussions;
        stats.archivedDiscussions = archivedDiscussions;
        stats.totalConversations = conversations.length;
        stats.activeConversations = conversations.filter((c) => c.status === 'ACTIVE').length;

        if (conversations.length > 0) {
          const convIds = conversations.map((c) => c._id);
          const userDoc = await resolveUserDoc(req.user);
          const userDocId = userDoc ? userDoc._id : null;
          stats.unreadMessages = await Message.countDocuments({
            conversationId: { $in: convIds },
            isRead: false,
            ...(userDocId ? { senderId: { $ne: userDocId } } : {}),
          });
        }
      }
    } else {
      // Owner / Admin
      const [
        totalDiscussions,
        openDiscussions,
        answeredDiscussions,
        closedDiscussions,
        archivedDiscussions,
        totalConversations,
        activeConversations,
      ] = await Promise.all([
        Discussion.countDocuments(),
        Discussion.countDocuments({ status: 'OPEN' }),
        Discussion.countDocuments({ status: 'ANSWERED' }),
        Discussion.countDocuments({ status: 'CLOSED' }),
        Discussion.countDocuments({ status: 'ARCHIVED' }),
        Conversation.countDocuments(),
        Conversation.countDocuments({ status: 'ACTIVE' }),
      ]);

      stats.totalDiscussions = totalDiscussions;
      stats.openDiscussions = openDiscussions;
      stats.answeredDiscussions = answeredDiscussions;
      stats.closedDiscussions = closedDiscussions;
      stats.archivedDiscussions = archivedDiscussions;
      stats.totalConversations = totalConversations;
      stats.activeConversations = activeConversations;
    }

    return res.status(200).json({
      success: true,
      data: stats,
    });
  } catch (error) {
    console.error('Error in getDiscussionStats:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve communication stats: ' + error.message,
    });
  }
}

module.exports = {
  createDiscussion,
  getMyDiscussions,
  getAllDiscussions,
  getDiscussionById,
  addMessage,
  updateDiscussionStatus,
  updateDiscussion,
  editMessage,
  getDiscussionStats,
  resolveStudent,
  resolveFaculty,
  checkDiscussionAccess,
};
