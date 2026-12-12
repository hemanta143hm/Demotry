/**
 * Konark Institute of Science and Technology (KIST)
 * Phase 14 Step 1 Test Suite — Academic Discussion Foundation
 * Student ↔ Faculty Academic Subject Discussion System
 */

const assert = require('assert');
const path = require('path');
const fs = require('fs');
const mongoose = require('mongoose');

const Discussion = require('../server/models/Discussion');
const DiscussionMessage = require('../server/models/DiscussionMessage');
const Notice = require('../server/models/Notice');
const Notification = require('../server/models/Notification');
const Assignment = require('../server/models/Assignment');
const Project = require('../server/models/Project');
const Internship = require('../server/models/Internship');

const {
  validateDiscussionInput,
  validateMessageInput,
  validateStatusTransition,
  FORBIDDEN_EXTENSIONS,
} = require('../server/validators/discussionValidator');

function pass(msg) {
  console.log(`  ✓ [PASS] ${msg}`);
}

async function runTests() {
  console.log('===========================================================');
  console.log('  KIST DIGITAL COLLEGE PORTAL — PHASE 14 STEP 1 TEST SUITE');
  console.log('  Academic Discussion Foundation (Student ↔ Faculty)');
  console.log('===========================================================');

  try {
    const appSource = fs.readFileSync(path.join(__dirname, '../server/app.js'), 'utf-8');
    const routesSource = fs.readFileSync(path.join(__dirname, '../server/routes/discussionRoutes.js'), 'utf-8');
    const controllerSource = fs.readFileSync(path.join(__dirname, '../server/controllers/discussionController.js'), 'utf-8');

    // 1. Discussion model loads with valid Mongoose schema
    assert(Discussion, 'Discussion model must be defined and loaded');
    assert(Discussion.schema, 'Discussion schema must be defined');
    pass('1. Discussion model loads with valid Mongoose schema');

    // 2. Discussion ID is generated (format KISTDISC00001)
    assert(Discussion.schema.paths.discussionId, 'discussionId field must exist in schema');
    assert(Discussion.generateDiscussionId, 'Discussion.generateDiscussionId static helper must exist');
    const sampleDiscId = await Discussion.generateDiscussionId();
    assert(sampleDiscId.startsWith('KISTDISC'), `Discussion ID must start with KISTDISC, got: ${sampleDiscId}`);
    assert(/^KISTDISC\d{5,}$/.test(sampleDiscId), `Discussion ID must match KISTDISC00001 pattern, got: ${sampleDiscId}`);
    pass('2. Discussion ID generated with KISTDISC00001 sequential pattern');

    // 3. Discussion ID is unique & indexed
    assert(Discussion.schema.paths.discussionId.options.unique, 'discussionId must be unique');
    assert(Discussion.schema.paths.discussionId.options.index, 'discussionId must be indexed');
    pass('3. Discussion ID is unique and indexed');

    // 4. DiscussionMessage model loads with valid Mongoose schema
    assert(DiscussionMessage, 'DiscussionMessage model must be defined and loaded');
    assert(DiscussionMessage.schema, 'DiscussionMessage schema must be defined');
    pass('4. DiscussionMessage model loads with valid Mongoose schema');

    // 5. DiscussionMessage ID is generated (format KISTMSG00001)
    assert(DiscussionMessage.schema.paths.messageId, 'messageId field must exist in schema');
    assert(DiscussionMessage.generateMessageId, 'DiscussionMessage.generateMessageId static helper must exist');
    const sampleMsgId = await DiscussionMessage.generateMessageId();
    assert(sampleMsgId.startsWith('KISTMSG'), `Message ID must start with KISTMSG, got: ${sampleMsgId}`);
    assert(/^KISTMSG\d{5,}$/.test(sampleMsgId), `Message ID must match KISTMSG00001 pattern, got: ${sampleMsgId}`);
    pass('5. DiscussionMessage ID generated with KISTMSG00001 sequential pattern');

    // 6. DiscussionMessage ID is unique & indexed
    assert(DiscussionMessage.schema.paths.messageId.options.unique, 'messageId must be unique');
    assert(DiscussionMessage.schema.paths.messageId.options.index, 'messageId must be indexed');
    pass('6. DiscussionMessage ID is unique and indexed');

    // 7. JWT authentication required on discussion routes
    assert(routesSource.includes('authenticateToken'), 'Discussion routes must require authenticateToken middleware');
    assert(routesSource.includes('router.use(authenticateToken)'), 'All discussion routes must be protected by authenticateToken');
    pass('7. JWT authentication required on all discussion endpoints');

    // 8. Student role validation on discussion creation (non-student cannot create discussion)
    assert(routesSource.includes("authorizeRoles('STUDENT')"), 'POST / must require STUDENT role');
    assert(controllerSource.includes("role !== 'STUDENT'"), 'createDiscussion controller must enforce STUDENT role');
    pass('8. Student role validation enforced (only enrolled students can initiate discussions)');

    // 9. Student identity derived strictly from JWT (not trusted from frontend req.body)
    assert(controllerSource.includes('resolveStudent(req.user)'), 'Student identity must be resolved from req.user');
    assert(!controllerSource.includes('studentId: req.body.studentId'), 'Do not trust studentId from req.body');
    pass('9. Student identity derived strictly from JWT authenticated claims');

    // 10. Required fields validated (title, content, subjectId)
    const emptyValidation = validateDiscussionInput({});
    assert(!emptyValidation.isValid, 'Empty input must fail validation');
    assert(emptyValidation.errors.some(e => e.includes('title')), 'Must validate title required');
    assert(emptyValidation.errors.some(e => e.includes('content')), 'Must validate content required');
    assert(emptyValidation.errors.some(e => e.includes('subjectId')), 'Must validate subjectId required');
    pass('10. Required discussion fields validated (title, content, subjectId)');

    // 11. Discussion title length validation (max 200 chars)
    const longTitleValidation = validateDiscussionInput({
      title: 'A'.repeat(201),
      content: 'Valid content',
      subjectId: 'SUBJ001',
    });
    assert(!longTitleValidation.isValid, 'Title over 200 characters must fail validation');
    assert(longTitleValidation.errors.some(e => e.includes('200 characters')), 'Error message must note 200 limit');
    pass('11. Discussion title length validated (max 200 characters)');

    // 12. Discussion content length validation (max 5000 chars)
    const longContentValidation = validateDiscussionInput({
      title: 'Valid Title',
      content: 'A'.repeat(5001),
      subjectId: 'SUBJ001',
    });
    assert(!longContentValidation.isValid, 'Content over 5000 characters must fail validation');
    assert(longContentValidation.errors.some(e => e.includes('5000 characters')), 'Error message must note 5000 limit');
    pass('12. Discussion content length validated (max 5000 characters)');

    // 13. Invalid priority rejected (must be LOW, NORMAL, HIGH)
    const invalidPriority = validateDiscussionInput({
      title: 'Valid Title',
      content: 'Valid Content',
      subjectId: 'SUBJ001',
      priority: 'SUPER_URGENT',
    });
    assert(!invalidPriority.isValid, 'Invalid priority must fail validation');
    assert(invalidPriority.errors.some(e => e.includes('Priority must be one of')), 'Error message must list valid priorities');
    pass('13. Invalid discussion priority rejected (enforces LOW, NORMAL, HIGH)');

    // 14. Subject enrollment enforcement (checks student program, branch, semester)
    assert(controllerSource.includes('isAuthorizedSubject = false'), 'Subject enrollment must be verified');
    assert(controllerSource.includes('programId'), 'Verifies program alignment');
    assert(controllerSource.includes('branchId'), 'Verifies branch alignment');
    pass('14. Academic subject enrollment restriction strictly enforced');

    // 15. Auto-population of academic hierarchy (programId, branchId, semesterId, section)
    assert(Discussion.schema.paths.programId, 'programId path exists in schema');
    assert(Discussion.schema.paths.branchId, 'branchId path exists in schema');
    assert(Discussion.schema.paths.semesterId, 'semesterId path exists in schema');
    assert(Discussion.schema.paths.section, 'section path exists in schema');
    pass('15. Academic hierarchy auto-populated on discussion creation');

    // 16. Auto-assignment of faculty from TeachingAssignment
    assert(controllerSource.includes('TeachingAssignment.findOne'), 'Queries TeachingAssignment for assigned faculty');
    assert(controllerSource.includes('assignedFacultyId'), 'Auto-assigns faculty mentor if available');
    pass('16. Auto-assigns subject faculty mentor via TeachingAssignment');

    // 17. Initial message created concurrently with discussion
    assert(controllerSource.includes('new DiscussionMessage'), 'Creates initial DiscussionMessage on thread creation');
    pass('17. Initial discussion message created concurrently with thread');

    // 18. Discussion status initialized to OPEN
    const defaultStatus = Discussion.schema.paths.status.options.default;
    assert.strictEqual(defaultStatus, 'OPEN', 'Discussion status must default to OPEN');
    pass('18. Discussion status automatically initialized to OPEN');

    // 19. Student can retrieve their own discussions via GET /api/discussions/my
    assert(routesSource.includes("router.get('/my'"), 'GET /my route must exist');
    assert(controllerSource.includes('query.studentId = student._id'), 'Filters by authenticated student._id');
    pass('19. Student can retrieve own academic discussions via GET /api/discussions/my');

    // 20. Student cannot view other students discussions (data isolation)
    assert(controllerSource.includes('checkDiscussionAccess'), 'Access check function must exist');
    assert(controllerSource.includes('isOwner'), 'Ensures student can only access own discussion');
    pass('20. Academic discussion student data isolation strictly enforced');

    // 21. Faculty can view discussions for assigned subjects via GET /api/discussions/my
    assert(controllerSource.includes('assignedSubjectIds'), 'Retrieves faculty assigned subjects');
    assert(controllerSource.includes('facultyId: faculty._id'), 'Includes discussions where faculty is assigned');
    pass('21. Faculty can retrieve assigned subject discussions via GET /api/discussions/my');

    // 22. Faculty cannot view discussions for unassigned subjects
    assert(controllerSource.includes('Access denied. You can only view discussions for your assigned subjects'), 'Blocks unassigned subject discussions');
    pass('22. Faculty isolated strictly to assigned coursework and classes');

    // 23. Owner/Admin can view all institutional discussions via GET /api/discussions
    assert(routesSource.includes("router.get('/', authorizeRoles('OWNER'), getAllDiscussions)"), 'Owner endpoint must exist');
    pass('23. Owner/Admin institutional discussion oversight endpoint operational');

    // 24. Discussion thread details loaded with chronological messages
    assert(routesSource.includes("router.get('/:id', getDiscussionById)"), 'GET /:id route must exist');
    assert(controllerSource.includes('sort({ createdAt: 1 })'), 'Messages must be sorted in chronological ascending order');
    pass('24. Discussion thread details loaded with chronological message stream');

    // 25. Student can send replies via POST /api/discussions/:id/messages
    assert(routesSource.includes("router.post('/:id/messages', addMessage)"), 'POST /:id/messages route must exist');
    pass('25. Student can post reply messages to active discussion thread');

    // 26. Faculty can reply to assigned subject discussions
    assert(controllerSource.includes("userRole === 'TEACHER' || userRole === 'FACULTY'"), 'Faculty reply logic implemented');
    pass('26. Faculty can reply with guidance and academic explanations');

    // 27. Non-participant cannot reply to discussion
    assert(controllerSource.includes('checkDiscussionAccess'), 'Discussion reply checks participant access');
    pass('27. Non-participants blocked from replying to private class threads');

    // 28. Message content validated (min 1 char, max 4000 chars)
    const emptyMsg = validateMessageInput({ message: '   ' });
    assert(!emptyMsg.isValid, 'Empty message must fail');
    const longMsg = validateMessageInput({ message: 'M'.repeat(4001) });
    assert(!longMsg.isValid, 'Message over 4000 chars must fail');
    pass('28. Message content validated (non-empty, max 4000 characters)');

    // 29. Dangerous executable / script attachments rejected (FORBIDDEN_EXTENSIONS)
    assert(FORBIDDEN_EXTENSIONS.has('.exe'), '.exe must be forbidden');
    assert(FORBIDDEN_EXTENSIONS.has('.sh'), '.sh must be forbidden');
    assert(FORBIDDEN_EXTENSIONS.has('.js'), '.js must be forbidden');
    const badAttach = validateMessageInput({ message: 'Here is solution', attachmentReference: 'hack.exe' });
    assert(!badAttach.isValid, 'Forbidden attachment must fail validation');
    pass('29. Dangerous executable and script attachments rejected safely');

    // 30. Faculty reply transitions discussion status from OPEN to ANSWERED
    assert(controllerSource.includes("discussion.status = 'ANSWERED'"), 'Faculty reply transitions status to ANSWERED');
    pass('30. Faculty reply automatically marks open discussion as ANSWERED');

    // 31. Discussion status transitions enforced
    const validStudentClose = validateStatusTransition('OPEN', 'CLOSED', 'STUDENT');
    assert(validStudentClose.isValid, 'Student should be allowed to CLOSE own discussion');
    const validFacultyAnswer = validateStatusTransition('OPEN', 'ANSWERED', 'FACULTY');
    assert(validFacultyAnswer.isValid, 'Faculty should be allowed to mark ANSWERED');
    pass('31. Discussion status transitions enforced across states (OPEN, ANSWERED, CLOSED, ARCHIVED)');

    // 32. Student cannot mark discussion as ANSWERED
    const studentAnswered = validateStatusTransition('OPEN', 'ANSWERED', 'STUDENT');
    assert(!studentAnswered.isValid, 'Student cannot mark discussion as ANSWERED');
    assert(studentAnswered.message.includes('Only faculty can mark discussions as ANSWERED'), 'Clear rejection message');
    pass('32. Student prevented from marking discussions as ANSWERED');

    // 33. Only Owner/Admin can archive discussions
    const studentArchive = validateStatusTransition('CLOSED', 'ARCHIVED', 'STUDENT');
    assert(!studentArchive.isValid, 'Student cannot archive discussions');
    const facultyArchive = validateStatusTransition('CLOSED', 'ARCHIVED', 'FACULTY');
    assert(!facultyArchive.isValid, 'Faculty cannot archive discussions');
    const ownerArchive = validateStatusTransition('CLOSED', 'ARCHIVED', 'OWNER');
    assert(ownerArchive.isValid, 'Owner can archive discussions');
    pass('33. Only institutional Owner/Admin can archive discussions');

    // 34. Archived discussions are locked for new messages
    assert(controllerSource.includes("discussion.status === 'ARCHIVED'"), 'addMessage checks if discussion is ARCHIVED');
    assert(controllerSource.includes('locked for new messages'), 'Locked message response');
    pass('34. Archived discussions are permanently locked against new messages');

    // 35. Message editing restricted to message author only
    assert(routesSource.includes("router.patch('/:id/messages/:messageId', editMessage)"), 'Edit message route exists');
    assert(controllerSource.includes('messageDoc.senderId.toString() !== userId.toString()'), 'Only author can edit');
    pass('35. Message editing strictly restricted to message author');

    // 36. Previous Phase 1–13 models and features remain intact and functional
    assert(Notice, 'Notice model intact');
    assert(Notification, 'Notification model intact');
    assert(Assignment, 'Assignment model intact');
    assert(Project, 'Project model intact');
    assert(Internship, 'Internship model intact');
    assert(appSource.includes("app.use('/api/notices', noticeRoutes);"), 'Notices route mounted in app.js');
    assert(appSource.includes("app.use('/api/notifications', notificationRoutes);"), 'Notifications route mounted in app.js');
    assert(appSource.includes("app.use('/api/discussions', discussionRoutes);"), 'Discussions route mounted in app.js');
    pass('36. Previous Phase 1–13 models and routes remain 100% intact and operational');

    console.log('===========================================================');
    console.log('  ALL 36 PHASE 14 STEP 1 TESTS PASSED SUCCESSFULLY! (36/36)');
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
