const express = require('express');
const router = express.Router();
const chatController = require('../controllers/chatController');
const authenticateToken = require('../middleware/auth');
const { chatRateLimiter } = require('../middleware/rateLimiter');

// Middleware to ensure only authorized college portal roles can access Campus Live Chat
const requireChatAuth = (req, res, next) => {
  const role = (req.user?.role || '').toUpperCase();
  const allowedRoles = ['STUDENT', 'TEACHER', 'FACULTY', 'OWNER', 'ADMIN'];
  if (!allowedRoles.includes(role)) {
    return res.status(403).json({
      success: false,
      message: 'Access denied: Campus Live Chat is restricted to authenticated Students, Faculty, and Administrators.',
    });
  }
  next();
};

// All Campus Live Chat routes require active JWT authentication and verified role
router.use(authenticateToken);
router.use(requireChatAuth);

// Rate-limited message sending to prevent spam
router.get('/messages', chatController.getMessages);
router.post('/messages', chatRateLimiter, chatController.sendMessage);
router.delete('/messages/:messageId', chatController.deleteMessage);
router.get('/online', chatController.getOnlineUsers);

module.exports = router;
