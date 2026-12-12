/**
 * Konark Institute of Science and Technology (KIST)
 * Internship Routes - Phase 12 Step 4
 */

const express = require('express');
const router = express.Router();
const authenticateToken = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/role');
const {
  createInternship,
  getMyInternships,
  getInternshipById,
  updateInternship,
  updateInternshipStatus,
  verifyInternship,
  archiveInternship,
  getAllInternships,
} = require('../controllers/internshipController');

// All internship routes require authentication
router.use(authenticateToken);

// 1. Student personal endpoints
router.get('/my', authorizeRoles('STUDENT'), getMyInternships);
router.post('/', authorizeRoles('STUDENT'), createInternship);

// 2. Owner administrative listing & verification
router.get('/', authorizeRoles('OWNER'), getAllInternships);
router.patch('/:id/verification', authorizeRoles('OWNER'), verifyInternship);

// 3. Single internship retrieval & updates (ownership checked in controller)
router.get('/:id', authorizeRoles('STUDENT', 'TEACHER', 'OWNER'), getInternshipById);
router.put('/:id', authorizeRoles('STUDENT', 'OWNER'), updateInternship);
router.patch('/:id/status', authorizeRoles('STUDENT', 'OWNER'), updateInternshipStatus);
router.delete('/:id', authorizeRoles('STUDENT', 'OWNER'), archiveInternship);

module.exports = router;
