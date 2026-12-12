const express = require('express');
const router = express.Router();

const authenticateToken = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/role');

const {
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
} = require('../controllers/attendanceController');

// All attendance routes require valid JWT authentication
router.use(authenticateToken);

// =================================================================
// 1. FACULTY ATTENDANCE ROUTES
// =================================================================
router.get('/my-classes', authorizeRoles('TEACHER', 'OWNER'), getMyClasses);
router.get('/roster', authorizeRoles('TEACHER', 'OWNER'), getClassRoster);
router.post('/bulk', authorizeRoles('TEACHER', 'OWNER'), markBulkAttendance);
router.put('/bulk', authorizeRoles('TEACHER', 'OWNER'), updateBulkAttendance);
router.get('/history', authorizeRoles('TEACHER', 'OWNER'), getFacultyAttendanceHistory);
router.get('/summary', authorizeRoles('TEACHER', 'OWNER'), getFacultyAttendanceSummary);

// =================================================================
// 2. STUDENT SELF ATTENDANCE ALIAS ROUTES
// =================================================================
router.get('/student/me', authorizeRoles('STUDENT'), getStudentSelfAttendance);
router.get('/student/me/summary', authorizeRoles('STUDENT'), getStudentSelfAttendanceSummary);
router.get('/student/me/subjects', authorizeRoles('STUDENT'), getStudentSelfAttendanceSubjects);
router.get('/student/me/history', authorizeRoles('STUDENT'), getStudentSelfAttendanceHistory);

// =================================================================
// 3. OWNER / ADMIN ATTENDANCE ROUTES
// =================================================================
router.get('/admin', authorizeRoles('OWNER'), getAdminAttendance);
router.get('/admin/summary', authorizeRoles('OWNER'), getAdminAttendanceSummary);
router.get('/admin/student/:id', authorizeRoles('OWNER'), getAdminStudentAttendance);
router.get('/admin/class', authorizeRoles('OWNER'), getAdminClassAttendance);
router.put('/admin/record/:id', authorizeRoles('OWNER'), correctAttendanceRecord);
router.put('/admin/session/lock', authorizeRoles('OWNER'), lockAttendanceSession);

module.exports = router;
