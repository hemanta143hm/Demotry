const express = require('express');
const router = express.Router();
const authenticateToken = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/role');
const {
  createExamRoom,
  getExamRooms,
  getExamRoomById,
  updateExamRoom,
  updateExamRoomStatus,
  deleteExamRoom,
} = require('../controllers/examRoomController');

router.use(authenticateToken);

// List rooms (Owner can view all; Teacher/Staff can view active rooms)
router.get('/', authorizeRoles('OWNER', 'TEACHER'), getExamRooms);

// Create room (Owner only)
router.post('/', authorizeRoles('OWNER'), createExamRoom);

// Get single room details
router.get('/:id', authorizeRoles('OWNER', 'TEACHER'), getExamRoomById);

// Update room (Owner only)
router.put('/:id', authorizeRoles('OWNER'), updateExamRoom);

// Toggle room status (Owner only)
router.patch('/:id/status', authorizeRoles('OWNER'), updateExamRoomStatus);

// Delete room (Owner only)
router.delete('/:id', authorizeRoles('OWNER'), deleteExamRoom);

module.exports = router;
