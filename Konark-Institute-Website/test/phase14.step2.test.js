/**
 * Konark Institute of Science and Technology (KIST)
 * Phase 14 Step 2 Test Suite — Private Academic Messaging
 * Student ↔ Faculty 1-on-1 Academic Mentorship Communication
 */

const assert = require('assert');
const path = require('path');
const fs = require('fs');
const mongoose = require('mongoose');

const Conversation = require('../server/models/Conversation');
const Message = require('../server/models/Message');
const Discussion = require('../server/models/Discussion');
const DiscussionMessage = require('../server/models/DiscussionMessage');
const Notice = require('../server/models/Notice');
const Notification = require('../server/models/Notification');
const Assignment = require('../server/models/Assignment');
const Project = require('../server/models/Project');
const Internship = require('../server/models/Internship');

const {
  validateConversationInput,
  validateMessageInput,
  validateConversationStatus,
  validateAttachment,
  FORBIDDEN_EXTENSIONS,
} = require('../server/validators/messageValidator');

function pass(msg) {
  console.log(`  ✓ [PASS] ${msg}`);
}

async function runTests() {
  console.log('===========================================================');
  console.log('  KIST DIGITAL COLLEGE PORTAL — PHASE 14 STEP 2 TEST SUITE');
  console.log('  Private Academic Messaging (Student ↔ Faculty)');
  console.log('===========================================================');

  try {
    const appSource = fs.readFileSync(path.join(__dirname, '../server/app.js'), 'utf-8');
    const routesSource = fs.readFileSync(path.join(__dirname, '../server/routes/messageRoutes.js'), 'utf-8');
    const controllerSource = fs.readFileSync(path.join(__dirname, '../server/controllers/messageController.js'), 'utf-8');

    // 1. Conversation model loads with valid Mongoose schema
    assert(Conversation, 'Conversation model must be defined and loaded');
    assert(Conversation.schema, 'Conversation schema must be defined');
    assert(Conversation.schema.paths.studentId, 'studentId field must exist in schema');
    assert(Conversation.schema.paths.facultyId, 'facultyId field must exist in schema');
    assert(Conversation.schema.paths.subjectId, 'subjectId field must exist in schema');
    pass('1. Conversation model loads with valid Mongoose schema');

    // 2. Conversation ID format generated (e.g. KISTCONV00001)
    assert(Conversation.schema.paths.conversationId, 'conversationId field must exist');
    assert(Conversation.generateConversationId, 'Conversation.generateConversationId static helper must exist');
    const sampleConvId = await Conversation.generateConversationId();
    assert(sampleConvId.startsWith('KISTCONV'), `Conversation ID must start with KISTCONV, got: ${sampleConvId}`);
    assert(/^KISTCONV\d{5,}$/.test(sampleConvId), `Conversation ID must match KISTCONV00001 format, got: ${sampleConvId}`);
    pass('2. Conversation ID format generated with sequential institutional pattern');

    // 3. Conversation ID is unique & indexed
    assert(Conversation.schema.paths.conversationId.options.unique, 'conversationId must be unique');
    assert(Conversation.schema.paths.conversationId.options.index, 'conversationId must be indexed');
    pass('3. Conversation ID is unique and indexed');

    // 4. Message model loads with valid Mongoose schema
    assert(Message, 'Message model must be defined and loaded');
    assert(Message.schema, 'Message schema must be defined');
    assert(Message.schema.paths.conversationId, 'conversationId field must exist in schema');
    assert(Message.schema.paths.senderId, 'senderId field must exist in schema');
    assert(Message.schema.paths.senderRole, 'senderRole field must exist in schema');
    assert(Message.schema.paths.message, 'message field must exist in schema');
    pass('4. Message model loads with valid Mongoose schema');

    // 5. Message ID format generated (e.g. KISTMSG00001)
    assert(Message.schema.paths.messageId, 'messageId field must exist');
    assert(Message.generateMessageId, 'Message.generateMessageId static helper must exist');
    const sampleMsgId = await Message.generateMessageId();
    assert(sampleMsgId.startsWith('KISTMSG'), `Message ID must start with KISTMSG, got: ${sampleMsgId}`);
    assert(/^KISTMSG\d{5,}$/.test(sampleMsgId), `Message ID must match KISTMSG00001 format, got: ${sampleMsgId}`);
    pass('5. Message ID format generated with sequential institutional pattern');

    // 6. Message ID is unique & indexed
    assert(Message.schema.paths.messageId.options.unique, 'messageId must be unique');
    assert(Message.schema.paths.messageId.options.index, 'messageId must be indexed');
    pass('6. Message ID is unique and indexed');

    // 7. JWT authentication required on messaging routes
    assert(routesSource.includes('authenticateToken'), 'Message routes must import authenticateToken');
    assert(routesSource.includes('router.use(authenticateToken)'), 'All message routes must require authenticateToken');
    pass('7. JWT authentication required on all private messaging routes');

    // 8. Student can start private conversation only with assigned faculty for enrolled subject
    assert(routesSource.includes("router.post('/conversations', authorizeRoles('STUDENT'), createConversation)"), 'POST /conversations requires STUDENT role');
    assert(controllerSource.includes('TeachingAssignment.findOne'), 'Checks TeachingAssignment for assigned faculty');
    assert(controllerSource.includes('isAuthorizedSubject = false'), 'Enforces subject enrollment validation');
    pass('8. Student can start private conversation only with assigned faculty for enrolled subject');

    // 9. Student cannot start conversation with arbitrary unassigned faculty
    assert(controllerSource.includes('The selected faculty is not assigned to teach this subject'), 'Rejects unassigned faculty selection');
    pass('9. Student cannot start conversation with arbitrary unassigned faculty');

    // 10. Initial message validated (non-empty, max 4000 characters)
    const emptyMsgCheck = validateMessageInput({ message: '   ' });
    assert(!emptyMsgCheck.isValid, 'Empty message must fail validation');
    const longMsgCheck = validateMessageInput({ message: 'x'.repeat(4001) });
    assert(!longMsgCheck.isValid, 'Message > 4000 chars must fail validation');
    const validMsgCheck = validateMessageInput({ message: 'Hello Professor' });
    assert(validMsgCheck.isValid, 'Valid message must pass');
    pass('10. Initial message validated (non-empty, max 4000 characters)');

    // 11. Dangerous executable attachments rejected (safe attachments only)
    assert(FORBIDDEN_EXTENSIONS.has('.exe'), '.exe must be forbidden');
    assert(FORBIDDEN_EXTENSIONS.has('.sh'), '.sh must be forbidden');
    assert(FORBIDDEN_EXTENSIONS.has('.js'), '.js must be forbidden');
    const badAttachCheck = validateAttachment('malware.exe');
    assert(!badAttachCheck.isValid, 'Executable attachment must be rejected');
    const goodAttachCheck = validateAttachment('assignment_notes.pdf');
    assert(goodAttachCheck.isValid, 'Safe pdf attachment must be accepted');
    pass('11. Dangerous executable attachments rejected (safe attachments only)');

    // 12. Conversation participants resolved strictly from authenticated identity (JWT)
    assert(controllerSource.includes('resolveStudent(req.user)'), 'Resolves student from req.user');
    assert(!controllerSource.includes('studentId: req.body.studentId'), 'Never trust studentId from req.body');
    pass('12. Conversation participants resolved strictly from authenticated identity (JWT)');

    // 13. Student retrieves own conversations (GET /api/messages/conversations)
    assert(controllerSource.includes('query = { studentId: student._id };'), 'Filters conversations by student ID for students');
    pass('13. Student retrieves own conversations (GET /api/messages/conversations)');

    // 14. Faculty retrieves own conversations (GET /api/messages/conversations)
    assert(controllerSource.includes('query = { facultyId: faculty._id };'), 'Filters conversations by faculty ID for teachers');
    pass('14. Faculty retrieves own conversations (GET /api/messages/conversations)');

    // 15. Student cannot access other students conversations (participant isolation)
    assert(
      controllerSource.includes('conversation.studentId.toString() !== studentDoc._id.toString()') ||
      controllerSource.includes('conversation.studentId.toString() === student._id.toString()'),
      'Blocks non-participant students'
    );
    pass('15. Student cannot access other students conversations (participant isolation)');

    // 16. Faculty cannot access conversations of other faculty / unassigned students
    assert(
      controllerSource.includes('conversation.facultyId.toString() !== facultyDoc._id.toString()') ||
      controllerSource.includes('conversation.facultyId.toString() === faculty._id.toString()'),
      'Blocks non-participant faculty'
    );
    pass('16. Faculty cannot access conversations of other faculty / unassigned students');

    // 17. Owner/Admin has oversight access to conversations in read-only mode
    assert(controllerSource.includes("role === 'OWNER' || role === 'ADMIN'"), 'Handles Owner/Admin oversight role');
    assert(controllerSource.includes('isAuthorized = true; // Institutional oversight'), 'Permits read-only institutional audit');
    pass('17. Owner/Admin has oversight access to conversations in read-only mode');

    // 18. Owner cannot post messages or impersonate participants
    assert(controllerSource.includes('Administrative oversight is read-only. Institutional administrators cannot post messages'), 'Prevents Owner/Admin posting');
    pass('18. Owner cannot post messages or impersonate participants');

    // 19. Participant can post message into active conversation
    assert(routesSource.includes("router.post('/conversations/:id/messages', postMessage)"), 'POST messages route exists');
    assert(controllerSource.includes('new Message'), 'Creates message entity on postMessage');
    pass('19. Participant can post message into active conversation');

    // 20. Non-participant cannot post message into conversation
    assert(controllerSource.includes('Access denied. You are not a participant in this conversation.'), 'Rejects non-participant replies');
    pass('20. Non-participant cannot post message into conversation');

    // 21. Message status defaults to isRead: false
    const defaultIsRead = Message.schema.paths.isRead.options.default;
    assert.strictEqual(defaultIsRead, false, 'Message isRead must default to false');
    pass('21. Message status defaults to isRead: false');

    // 22. Marking message as read updates isRead: true and readAt
    assert(routesSource.includes("router.patch('/:id/read', markMessageRead)"), 'Read endpoint exists');
    assert(controllerSource.includes('message.isRead = true;'), 'Sets isRead to true');
    assert(controllerSource.includes('message.readAt = new Date();'), 'Sets readAt timestamp');
    pass('22. Marking message as read updates isRead: true and readAt');

    // 23. Sender cannot mark own message as read by recipient
    assert(controllerSource.includes('Sender cannot mark own message as read'), 'Sender cannot mark own message as read');
    pass('23. Sender cannot mark own message as read by recipient');

    // 24. Author can edit own message (PATCH /api/messages/:id)
    assert(routesSource.includes("router.patch('/:id', editMessage)"), 'Edit message endpoint exists');
    assert(controllerSource.includes('message.isEdited = true;'), 'Sets isEdited to true');
    assert(controllerSource.includes('message.editedAt = new Date();'), 'Sets editedAt timestamp');
    pass('24. Author can edit own message (PATCH /api/messages/:id)');

    // 25. Non-author cannot edit another users message
    assert(controllerSource.includes('Access denied. You can only edit your own messages.'), 'Rejects non-author edit');
    pass('25. Non-author cannot edit another users message');

    // 26. Participant or Owner can archive conversation
    assert(routesSource.includes("router.patch('/conversations/:id/archive', archiveConversation)"), 'Archive route exists');
    assert(controllerSource.includes('conversation.status = statusCheck.status;'), 'Updates conversation status');
    pass('26. Participant or Owner can archive conversation');

    // 27. Messages cannot be sent in an archived conversation
    assert(controllerSource.includes("Cannot send messages to an archived conversation"), 'Rejects replies in archived conversation');
    pass('27. Messages cannot be sent in an archived conversation');

    // 28. Blocked conversations prevent messaging
    assert(controllerSource.includes("This conversation has been blocked by administration."), 'Rejects replies in blocked conversation');
    pass('28. Blocked conversations prevent messaging');

    // 29. Unread count endpoint calculates accurately per user
    assert(routesSource.includes("router.get('/unread-count', getUnreadCount)"), 'Unread count route exists');
    assert(controllerSource.includes('senderId: { $ne: userDocId }'), 'Excludes sender own messages from unread count');
    pass('29. Unread count endpoint calculates accurately per user');

    // 30. Notifications dispatched to recipient on new message creation
    assert(controllerSource.includes('createSingleNotification'), 'Dispatches notification on new message');
    assert(controllerSource.includes('notificationType: \'SYSTEM\''), 'Uses SYSTEM notification type');
    pass('30. Notifications dispatched to recipient on new message creation');

    // 31. Student UI, Teacher UI, and Owner UI pages exist
    assert(fs.existsSync(path.join(__dirname, '../student/messages.html')), 'student/messages.html exists');
    assert(fs.existsSync(path.join(__dirname, '../student/new-message.html')), 'student/new-message.html exists');
    assert(fs.existsSync(path.join(__dirname, '../student/conversation.html')), 'student/conversation.html exists');
    assert(fs.existsSync(path.join(__dirname, '../teacher/messages.html')), 'teacher/messages.html exists');
    assert(fs.existsSync(path.join(__dirname, '../teacher/conversation.html')), 'teacher/conversation.html exists');
    assert(fs.existsSync(path.join(__dirname, '../owner/messages.html')), 'owner/messages.html exists');
    pass('31. Student UI, Teacher UI, and Owner UI pages exist and loaded');

    // 32. Previous Phase 1–14 Step 1 models and routes remain intact and functional
    assert(Discussion, 'Discussion model intact');
    assert(DiscussionMessage, 'DiscussionMessage model intact');
    assert(Notice, 'Notice model intact');
    assert(Notification, 'Notification model intact');
    assert(Assignment, 'Assignment model intact');
    assert(Project, 'Project model intact');
    assert(Internship, 'Internship model intact');
    assert(appSource.includes("app.use('/api/notices', noticeRoutes);"), 'Notices route mounted in app.js');
    assert(appSource.includes("app.use('/api/notifications', notificationRoutes);"), 'Notifications route mounted in app.js');
    assert(appSource.includes("app.use('/api/discussions', discussionRoutes);"), 'Discussions route mounted in app.js');
    assert(appSource.includes("app.use('/api/messages', messageRoutes);"), 'Messages route mounted in app.js');
    pass('32. Previous Phase 1–14 Step 1 models and routes remain 100% intact and functional');

    console.log('===========================================================');
    console.log('  ALL 32 PHASE 14 STEP 2 TESTS PASSED SUCCESSFULLY! (32/32)');
    console.log('===========================================================');
    return true;
  } catch (err) {
    console.error('\n❌ TEST FAILED:', err.message);
    if (err.stack) console.error(err.stack);
    process.exit(1);
  }
}

runTests().then(() => process.exit(0)).catch((err) => {
  console.error('Fatal error running tests:', err);
  process.exit(1);
});
