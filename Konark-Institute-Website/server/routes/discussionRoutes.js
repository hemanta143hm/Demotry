/**
 * Konark Institute of Science and Technology (KIST)
 * Discussion Routes - Phase 14 Step 1
 * Academic Discussion Endpoints
 */

const express = require('express');
const router = express.Router();
const authenticateToken = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/role');
const {
  createDiscussion,
  getMyDiscussions,
  getAllDiscussions,
  getDiscussionById,
  addMessage,
  updateDiscussionStatus,
  updateDiscussion,
  editMessage,
  getDiscussionStats,
} = require('../controllers/discussionController');

// All discussion routes require valid JWT authentication
router.use(authenticateToken);

// Overall user-scoped communication / discussion statistics
router.get('/stats', getDiscussionStats);

// Student creates a new academic discussion
router.post('/', authorizeRoles('STUDENT'), createDiscussion);

// User-scoped discussions (Student: own; Faculty: assigned subjects; Owner: all)
router.get('/my', getMyDiscussions);

// Institutional discussions oversight (Owner / Admin)
router.get('/', authorizeRoles('OWNER'), getAllDiscussions);

// Get discussion details + chronological message stream
router.get('/:id', getDiscussionById);

// Send message / reply to discussion
router.post('/:id/messages', addMessage);

// Update discussion status (OPEN, ANSWERED, CLOSED, ARCHIVED)
router.patch('/:id/status', updateDiscussionStatus);

// Update discussion title/content (Creator or Owner)
router.patch('/:id', updateDiscussion);

// Edit own message
router.patch('/:id/messages/:messageId', editMessage);

module.exports = router;
