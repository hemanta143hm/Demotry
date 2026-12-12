const express = require('express');
const router = express.Router();

const authenticateToken = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/role');
const {
  createSyllabus,
  getSyllabi,
  getSyllabusById,
  updateSyllabus,
  updateSyllabusStatus,
  getStudentSyllabus,
  getFacultySyllabus,
} = require('../controllers/syllabusController');

// All syllabus endpoints require authentication
router.use(authenticateToken);

// Role-specific shortcut routes
router.get('/student/me', authorizeRoles('STUDENT'), getStudentSyllabus);
router.get('/faculty/me', authorizeRoles('TEACHER'), getFacultySyllabus);

// General viewing (Owner, Faculty, Student)
router.get('/', getSyllabi);
router.get('/:id', getSyllabusById);

// Owner management routes
router.post('/', authorizeRoles('OWNER'), createSyllabus);
router.put('/:id', authorizeRoles('OWNER'), updateSyllabus);
router.patch('/:id/status', authorizeRoles('OWNER'), updateSyllabusStatus);

module.exports = router;
