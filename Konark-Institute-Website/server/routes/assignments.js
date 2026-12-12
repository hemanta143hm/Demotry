/**
 * Konark Institute of Science and Technology (KIST)
 * Assignment Routes - Phase 12 Foundation
 */

const express = require('express');
const router = express.Router();

const authenticateToken = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/role');

const {
  createAssignment,
  getAssignments,
  getMyAssignments,
  getStudentAssignments,
  getAssignmentById,
  updateAssignment,
  updateAssignmentStatus,
} = require('../controllers/assignmentController');

const {
  getAssignmentSubmissions,
} = require('../controllers/assignmentSubmissionController');

// All assignment routes require authentication
router.use(authenticateToken);

// Faculty / Owner assignment management
router.post('/', authorizeRoles('TEACHER', 'OWNER'), createAssignment);
router.get('/', authorizeRoles('TEACHER', 'OWNER'), getAssignments);
router.get('/my', authorizeRoles('TEACHER', 'OWNER'), getMyAssignments);
router.get('/student/me', authorizeRoles('STUDENT', 'OWNER'), getStudentAssignments);

// Single assignment details
router.get('/:id', getAssignmentById);
router.get('/:id/submissions', authorizeRoles('TEACHER', 'OWNER'), getAssignmentSubmissions);
router.put('/:id', authorizeRoles('TEACHER', 'OWNER'), updateAssignment);
router.patch('/:id/status', authorizeRoles('TEACHER', 'OWNER'), updateAssignmentStatus);

module.exports = router;
