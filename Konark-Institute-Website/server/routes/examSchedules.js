const express = require('express');
const router = express.Router();
const authenticateToken = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/role');
const {
  createExamSchedule,
  getExamSchedules,
  getExamScheduleById,
  updateExamSchedule,
  updateExamScheduleStatus,
  deleteExamSchedule,
  getExamCalendar,
} = require('../controllers/examScheduleController');

router.use(authenticateToken);

// Exam Calendar endpoint (accessible to all authenticated users)
router.get('/calendar', getExamCalendar);

// List schedules with filters (Owner, Teacher)
router.get('/', authorizeRoles('OWNER', 'TEACHER'), getExamSchedules);

// Create schedule (Owner only)
router.post('/', authorizeRoles('OWNER'), createExamSchedule);

// Get single schedule details
router.get('/:id', authorizeRoles('OWNER', 'TEACHER'), getExamScheduleById);

// Update schedule (Owner only)
router.put('/:id', authorizeRoles('OWNER'), updateExamSchedule);

// Update schedule status (Owner only)
router.patch('/:id/status', authorizeRoles('OWNER'), updateExamScheduleStatus);

// Delete schedule (Owner only)
router.delete('/:id', authorizeRoles('OWNER'), deleteExamSchedule);

module.exports = router;
