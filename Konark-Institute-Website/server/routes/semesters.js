const express = require('express');
const router = express.Router();

const authenticateToken = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/role');
const {
  createSemester,
  generateSemesters,
  getSemesters,
  getSemesterById,
  updateSemester,
  updateSemesterStatus,
  getSemesterStats,
} = require('../controllers/semesterController');

// All Semester endpoints require authentication
router.use(authenticateToken);

// Read endpoints
router.get('/stats', authorizeRoles('OWNER'), getSemesterStats);
router.get('/', getSemesters);
router.get('/:id', getSemesterById);

// Owner-only mutating endpoints
router.post('/', authorizeRoles('OWNER'), createSemester);
router.post('/generate', authorizeRoles('OWNER'), generateSemesters);
router.put('/:id', authorizeRoles('OWNER'), updateSemester);
router.patch('/:id/status', authorizeRoles('OWNER'), updateSemesterStatus);

module.exports = router;
