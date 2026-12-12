const express = require('express');
const router = express.Router();

const authenticateToken = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/role');
const {
  createSubject,
  getSubjects,
  getSubjectById,
  updateSubject,
  updateSubjectStatus,
  getSubjectStats,
} = require('../controllers/subjectController');

// All Subject endpoints require authentication
router.use(authenticateToken);

// Read endpoints
router.get('/stats', authorizeRoles('OWNER'), getSubjectStats);
router.get('/', getSubjects);
router.get('/:id', getSubjectById);

// Owner-only mutating endpoints
router.post('/', authorizeRoles('OWNER'), createSubject);
router.put('/:id', authorizeRoles('OWNER'), updateSubject);
router.patch('/:id/status', authorizeRoles('OWNER'), updateSubjectStatus);

module.exports = router;
