const express = require('express');
const router = express.Router();
const authenticateToken = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/role');
const {
  createNotice,
  getNotices,
  getOwnerNotices,
  getNoticeStats,
  getNoticeById,
  getMyNotices,
  getUnreadNoticeCount,
  markNoticeAsRead,
  updateNotice,
  updateNoticeStatus,
  downloadNoticeAttachment,
} = require('../controllers/noticeController');

// Secure Attachment Download
router.get('/download/:ref', authenticateToken, downloadNoticeAttachment);

// Owner Dashboard Overview
router.get('/owner', authenticateToken, authorizeRoles('OWNER'), getOwnerNotices);

// General Notice Statistics
router.get('/stats', authenticateToken, getNoticeStats);

// Student & Faculty Applicable Notices (Audience Filtered)
router.get('/my', authenticateToken, getMyNotices);

// Unread Notice Count
router.get('/unread-count', authenticateToken, getUnreadNoticeCount);

// List Notices (Search & Filter)
router.get('/', authenticateToken, getNotices);

// Create Notice (Owner / Admin only)
router.post('/', authenticateToken, authorizeRoles('OWNER'), createNotice);

// Mark Notice As Read
router.post('/:id/read', authenticateToken, markNoticeAsRead);

// Get Notice Details
router.get('/:id', authenticateToken, getNoticeById);

// Update Notice (Owner / Admin only)
router.put('/:id', authenticateToken, authorizeRoles('OWNER'), updateNotice);

// Update Notice Status (Owner / Admin only)
router.patch('/:id/status', authenticateToken, authorizeRoles('OWNER'), updateNoticeStatus);

module.exports = router;
