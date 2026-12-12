/**
 * Konark Institute of Science and Technology (KIST)
 * Project Routes - Phase 12 Step 3
 * Student Project Management & Faculty Mentor Review Endpoints
 */

const express = require('express');
const router = express.Router();

const authenticateToken = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/role');

const {
  createProject,
  getMyProjects,
  getProjectById,
  updateProject,
  updateProjectStatus,
  archiveProject,
  getAllProjects,
  getAvailableMentors,
} = require('../controllers/projectController');

// All project routes require valid authentication
router.use(authenticateToken);

// Available active mentors dropdown
router.get('/mentors/available', getAvailableMentors);

// Student personal projects
router.get('/my', authorizeRoles('STUDENT'), getMyProjects);

// Student project creation
router.post('/', authorizeRoles('STUDENT'), createProject);

// Owner institutional project listing & filters
router.get('/', authorizeRoles('OWNER'), getAllProjects);

// Single project access
router.get('/:id', getProjectById);
router.put('/:id', authorizeRoles('STUDENT', 'OWNER'), updateProject);
router.patch('/:id/status', authorizeRoles('STUDENT', 'TEACHER', 'OWNER'), updateProjectStatus);
router.delete('/:id', authorizeRoles('STUDENT', 'OWNER'), archiveProject);

module.exports = router;
