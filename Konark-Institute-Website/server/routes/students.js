const express = require('express');
const router = express.Router();

const authenticateToken = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/role');
const {
  createStudent,
  getStudents,
  getStudentStats,
  getStudentById,
  updateStudent,
  updateStudentStatus,
  resetStudentPassword,
} = require('../controllers/studentController');
const {
  getStudentSelfProfile,
  updateStudentSelfProfile,
  getStudentSelfSubjects,
} = require('../controllers/studentPortalController');
const { getStudentMaterials } = require('../controllers/studyMaterialController');
const { getStudentSyllabus } = require('../controllers/syllabusController');
const {
  getStudentSelfAttendance,
  getStudentSelfAttendanceSummary,
  getStudentSelfAttendanceSubjects,
  getStudentSelfAttendanceHistory,
} = require('../controllers/attendanceController');
const {
  getStudentExaminations,
  getStudentExamSchedule,
} = require('../controllers/examScheduleController');
const { getStudentAssignments } = require('../controllers/assignmentController');

// All student routes require valid JWT authentication
router.use(authenticateToken);

// Student Self-Profile & Portal Routes (Phase 6, Phase 8, Phase 9 & Phase 10)
router.get('/me', getStudentSelfProfile);
router.put('/me', updateStudentSelfProfile);
router.get('/me/subjects', getStudentSelfSubjects);
router.get('/me/materials', getStudentMaterials);
router.get('/me/syllabus', getStudentSyllabus);
router.get('/me/attendance', getStudentSelfAttendance);
router.get('/me/attendance/summary', getStudentSelfAttendanceSummary);
router.get('/me/attendance/subjects', getStudentSelfAttendanceSubjects);
router.get('/me/attendance/history', getStudentSelfAttendanceHistory);
router.get('/me/examinations', getStudentExaminations);
router.get('/me/exam-schedule', getStudentExamSchedule);
router.get('/me/assignments', getStudentAssignments);

// Owner/Admin Management Endpoints
router.get('/stats', authorizeRoles('OWNER'), getStudentStats);
router.get('/', authorizeRoles('OWNER'), getStudents);
router.post('/', authorizeRoles('OWNER'), createStudent);

router.get('/:id', authorizeRoles('OWNER'), getStudentById);
router.put('/:id', authorizeRoles('OWNER'), updateStudent);
router.patch('/:id/status', authorizeRoles('OWNER'), updateStudentStatus);
router.post('/:id/reset-password', authorizeRoles('OWNER'), resetStudentPassword);

module.exports = router;
