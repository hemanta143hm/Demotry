/**
 * Konark Institute of Science and Technology (KIST)
 * Message Controller - Phase 14 Step 2
 * Secure Student ↔ Faculty Private Academic Messaging System
 */

const mongoose = require('mongoose');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const Student = require('../models/Student');
const Faculty = require('../models/Faculty');
const User = require('../models/User');
const Subject = require('../models/Subject');
const TeachingAssignment = require('../models/TeachingAssignment');
const Semester = require('../models/Semester');

const { createSingleNotification } = require('../services/notificationService');
const {
  validateConversationInput,
  validateMessageInput,
  validateConversationStatus,
  validateAttachment,
} = require('../validators/messageValidator');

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
 * Helper: Resolve User database document for senderId / participantId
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
 * Helper: Find user document for a Student or Faculty record
 */
async function resolveUserDocForProfile(profile) {
  if (!profile) return null;
  if (profile.userId) {
    const u = await User.findOne({ userId: profile.userId }).select('-passwordHash');
    if (u) return u;
  }
  if (profile.email) {
    const u = await User.findOne({ email: profile.email.toLowerCase() }).select('-passwordHash');
    if (u) return u;
  }
  return null;
}

/**
 * GET /api/messages/eligible-faculty
 * Returns subjects and assigned faculty academically relevant to the student
 */
async function getEligibleFaculty(req, res) {
  try {
    const role = (req.user.role || '').toUpperCase();
    if (role !== 'STUDENT') {
      return res.status(403).json({
        success: false,
        message: 'Only enrolled students can query eligible faculty.',
      });
    }

    const student = await resolveStudent(req.user);
    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student profile not found.',
      });
    }

    // Build subject query based on student's academic hierarchy
    const subjectQuery = { status: { $ne: 'INACTIVE' } };
    if (student.programId) subjectQuery.programId = student.programId;
    if (student.branchId) subjectQuery.branchId = student.branchId;
    if (student.semesterId) {
      subjectQuery.semesterId = student.semesterId;
    }

    const subjects = await Subject.find(subjectQuery).lean();
    const subjectIds = subjects.map((s) => s._id);

    // Find active teaching assignments for these subjects
    const assignmentQuery = {
      subjectId: { $in: subjectIds },
      status: { $ne: 'INACTIVE' },
    };
    if (student.section) {
      assignmentQuery.$or = [
        { section: student.section.toUpperCase() },
        { section: { $exists: false } },
        { section: null },
      ];
    }

    const assignments = await TeachingAssignment.find(assignmentQuery)
      .populate('facultyId', 'name firstName lastName facultyId email userId designation department')
      .populate('subjectId', 'name code subjectCode credits')
      .lean();

    const pairs = [];
    const seen = new Set();

    for (const a of assignments) {
      if (a.facultyId && a.subjectId) {
        const key = `${a.subjectId._id}_${a.facultyId._id}`;
        if (!seen.has(key)) {
          seen.add(key);
          pairs.push({
            subject: a.subjectId,
            faculty: a.facultyId,
            section: a.section || student.section || 'All',
          });
        }
      }
    }

    return res.json({
      success: true,
      count: pairs.length,
      data: pairs,
    });
  } catch (error) {
    console.error('getEligibleFaculty error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error retrieving eligible faculty: ' + error.message,
    });
  }
}

/**
 * POST /api/messages/conversations
 * Student initiates a private conversation with an academically assigned faculty member
 */
async function createConversation(req, res) {
  try {
    const role = (req.user.role || '').toUpperCase();
    if (role !== 'STUDENT') {
      return res.status(403).json({
        success: false,
        message: 'Only enrolled students can initiate private academic conversations.',
      });
    }

    const validation = validateConversationInput(req.body);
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

    // Resolve subject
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

    // Enforce academic enrollment restriction
    let isAuthorizedSubject = true;
    if (subject.programId && student.programId) {
      if (subject.programId.toString() !== student.programId.toString()) {
        isAuthorizedSubject = false;
      }
    }
    if (subject.branchId && student.branchId) {
      if (subject.branchId.toString() !== student.branchId.toString()) {
        isAuthorizedSubject = false;
      }
    }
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
        message: 'Forbidden. You can only start conversations for subjects in your enrolled program, branch, and semester.',
      });
    }

    // Resolve faculty through teaching assignment (arbitrary faculty selection forbidden)
    let assignedFaculty = null;
    let reqFacultyId = req.body.facultyId;

    if (reqFacultyId) {
      // Find faculty doc
      let targetFaculty = null;
      if (mongoose.Types.ObjectId.isValid(reqFacultyId)) {
        targetFaculty = await Faculty.findById(reqFacultyId);
      }
      if (!targetFaculty) {
        targetFaculty = await Faculty.findOne({
          $or: [{ facultyId: reqFacultyId }, { userId: reqFacultyId }],
        });
      }

      if (!targetFaculty) {
        return res.status(404).json({
          success: false,
          message: 'Specified faculty member not found.',
        });
      }

      // Check if this faculty is assigned to teach this subject
      const assignmentQuery = {
        facultyId: targetFaculty._id,
        subjectId: subject._id,
        status: { $ne: 'INACTIVE' },
      };
      const assignment = await TeachingAssignment.findOne(assignmentQuery);
      if (!assignment) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. The selected faculty is not assigned to teach this subject.',
        });
      }
      assignedFaculty = targetFaculty;
    } else {
      // Auto-resolve assigned faculty from teaching assignment
      const assignmentQuery = {
        subjectId: subject._id,
        status: { $ne: 'INACTIVE' },
      };
      if (student.section) {
        assignmentQuery.section = student.section.toUpperCase();
      }
      let assignment = await TeachingAssignment.findOne(assignmentQuery);
      if (!assignment) {
        assignment = await TeachingAssignment.findOne({
          subjectId: subject._id,
          status: { $ne: 'INACTIVE' },
        });
      }
      if (assignment && assignment.facultyId) {
        assignedFaculty = await Faculty.findById(assignment.facultyId);
      }
    }

    if (!assignedFaculty) {
      return res.status(404).json({
        success: false,
        message: 'No assigned faculty found for this subject. Please contact administration.',
      });
    }

    // Resolve User docs for participants
    const studentUser = (await resolveUserDoc(req.user)) || (await resolveUserDocForProfile(student));
    const facultyUser = await resolveUserDocForProfile(assignedFaculty);

    const participantIds = [];
    if (studentUser) participantIds.push(studentUser._id);
    if (facultyUser) participantIds.push(facultyUser._id);

    // Check if an ACTIVE conversation already exists between this student, faculty, and subject
    let conversation = await Conversation.findOne({
      studentId: student._id,
      facultyId: assignedFaculty._id,
      subjectId: subject._id,
      status: 'ACTIVE',
    });

    let isNew = false;
    if (!conversation) {
      isNew = true;
      const conversationId = await Conversation.generateConversationId();
      conversation = new Conversation({
        conversationId,
        participantIds,
        studentId: student._id,
        facultyId: assignedFaculty._id,
        subjectId: subject._id,
        programId: student.programId || subject.programId || null,
        branchId: student.branchId || subject.branchId || null,
        semesterId: student.semesterId || subject.semesterId || null,
        status: 'ACTIVE',
        lastMessageAt: new Date(),
      });
      await conversation.save();
    }

    // If an initial message was provided, post it
    let initialMessageDoc = null;
    if (req.body.message && req.body.message.trim()) {
      const messageId = await Message.generateMessageId();
      const senderUserId = studentUser ? studentUser._id : student._id;

      initialMessageDoc = new Message({
        messageId,
        conversationId: conversation._id,
        senderId: senderUserId,
        senderRole: 'STUDENT',
        message: req.body.message.trim(),
        attachmentReference: req.body.attachmentReference || null,
        isRead: false,
      });
      await initialMessageDoc.save();

      conversation.lastMessageId = initialMessageDoc._id;
      conversation.lastMessageAt = initialMessageDoc.createdAt;
      await conversation.save();

      // Send in-app notification to the faculty recipient
      if (assignedFaculty.userId) {
        const studentName = student.firstName
          ? `${student.firstName} ${student.lastName || ''}`.trim()
          : student.name || 'A student';
        const subjectName = subject.name || subject.subjectCode || 'your course';

        createSingleNotification({
          userId: assignedFaculty.userId,
          title: `New Message from ${studentName}`,
          message: `${studentName} sent a private message regarding ${subjectName}.`,
          notificationType: 'SYSTEM',
          priority: 'NORMAL',
          actionUrl: `teacher/conversation.html?id=${conversation.conversationId}`,
        }).catch((err) => {
          console.error('Safe notification dispatch error:', err.message);
        });
      }
    }

    // Populate references for clean response
    await conversation.populate([
      { path: 'studentId', select: 'name firstName lastName rollNumber registrationNumber userId email' },
      { path: 'facultyId', select: 'name firstName lastName facultyId userId email designation department' },
      { path: 'subjectId', select: 'name code subjectCode credits' },
    ]);

    return res.status(isNew ? 201 : 200).json({
      success: true,
      message: isNew ? 'Conversation created successfully' : 'Conversation retrieved',
      data: conversation,
      initialMessage: initialMessageDoc,
    });
  } catch (error) {
    console.error('createConversation error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error creating conversation: ' + error.message,
    });
  }
}

/**
 * GET /api/messages/conversations
 * List conversations scoped to authenticated participant (Student or Faculty) or Owner oversight
 */
async function getConversations(req, res) {
  try {
    const role = (req.user.role || '').toUpperCase();
    let query = {};
    let currentUserDoc = await resolveUserDoc(req.user);

    if (role === 'STUDENT') {
      const student = await resolveStudent(req.user);
      if (!student) {
        return res.status(404).json({ success: false, message: 'Student profile not found' });
      }
      query = { studentId: student._id };
    } else if (role === 'TEACHER' || role === 'FACULTY') {
      const faculty = await resolveFaculty(req.user);
      if (!faculty) {
        return res.status(404).json({ success: false, message: 'Faculty profile not found' });
      }
      query = { facultyId: faculty._id };
    } else if (role === 'OWNER' || role === 'ADMIN') {
      // Institutional administrative oversight
      if (req.query.status) {
        query.status = req.query.status.toUpperCase();
      }
      if (req.query.subjectId && mongoose.Types.ObjectId.isValid(req.query.subjectId)) {
        query.subjectId = req.query.subjectId;
      }
    } else {
      return res.status(403).json({ success: false, message: 'Unauthorized role.' });
    }

    // Status filter if requested by participant
    if (req.query.status && role !== 'OWNER' && role !== 'ADMIN') {
      query.status = req.query.status.toUpperCase();
    }

    const conversations = await Conversation.find(query)
      .sort({ lastMessageAt: -1 })
      .populate('studentId', 'name firstName lastName rollNumber registrationNumber userId email section')
      .populate('facultyId', 'name firstName lastName facultyId userId email designation department')
      .populate('subjectId', 'name code subjectCode credits')
      .populate('lastMessageId')
      .lean();

    // Attach unread count for current user to each conversation
    const currentUserIdRef = currentUserDoc ? currentUserDoc._id.toString() : null;
    const conversationsWithUnread = await Promise.all(
      conversations.map(async (conv) => {
        let unreadCount = 0;
        if (currentUserIdRef) {
          unreadCount = await Message.countDocuments({
            conversationId: conv._id,
            isRead: false,
            senderId: { $ne: currentUserDoc._id },
          });
        }
        return {
          ...conv,
          unreadCount,
        };
      })
    );

    return res.json({
      success: true,
      count: conversationsWithUnread.length,
      data: conversationsWithUnread,
    });
  } catch (error) {
    console.error('getConversations error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error retrieving conversations: ' + error.message,
    });
  }
}

/**
 * GET /api/messages/conversations/:id
 * Retrieve specific conversation with chronological message stream
 */
async function getConversationById(req, res) {
  try {
    const { id } = req.params;
    const role = (req.user.role || '').toUpperCase();

    let conversation = null;
    if (mongoose.Types.ObjectId.isValid(id)) {
      conversation = await Conversation.findById(id);
    }
    if (!conversation) {
      conversation = await Conversation.findOne({ conversationId: id });
    }

    if (!conversation) {
      return res.status(404).json({ success: false, message: 'Conversation not found' });
    }

    // Check participant ownership
    let isAuthorized = false;
    const userDoc = await resolveUserDoc(req.user);

    if (role === 'OWNER' || role === 'ADMIN') {
      isAuthorized = true; // Institutional oversight
    } else if (role === 'STUDENT') {
      const student = await resolveStudent(req.user);
      if (student && conversation.studentId.toString() === student._id.toString()) {
        isAuthorized = true;
      }
    } else if (role === 'TEACHER' || role === 'FACULTY') {
      const faculty = await resolveFaculty(req.user);
      if (faculty && conversation.facultyId.toString() === faculty._id.toString()) {
        isAuthorized = true;
      }
    }

    if (!isAuthorized) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You are not an authorized participant in this conversation.',
      });
    }

    // Retrieve messages chronologically
    const messages = await Message.find({ conversationId: conversation._id })
      .sort({ createdAt: 1 })
      .populate('senderId', 'name firstName lastName userId email role')
      .lean();

    // Mark unread messages sent by the other participant as read
    if (userDoc && role !== 'OWNER' && role !== 'ADMIN') {
      await Message.updateMany(
        {
          conversationId: conversation._id,
          senderId: { $ne: userDoc._id },
          isRead: false,
        },
        {
          $set: { isRead: true, readAt: new Date() },
        }
      );
    }

    await conversation.populate([
      { path: 'studentId', select: 'name firstName lastName rollNumber registrationNumber userId email section' },
      { path: 'facultyId', select: 'name firstName lastName facultyId userId email designation department' },
      { path: 'subjectId', select: 'name code subjectCode credits' },
    ]);

    return res.json({
      success: true,
      data: {
        conversation,
        messages,
      },
    });
  } catch (error) {
    console.error('getConversationById error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error retrieving conversation: ' + error.message,
    });
  }
}

/**
 * POST /api/messages/conversations/:id/messages
 * Post a reply message into an authorized conversation
 */
async function postMessage(req, res) {
  try {
    const { id } = req.params;
    const role = (req.user.role || '').toUpperCase();

    // Administrative oversight is strictly read-only; no impersonation
    if (role === 'OWNER' || role === 'ADMIN') {
      return res.status(403).json({
        success: false,
        message: 'Administrative oversight is read-only. Institutional administrators cannot post messages in private student-faculty conversations.',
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

    let conversation = null;
    if (mongoose.Types.ObjectId.isValid(id)) {
      conversation = await Conversation.findById(id);
    }
    if (!conversation) {
      conversation = await Conversation.findOne({ conversationId: id });
    }

    if (!conversation) {
      return res.status(404).json({ success: false, message: 'Conversation not found' });
    }

    // Check active status
    if (conversation.status === 'ARCHIVED') {
      return res.status(400).json({
        success: false,
        message: 'Cannot send messages to an archived conversation. Please unarchive first.',
      });
    }
    if (conversation.status === 'BLOCKED') {
      return res.status(403).json({
        success: false,
        message: 'This conversation has been blocked by administration.',
      });
    }

    // Validate participant ownership and determine recipient
    let senderRole = null;
    let recipientProfile = null;
    let studentDoc = null;
    let facultyDoc = null;

    if (role === 'STUDENT') {
      studentDoc = await resolveStudent(req.user);
      if (!studentDoc || conversation.studentId.toString() !== studentDoc._id.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You are not a participant in this conversation.',
        });
      }
      senderRole = 'STUDENT';
      facultyDoc = await Faculty.findById(conversation.facultyId);
      recipientProfile = facultyDoc;
    } else if (role === 'TEACHER' || role === 'FACULTY') {
      facultyDoc = await resolveFaculty(req.user);
      if (!facultyDoc || conversation.facultyId.toString() !== facultyDoc._id.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You are not a participant in this conversation.',
        });
      }
      senderRole = 'FACULTY';
      studentDoc = await Student.findById(conversation.studentId);
      recipientProfile = studentDoc;
    } else {
      return res.status(403).json({ success: false, message: 'Unauthorized role' });
    }

    const userDoc = await resolveUserDoc(req.user);
    const senderUserId = userDoc ? userDoc._id : req.user._id;

    const messageId = await Message.generateMessageId();
    const newMessage = new Message({
      messageId,
      conversationId: conversation._id,
      senderId: senderUserId,
      senderRole,
      message: req.body.message.trim(),
      attachmentReference: req.body.attachmentReference || null,
      isRead: false,
    });
    await newMessage.save();

    // Update conversation last message timestamp & reference
    conversation.lastMessageId = newMessage._id;
    conversation.lastMessageAt = newMessage.createdAt;
    await conversation.save();

    // Dispatch notification to recipient
    if (recipientProfile && recipientProfile.userId) {
      const senderName = req.user.name || (senderRole === 'STUDENT' ? 'Student' : 'Faculty Mentor');
      const actionUrl = senderRole === 'STUDENT'
        ? `teacher/conversation.html?id=${conversation.conversationId}`
        : `student/conversation.html?id=${conversation.conversationId}`;

      createSingleNotification({
        userId: recipientProfile.userId,
        title: `New Message from ${senderName}`,
        message: req.body.message.trim().substring(0, 120),
        notificationType: 'SYSTEM',
        priority: 'NORMAL',
        actionUrl,
      }).catch((err) => {
        console.error('Safe notification error:', err.message);
      });
    }

    await newMessage.populate('senderId', 'name firstName lastName userId email role');

    return res.status(201).json({
      success: true,
      message: 'Message sent successfully',
      data: newMessage,
    });
  } catch (error) {
    console.error('postMessage error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error posting message: ' + error.message,
    });
  }
}

/**
 * PATCH /api/messages/:id/read
 * Mark a message as read by recipient
 */
async function markMessageRead(req, res) {
  try {
    const { id } = req.params;
    let message = null;

    if (mongoose.Types.ObjectId.isValid(id)) {
      message = await Message.findById(id);
    }
    if (!message) {
      message = await Message.findOne({ messageId: id });
    }

    if (!message) {
      return res.status(404).json({ success: false, message: 'Message not found' });
    }

    const userDoc = await resolveUserDoc(req.user);
    if (!userDoc) {
      return res.status(401).json({ success: false, message: 'User not resolved' });
    }

    // Verify user is not marking their own message as read by other
    if (message.senderId.toString() === userDoc._id.toString()) {
      return res.json({
        success: true,
        message: 'Sender cannot mark own message as read',
        data: message,
      });
    }

    message.isRead = true;
    message.readAt = new Date();
    await message.save();

    return res.json({
      success: true,
      message: 'Message marked as read',
      data: message,
    });
  } catch (error) {
    console.error('markMessageRead error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error marking message as read: ' + error.message,
    });
  }
}

/**
 * PATCH /api/messages/:id
 * Edit an existing message (author-only)
 */
async function editMessage(req, res) {
  try {
    const { id } = req.params;

    const validation = validateMessageInput(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: validation.errors,
      });
    }

    let message = null;
    if (mongoose.Types.ObjectId.isValid(id)) {
      message = await Message.findById(id);
    }
    if (!message) {
      message = await Message.findOne({ messageId: id });
    }

    if (!message) {
      return res.status(404).json({ success: false, message: 'Message not found' });
    }

    const userDoc = await resolveUserDoc(req.user);
    const userIdStr = userDoc ? userDoc._id.toString() : (req.user._id || '').toString();

    // Strictly enforce that only author can edit message
    if (message.senderId.toString() !== userIdStr) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only edit your own messages.',
      });
    }

    message.message = req.body.message.trim();
    if (req.body.attachmentReference !== undefined) {
      message.attachmentReference = req.body.attachmentReference;
    }
    message.isEdited = true;
    message.editedAt = new Date();
    await message.save();

    return res.json({
      success: true,
      message: 'Message edited successfully',
      data: message,
    });
  } catch (error) {
    console.error('editMessage error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error editing message: ' + error.message,
    });
  }
}

/**
 * PATCH /api/messages/conversations/:id/archive
 * Archive or toggle status of a conversation
 */
async function archiveConversation(req, res) {
  try {
    const { id } = req.params;
    const role = (req.user.role || '').toUpperCase();

    let conversation = null;
    if (mongoose.Types.ObjectId.isValid(id)) {
      conversation = await Conversation.findById(id);
    }
    if (!conversation) {
      conversation = await Conversation.findOne({ conversationId: id });
    }

    if (!conversation) {
      return res.status(404).json({ success: false, message: 'Conversation not found' });
    }

    // Verify participant or Owner access
    let isAuthorized = false;
    if (role === 'OWNER' || role === 'ADMIN') {
      isAuthorized = true;
    } else if (role === 'STUDENT') {
      const student = await resolveStudent(req.user);
      if (student && conversation.studentId.toString() === student._id.toString()) {
        isAuthorized = true;
      }
    } else if (role === 'TEACHER' || role === 'FACULTY') {
      const faculty = await resolveFaculty(req.user);
      if (faculty && conversation.facultyId.toString() === faculty._id.toString()) {
        isAuthorized = true;
      }
    }

    if (!isAuthorized) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You cannot modify this conversation.',
      });
    }

    const requestedStatus = req.body.status
      ? req.body.status.toUpperCase()
      : conversation.status === 'ARCHIVED'
      ? 'ACTIVE'
      : 'ARCHIVED';

    const statusCheck = validateConversationStatus(requestedStatus);
    if (!statusCheck.isValid) {
      return res.status(400).json({ success: false, message: statusCheck.error });
    }

    conversation.status = statusCheck.status;
    await conversation.save();

    return res.json({
      success: true,
      message: `Conversation status updated to ${conversation.status}`,
      data: conversation,
    });
  } catch (error) {
    console.error('archiveConversation error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error updating conversation status: ' + error.message,
    });
  }
}

/**
 * GET /api/messages/unread-count
 * Returns total unread messages count for authenticated user across all conversations
 */
async function getUnreadCount(req, res) {
  try {
    const role = (req.user.role || '').toUpperCase();
    let convQuery = {};

    if (role === 'STUDENT') {
      const student = await resolveStudent(req.user);
      if (!student) return res.json({ success: true, unreadCount: 0 });
      convQuery = { studentId: student._id };
    } else if (role === 'TEACHER' || role === 'FACULTY') {
      const faculty = await resolveFaculty(req.user);
      if (!faculty) return res.json({ success: true, unreadCount: 0 });
      convQuery = { facultyId: faculty._id };
    } else {
      // Owner/Admin don't have personal unread messages
      return res.json({ success: true, unreadCount: 0 });
    }

    const conversations = await Conversation.find(convQuery).select('_id').lean();
    if (!conversations.length) {
      return res.json({ success: true, unreadCount: 0 });
    }

    const convIds = conversations.map((c) => c._id);
    const userDoc = await resolveUserDoc(req.user);
    const userDocId = userDoc ? userDoc._id : null;

    const unreadCount = await Message.countDocuments({
      conversationId: { $in: convIds },
      isRead: false,
      ...(userDocId ? { senderId: { $ne: userDocId } } : {}),
    });

    return res.json({
      success: true,
      unreadCount,
    });
  } catch (error) {
    console.error('getUnreadCount error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error retrieving unread count: ' + error.message,
    });
  }
}

module.exports = {
  getEligibleFaculty,
  createConversation,
  getConversations,
  getConversationById,
  postMessage,
  markMessageRead,
  editMessage,
  archiveConversation,
  getUnreadCount,
};
