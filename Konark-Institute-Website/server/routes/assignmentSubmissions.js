/**
 * Konark Institute of Science and Technology (KIST)
 * Assignment Submission Routes - Phase 12 Step 2
 */

const express = require('express');
const router = express.Router();

const authenticateToken = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/role');

const {
  submitAssignment,
  getMySubmissions,
  getSubmissionById,
  updateSubmission,
  resubmitAssignment,
  evaluateSubmission,
  getInstitutionalSubmissions,
  downloadSubmissionFile,
} = require('../controllers/assignmentSubmissionController');

// All submission routes require authentication
router.use(authenticateToken);

// Student personal submissions
router.post('/', authorizeRoles('STUDENT'), submitAssignment);
router.get('/my', authorizeRoles('STUDENT'), getMySubmissions);

// Owner institutional overview
router.get('/owner/all', authorizeRoles('OWNER'), getInstitutionalSubmissions);

// Download file securely
router.get('/download/:reference', downloadSubmissionFile);

// Submission actions by ID
router.get('/:id', getSubmissionById);
router.put('/:id', authorizeRoles('STUDENT'), updateSubmission);
router.post('/:id/resubmit', authorizeRoles('STUDENT'), resubmitAssignment);
router.put('/:id/evaluate', authorizeRoles('TEACHER', 'OWNER'), evaluateSubmission);

module.exports = router;
