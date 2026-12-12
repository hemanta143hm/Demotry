const express = require('express');
const router = express.Router();

const authenticateToken = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/role');
const {
  createFaculty,
  getFaculty,
  getFacultyStats,
  getFacultyById,
  updateFaculty,
  updateFacultyStatus,
  resetFacultyPassword,
} = require('../controllers/facultyController');
const {
  getFacultySelfProfile,
  updateFacultySelfProfile,
  getFacultySelfSubjects,
  getFacultySelfClasses,
  getFacultySelfStats,
} = require('../controllers/facultyPortalController');
const { getFacultyMaterials } = require('../controllers/studyMaterialController');
const { getFacultySyllabus } = require('../controllers/syllabusController');
const {
  getFacultyExaminations,
  getFacultyExamSchedule,
} = require('../controllers/examScheduleController');
const {
  getFacultyMentoredProjects,
  getFacultyMentoredProjectById,
  reviewProject,
} = require('../controllers/projectController');
const {
  getFacultyMentoredInternships,
} = require('../controllers/internshipController');

// All faculty routes require valid JWT authentication
router.use(authenticateToken);

// Faculty Self-Profile & Portal Routes (TEACHER access only for their own data)
router.get('/me', getFacultySelfProfile);
router.put('/me', updateFacultySelfProfile);
router.get('/me/subjects', getFacultySelfSubjects);
router.get('/me/classes', getFacultySelfClasses);
router.get('/me/stats', getFacultySelfStats);
router.get('/me/materials', getFacultyMaterials);
router.get('/me/syllabus', getFacultySyllabus);
router.get('/me/examinations', getFacultyExaminations);
router.get('/me/exam-schedule', getFacultyExamSchedule);
router.get('/me/projects', authorizeRoles('TEACHER', 'OWNER'), getFacultyMentoredProjects);
router.get('/me/projects/:id', authorizeRoles('TEACHER', 'OWNER'), getFacultyMentoredProjectById);
router.put('/me/projects/:id/review', authorizeRoles('TEACHER', 'OWNER'), reviewProject);
router.get('/me/internships', authorizeRoles('TEACHER', 'OWNER'), getFacultyMentoredInternships);

// Owner/Admin Management Endpoints
router.get('/stats', authorizeRoles('OWNER'), getFacultyStats);

router.get('/', authorizeRoles('OWNER'), getFaculty);
router.post('/', authorizeRoles('OWNER'), createFaculty);

router.get('/:id', authorizeRoles('OWNER'), getFacultyById);
router.put('/:id', authorizeRoles('OWNER'), updateFaculty);
router.patch('/:id/status', authorizeRoles('OWNER'), updateFacultyStatus);
router.post('/:id/reset-password', authorizeRoles('OWNER'), resetFacultyPassword);

module.exports = router;
