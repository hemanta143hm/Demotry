const express = require('express');
const router = express.Router();
const authenticateToken = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/role');
const {
  getMyNotifications,
  getUnreadCount,
  getNotificationById,
  markNotificationAsRead,
  markAllAsRead,
  registerDeviceToken,
  unregisterDeviceToken,
  getOwnerNotificationStats,
} = require('../controllers/notificationController');

// All notification routes require authentication
router.use(authenticateToken);

// Owner monitoring stats
router.get('/owner/stats', authorizeRoles('OWNER'), getOwnerNotificationStats);

// Unread count
router.get('/unread-count', getUnreadCount);

// Read all notifications for authenticated user
router.post('/read-all', markAllAsRead);

// Device token registration / unregistration
router.post('/device-token', registerDeviceToken);
router.delete('/device-token', unregisterDeviceToken);

// List notifications (with search & filters: ?status=unread&page=1&limit=20)
router.get('/', getMyNotifications);

// Mark single notification as read
router.post('/:id/read', markNotificationAsRead);

// Get notification details (auto-marks as read)
router.get('/:id', getNotificationById);

module.exports = router;
