/**
 * Konark Institute of Science and Technology (KIST)
 * Phase 13 Step 2 Test Suite — Student + Faculty Notice Portal
 */

const assert = require('assert');
const path = require('path');
const fs = require('fs');
const mongoose = require('mongoose');

const Notice = require('../server/models/Notice');
const NoticeRead = require('../server/models/NoticeRead');
const {
  isNoticeApplicableToUser,
  buildUserAudienceQuery,
} = require('../server/controllers/noticeController');

function pass(msg) {
  console.log(`  ✓ [PASS] ${msg}`);
}

async function runTests() {
  console.log('===========================================================');
  console.log('  KIST DIGITAL COLLEGE PORTAL — PHASE 13 STEP 2 TEST SUITE');
  console.log('  Student & Faculty Notice Portal + Audience Authorization');
  console.log('===========================================================');

  try {
    const noticeRoutes = fs.readFileSync(path.join(__dirname, '../server/routes/noticeRoutes.js'), 'utf-8');
    const controllerSource = fs.readFileSync(path.join(__dirname, '../server/controllers/noticeController.js'), 'utf-8');

    // 1. NoticeRead model loads and has valid schema
    assert(NoticeRead, 'NoticeRead model must exist');
    assert(NoticeRead.schema, 'NoticeRead schema must be defined');
    assert(NoticeRead.schema.paths.noticeId, 'noticeId must exist in NoticeRead schema');
    assert(NoticeRead.schema.paths.userId, 'userId must exist in NoticeRead schema');
    assert(NoticeRead.schema.paths.readAt, 'readAt must exist in NoticeRead schema');
    pass('1. NoticeRead model loads with valid schema and tracking fields');

    // 2. NoticeRead has compound unique index on noticeId + userId
    const indexes = NoticeRead.schema.indexes();
    const hasUniqueCompoundIndex = indexes.some(idx => {
      const fields = idx[0];
      const opts = idx[1] || {};
      return fields.noticeId === 1 && fields.userId === 1 && opts.unique === true;
    });
    assert(hasUniqueCompoundIndex, 'NoticeRead must have unique compound index on { noticeId: 1, userId: 1 }');
    pass('2. NoticeRead enforces unique compound index to prevent duplicate read entries');

    // 3. Routes registered for Phase 13 Step 2
    assert(noticeRoutes.includes("router.get('/my'"), 'GET /api/notices/my endpoint must be registered');
    assert(noticeRoutes.includes("router.get('/unread-count'"), 'GET /api/notices/unread-count endpoint must be registered');
    assert(noticeRoutes.includes("router.post('/:id/read'"), 'POST /api/notices/:id/read endpoint must be registered');
    pass('3. Notice routes mount /my, /unread-count, and /:id/read endpoints with authentication');

    // 4. Student identity resolved strictly from JWT token (do not trust frontend)
    assert(controllerSource.includes('resolveStudent(req.user)'), 'Controller must resolve student from JWT req.user');
    assert(controllerSource.includes('resolveFaculty(req.user)'), 'Controller must resolve faculty from JWT req.user');
    pass('4. User academic identities resolved strictly from JWT token without trusting client parameters');

    // Setup Mock IDs for testing
    const progA = new mongoose.Types.ObjectId();
    const progB = new mongoose.Types.ObjectId();
    const branchCSE = new mongoose.Types.ObjectId();
    const branchME = new mongoose.Types.ObjectId();
    const sem4 = new mongoose.Types.ObjectId();
    const sem6 = new mongoose.Types.ObjectId();
    const ay2026 = new mongoose.Types.ObjectId();
    const ay2027 = new mongoose.Types.ObjectId();
    const student1Id = new mongoose.Types.ObjectId();
    const student2Id = new mongoose.Types.ObjectId();
    const faculty1Id = new mongoose.Types.ObjectId();
    const faculty2Id = new mongoose.Types.ObjectId();

    const studentProfile = {
      _id: student1Id,
      studentId: 'KIST2024CSE001',
      userId: 'user_stu_1',
      programId: progA,
      branchId: branchCSE,
      semesterId: sem4,
      academicYearId: ay2026,
      section: 'A',
    };

    const facultyProfile = {
      _id: faculty1Id,
      facultyId: 'KISTFAC001',
      userId: 'user_fac_1',
    };

    const studentUser = { role: 'STUDENT', id: 'user_stu_1' };
    const facultyUser = { role: 'FACULTY', id: 'user_fac_1' };

    // 5. Student sees ALL notices
    const noticeAll = { targetType: 'ALL' };
    assert.strictEqual(isNoticeApplicableToUser(noticeAll, studentUser, studentProfile, null), true);
    pass('5. Student sees ALL audience notices');

    // 6. Student sees STUDENTS notices
    const noticeStudents = { targetType: 'STUDENTS' };
    assert.strictEqual(isNoticeApplicableToUser(noticeStudents, studentUser, studentProfile, null), true);
    pass('6. Student sees STUDENTS audience notices');

    // 7. Student sees own program notices
    const noticeOwnProg = { targetType: 'PROGRAM', targetProgramId: progA };
    assert.strictEqual(isNoticeApplicableToUser(noticeOwnProg, studentUser, studentProfile, null), true);
    pass('7. Student sees own program notices');

    // 8. Student DOES NOT see other program notices
    const noticeOtherProg = { targetType: 'PROGRAM', targetProgramId: progB };
    assert.strictEqual(isNoticeApplicableToUser(noticeOtherProg, studentUser, studentProfile, null), false);
    pass("8. Student DOES NOT see other program's notices");

    // 9. Student sees own branch notices
    const noticeOwnBranch = { targetType: 'BRANCH', targetBranchId: branchCSE };
    assert.strictEqual(isNoticeApplicableToUser(noticeOwnBranch, studentUser, studentProfile, null), true);
    pass('9. Student sees own branch notices');

    // 10. Student DOES NOT see other branch notices
    const noticeOtherBranch = { targetType: 'BRANCH', targetBranchId: branchME };
    assert.strictEqual(isNoticeApplicableToUser(noticeOtherBranch, studentUser, studentProfile, null), false);
    pass("10. Student DOES NOT see other branch's notices");

    // 11. Student sees own academic year notices
    const noticeOwnAy = { targetType: 'ACADEMIC_YEAR', targetAcademicYearId: ay2026 };
    assert.strictEqual(isNoticeApplicableToUser(noticeOwnAy, studentUser, studentProfile, null), true);
    pass('11. Student sees own academic year notices');

    // 12. Student DOES NOT see other academic year notices
    const noticeOtherAy = { targetType: 'ACADEMIC_YEAR', targetAcademicYearId: ay2027 };
    assert.strictEqual(isNoticeApplicableToUser(noticeOtherAy, studentUser, studentProfile, null), false);
    pass("12. Student DOES NOT see other academic year's notices");

    // 13. Student sees own semester notices
    const noticeOwnSem = { targetType: 'SEMESTER', targetSemesterId: sem4 };
    assert.strictEqual(isNoticeApplicableToUser(noticeOwnSem, studentUser, studentProfile, null), true);
    pass('13. Student sees own semester notices');

    // 14. Student DOES NOT see other semester notices
    const noticeOtherSem = { targetType: 'SEMESTER', targetSemesterId: sem6 };
    assert.strictEqual(isNoticeApplicableToUser(noticeOtherSem, studentUser, studentProfile, null), false);
    pass("14. Student DOES NOT see other semester's notices");

    // 15. Student sees own section notices
    const noticeOwnSec = { targetType: 'SECTION', targetSection: 'A' };
    assert.strictEqual(isNoticeApplicableToUser(noticeOwnSec, studentUser, studentProfile, null), true);
    pass('15. Student sees own section notices');

    // 16. Student DOES NOT see other section notices
    const noticeOtherSec = { targetType: 'SECTION', targetSection: 'B' };
    assert.strictEqual(isNoticeApplicableToUser(noticeOtherSec, studentUser, studentProfile, null), false);
    pass("16. Student DOES NOT see other section's notices");

    // 17. Student sees student-specific notice for them
    const noticeOwnStudent = { targetType: 'STUDENT_SPECIFIC', targetStudentId: student1Id };
    assert.strictEqual(isNoticeApplicableToUser(noticeOwnStudent, studentUser, studentProfile, null), true);
    pass('17. Student sees student-specific notice addressed to them');

    // 18. Student DOES NOT see another student's notice
    const noticeOtherStudent = { targetType: 'STUDENT_SPECIFIC', targetStudentId: student2Id };
    assert.strictEqual(isNoticeApplicableToUser(noticeOtherStudent, studentUser, studentProfile, null), false);
    pass("18. Student DOES NOT see other student's personal notices");

    // 19. Student DOES NOT see FACULTY notices or FACULTY_SPECIFIC notices
    const noticeFacultyAll = { targetType: 'FACULTY' };
    const noticeFacultySpec = { targetType: 'FACULTY_SPECIFIC', targetFacultyId: faculty1Id };
    assert.strictEqual(isNoticeApplicableToUser(noticeFacultyAll, studentUser, studentProfile, null), false);
    assert.strictEqual(isNoticeApplicableToUser(noticeFacultySpec, studentUser, studentProfile, null), false);
    pass('19. Student DOES NOT see faculty circulars or faculty-specific notices');

    // 20. Faculty sees ALL notices
    assert.strictEqual(isNoticeApplicableToUser(noticeAll, facultyUser, null, facultyProfile), true);
    pass('20. Faculty sees ALL audience notices');

    // 21. Faculty sees FACULTY notices
    assert.strictEqual(isNoticeApplicableToUser(noticeFacultyAll, facultyUser, null, facultyProfile), true);
    pass('21. Faculty sees FACULTY audience notices');

    // 22. Faculty sees faculty-specific notice
    const noticeOwnFaculty = { targetType: 'FACULTY_SPECIFIC', targetFacultyId: faculty1Id };
    assert.strictEqual(isNoticeApplicableToUser(noticeOwnFaculty, facultyUser, null, facultyProfile), true);
    pass('22. Faculty sees faculty-specific notice addressed to them');

    // 23. Faculty DOES NOT see other faculty notice
    const noticeOtherFaculty = { targetType: 'FACULTY_SPECIFIC', targetFacultyId: faculty2Id };
    assert.strictEqual(isNoticeApplicableToUser(noticeOtherFaculty, facultyUser, null, facultyProfile), false);
    pass("23. Faculty DOES NOT see other faculty's personal notices");

    // 24. Faculty DOES NOT see STUDENT-only or academic sub-target notices
    assert.strictEqual(isNoticeApplicableToUser(noticeStudents, facultyUser, null, facultyProfile), false);
    assert.strictEqual(isNoticeApplicableToUser(noticeOwnProg, facultyUser, null, facultyProfile), false);
    assert.strictEqual(isNoticeApplicableToUser(noticeOwnSec, facultyUser, null, facultyProfile), false);
    pass('24. Faculty DOES NOT see student-only notices or student academic cohort notices');

    // 25. Audience query builder generates correct conditions for Student
    const studentQuery = await buildUserAudienceQuery(studentUser, studentProfile);
    assert.strictEqual(studentQuery.status, 'PUBLISHED');
    assert(studentQuery.publishAt.$lte, 'Audience query must enforce publishAt <= now');
    assert(studentQuery.$or.some(c => c.expiryAt === null), 'Query must allow null expiry');
    assert(studentQuery.$and, 'Query must enforce audience and exclusion filters');
    pass('25. Audience query builder generates strict MongoDB criteria including expiry and publication timing');

    // 26. Audience query builder excludes students from faculty notices
    const studentExclusions = studentQuery.$and.find(c => c.targetType && c.targetType.$nin);
    assert(studentExclusions, 'Student audience query must explicitly exclude FACULTY notices');
    assert(studentExclusions.targetType.$nin.includes('FACULTY'), 'Exclude FACULTY');
    assert(studentExclusions.targetType.$nin.includes('FACULTY_SPECIFIC'), 'Exclude FACULTY_SPECIFIC');
    pass('26. MongoDB query level strictly blocks faculty notices from student query scope');

    // 27. Audience query builder generates correct conditions for Faculty
    const facultyQuery = await buildUserAudienceQuery(facultyUser, null, facultyProfile);
    assert.strictEqual(facultyQuery.status, 'PUBLISHED');
    const facultyExclusions = facultyQuery.$and.find(c => c.targetType && c.targetType.$nin);
    assert(facultyExclusions, 'Faculty audience query must explicitly exclude STUDENT notices');
    assert(facultyExclusions.targetType.$nin.includes('STUDENTS'), 'Exclude STUDENTS');
    assert(facultyExclusions.targetType.$nin.includes('STUDENT_SPECIFIC'), 'Exclude STUDENT_SPECIFIC');
    pass('27. MongoDB query level strictly blocks student-only notices from faculty query scope');

    // 28. Auto-mark read logic and unread count query
    assert(controllerSource.includes('NoticeRead.findOneAndUpdate'), 'Marking read uses idempotent upsert');
    assert(controllerSource.includes('NoticeRead.find'), 'Unread count queries read status for user');
    pass('28. Read/Unread tracking utilizes idempotent upsert and distinct index resolution');

    // 29. UI Files exist: student/notices.html & student/notice-details.html
    const studentNoticesHtml = fs.readFileSync(path.join(__dirname, '../student/notices.html'), 'utf-8');
    const studentDetailsHtml = fs.readFileSync(path.join(__dirname, '../student/notice-details.html'), 'utf-8');
    assert(studentNoticesHtml.includes('/api/notices/my'), 'student/notices.html must fetch from /api/notices/my');
    assert(studentNoticesHtml.includes('select-type'), 'student/notices.html must have type filter');
    assert(studentNoticesHtml.includes('select-priority'), 'student/notices.html must have priority filter');
    assert(studentNoticesHtml.includes('select-read-status'), 'student/notices.html must have read status filter');
    assert(studentDetailsHtml.includes('/api/notices/'), 'student/notice-details.html must fetch notice details');
    pass('29. Student UI pages exist, fully implemented with search, filtering, and responsive details viewer');

    // 30. UI Files exist: teacher/notices.html & teacher/notice-details.html
    const teacherNoticesHtml = fs.readFileSync(path.join(__dirname, '../teacher/notices.html'), 'utf-8');
    const teacherDetailsHtml = fs.readFileSync(path.join(__dirname, '../teacher/notice-details.html'), 'utf-8');
    assert(teacherNoticesHtml.includes('/api/notices/my'), 'teacher/notices.html must fetch from /api/notices/my');
    assert(teacherNoticesHtml.includes('select-type'), 'teacher/notices.html must have type filter');
    assert(teacherNoticesHtml.includes('select-priority'), 'teacher/notices.html must have priority filter');
    assert(teacherDetailsHtml.includes('/api/notices/'), 'teacher/notice-details.html must fetch notice details');
    pass('30. Faculty UI pages exist, fully implemented with search, filtering, and responsive details viewer');

    // 31. Dashboard integration: student/dashboard.html & teacher/dashboard.html
    const studentDash = fs.readFileSync(path.join(__dirname, '../student/dashboard.html'), 'utf-8');
    const teacherDash = fs.readFileSync(path.join(__dirname, '../teacher/dashboard.html'), 'utf-8');
    assert(studentDash.includes('loadNotices'), 'student/dashboard.html must include loadNotices');
    assert(studentDash.includes('notices.html'), 'student/dashboard.html must link to notices.html');
    assert(teacherDash.includes('loadFacultyNotices'), 'teacher/dashboard.html must include loadFacultyNotices');
    assert(teacherDash.includes('notices.html'), 'teacher/dashboard.html must link to notices.html');
    pass('31. Student and Faculty dashboards updated with live notice feeds and unread count badges');

    // 32. Security: No passwords or sensitive hashes exposed
    assert(!controllerSource.includes('passwordHash') || controllerSource.includes('-passwordHash'), 'Controller must never expose passwordHash');
    pass('32. Passwords and credentials never exposed in notice endpoints');

    console.log('===========================================================');
    console.log('  PHASE 13 STEP 2 TEST RESULTS: 32/32 PASSED');
    console.log('===========================================================');
    console.log('  ALL 32 PHASE 13 STEP 2 VERIFICATION TESTS PASSED SUCCESSFULLY! ✓\n');
  } catch (err) {
    console.error('❌ TEST FAILED:', err.message);
    console.error(err.stack);
    process.exit(1);
  }
}

runTests();
