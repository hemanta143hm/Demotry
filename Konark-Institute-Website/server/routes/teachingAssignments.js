const express = require('express');
const router = express.Router();

const authenticateToken = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/role');
const {
  createTeachingAssignment,
  getTeachingAssignments,
  getTeachingAssignmentStats,
  getTeachingAssignmentById,
  updateTeachingAssignment,
  updateTeachingAssignmentStatus,
  deleteTeachingAssignment,
  getMyTeachingAssignments,
} = require('../controllers/teachingAssignmentController');

// All routes require valid JWT authentication
router.use(authenticateToken);

// Faculty Self Teaching Assignments Endpoint (TEACHER only)
router.get('/me', authorizeRoles('TEACHER'), getMyTeachingAssignments);

// Owner / Admin Management Endpoints
router.get('/stats', authorizeRoles('OWNER'), getTeachingAssignmentStats);
router.get('/', authorizeRoles('OWNER'), getTeachingAssignments);
router.post('/', authorizeRoles('OWNER'), createTeachingAssignment);

router.get('/:id', authorizeRoles('OWNER'), getTeachingAssignmentById);
router.put('/:id', authorizeRoles('OWNER'), updateTeachingAssignment);
router.patch('/:id/status', authorizeRoles('OWNER'), updateTeachingAssignmentStatus);
router.delete('/:id', authorizeRoles('OWNER'), deleteTeachingAssignment);

module.exports = router;
