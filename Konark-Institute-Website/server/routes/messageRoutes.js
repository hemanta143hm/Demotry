/**
 * Konark Institute of Science and Technology (KIST)
 * Message Routes - Phase 14 Step 2
 * Private Academic Messaging Endpoints
 */

const express = require('express');
const router = express.Router();
const authenticateToken = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/role');
const {
  getEligibleFaculty,
  createConversation,
  getConversations,
  getConversationById,
  postMessage,
  markMessageRead,
  editMessage,
  archiveConversation,
  getUnreadCount,
} = require('../controllers/messageController');

// All messaging endpoints strictly require JWT authentication
router.use(authenticateToken);

// Unread count across all conversations
router.get('/unread-count', getUnreadCount);

// Eligible faculty list for student to initiate conversations
router.get('/eligible-faculty', authorizeRoles('STUDENT'), getEligibleFaculty);

// Conversations management
router.post('/conversations', authorizeRoles('STUDENT'), createConversation);
router.get('/conversations', getConversations);
router.get('/conversations/:id', getConversationById);
router.post('/conversations/:id/messages', postMessage);
router.patch('/conversations/:id/archive', archiveConversation);

// Individual message operations
router.patch('/:id/read', markMessageRead);
router.patch('/:id', editMessage);

module.exports = router;
