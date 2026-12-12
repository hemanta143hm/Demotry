const express = require('express');
const router = express.Router();
const authenticateToken = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/role');
const {
  createExamination,
  getExaminations,
  getExaminationStats,
  getExaminationById,
  updateExamination,
  updateExaminationStatus,
  publishExamination,
} = require('../controllers/examinationController');

// All examination management routes require authentication
router.use(authenticateToken);

// Statistics for Owner Dashboard
router.get('/stats', authorizeRoles('OWNER'), getExaminationStats);

// List examinations (Owner, Faculty, Student can view published, but list is primarily Owner/Staff)
router.get('/', authorizeRoles('OWNER', 'TEACHER'), getExaminations);

// Create examination (Owner only)
router.post('/', authorizeRoles('OWNER'), createExamination);

// Single examination details
router.get('/:id', authorizeRoles('OWNER', 'TEACHER', 'STUDENT'), getExaminationById);

// Update examination (Owner only)
router.put('/:id', authorizeRoles('OWNER'), updateExamination);

// Status update (Owner only)
router.patch('/:id/status', authorizeRoles('OWNER'), updateExaminationStatus);

// Publish examination (Owner only)
router.post('/:id/publish', authorizeRoles('OWNER'), publishExamination);

module.exports = router;
