const express = require('express');
const router = express.Router();
const marksController = require('../controllers/marksController');
const authenticateToken = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/role');

// All marks endpoints require authentication
router.use(authenticateToken);

// =================================================================
// Faculty Scoped Marks Routes
// =================================================================
router.get('/faculty/me/marks', authorizeRoles('TEACHER', 'OWNER'), marksController.getFacultyMarks);
router.post('/faculty/me/marks', authorizeRoles('TEACHER', 'OWNER'), marksController.saveFacultyMarks);

// =================================================================
// Student Scoped Marks Route (PUBLISHED only)
// =================================================================
router.get('/students/me/marks', authorizeRoles('STUDENT'), marksController.getStudentMarks);

// =================================================================
// Owner Administrative Marks Routes
// =================================================================
router.get('/marks', authorizeRoles('OWNER'), marksController.getMarks);
router.post('/marks', authorizeRoles('OWNER'), marksController.createMarks);
router.patch('/marks/bulk-status', authorizeRoles('OWNER'), marksController.bulkUpdateStatus);
router.get('/marks/:id', authorizeRoles('OWNER'), marksController.getMarkById);
router.put('/marks/:id', authorizeRoles('OWNER'), marksController.updateMark);
router.patch('/marks/:id/status', authorizeRoles('OWNER'), marksController.updateMarkStatus);

module.exports = router;
