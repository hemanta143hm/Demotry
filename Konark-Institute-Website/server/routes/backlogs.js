const express = require('express');
const router = express.Router();
const backlogController = require('../controllers/backlogController');
const authenticateToken = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/role');

// All backlogs endpoints require authentication
router.use(authenticateToken);

// Student Scoped Backlog Route
router.get('/students/me/backlogs', authorizeRoles('STUDENT'), backlogController.getStudentOwnBacklogs);

// Owner Administrative Backlog Routes
router.get('/backlogs', authorizeRoles('OWNER'), backlogController.getBacklogs);
router.get('/backlogs/:id', authorizeRoles('OWNER'), backlogController.getBacklogById);

module.exports = router;
