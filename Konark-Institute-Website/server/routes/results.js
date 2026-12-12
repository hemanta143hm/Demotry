const express = require('express');
const router = express.Router();
const resultController = require('../controllers/resultController');
const authenticateToken = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/role');

// All results endpoints require authentication
router.use(authenticateToken);

// =================================================================
// Student Scoped Result Routes (PUBLISHED only)
// =================================================================
router.get('/students/me/results', authorizeRoles('STUDENT'), resultController.getStudentOwnResults);
router.get('/students/me/results/:semesterId', authorizeRoles('STUDENT'), resultController.getStudentOwnSemesterResult);
router.get('/students/me/cgpa', authorizeRoles('STUDENT'), resultController.getStudentOwnCGPA);

// =================================================================
// Faculty Scoped Results Route
// =================================================================
router.get('/faculty/me/results', authorizeRoles('TEACHER', 'OWNER'), resultController.getFacultyResults);

// =================================================================
// Owner Administrative Results Routes
// =================================================================
router.get('/results', authorizeRoles('OWNER'), resultController.getResults);
router.post('/results/generate', authorizeRoles('OWNER'), resultController.generateResults);
router.get('/results/student/:id', authorizeRoles('OWNER'), resultController.getStudentResults);
router.get('/results/:id', authorizeRoles('OWNER'), resultController.getResultById);
router.post('/results/:id/publish', authorizeRoles('OWNER'), resultController.publishResult);
router.post('/results/:id/unpublish', authorizeRoles('OWNER'), resultController.unpublishResult);

module.exports = router;
