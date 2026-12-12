const ChatMessage = require('../models/ChatMessage');
const { logAuditEvent } = require('../services/auditService');

// In-memory chat storage fallback when MongoDB is not connected or in test mode
const inMemoryChatStore = [];
let msgCounter = 1;

/**
 * Sanitize plain string to prevent XSS / script tags
 */
const sanitizeText = (str) => {
  if (!str || typeof str !== 'string') return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
};

/**
 * Generate unique message ID
 */
const generateMessageId = () => {
  return `CHAT-${Date.now()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
};

/**
 * GET /api/chat/messages
 * Retrieves paginated recent campus chat messages (chronological order)
 */
exports.getMessages = async (req, res) => {
  try {
    const roomId = (req.query.roomId || 'campus-general').trim();
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 100);
    const before = req.query.before;

    const mongoose = require('mongoose');
    if (mongoose.connection && mongoose.connection.readyState === 1) {
      const query = { roomId };
      if (before) {
        query.createdAt = { $lt: new Date(before) };
      }

      const docs = await ChatMessage.find(query)
        .sort({ createdAt: -1 })
        .limit(limit);

      // Return chronological order (oldest to newest in payload)
      const messages = docs.reverse().map((doc) => doc.toSafeObject());
      return res.status(200).json({
        success: true,
        roomId,
        count: messages.length,
        messages,
      });
    }

    // In-memory fallback
    let filtered = inMemoryChatStore.filter((m) => m.roomId === roomId);
    if (before) {
      const beforeTime = new Date(before).getTime();
      filtered = filtered.filter((m) => new Date(m.createdAt).getTime() < beforeTime);
    }
    const sliced = filtered.slice(-limit);
    return res.status(200).json({
      success: true,
      roomId,
      count: sliced.length,
      messages: sliced,
    });
  } catch (err) {
    console.error('[ChatController] Error fetching messages:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve chat messages.',
    });
  }
};

/**
 * POST /api/chat/messages
 * Sends a message to the KIST Campus Live Chat
 */
exports.sendMessage = async (req, res) => {
  try {
    const user = req.user;
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required to post in campus chat.',
      });
    }

    const { message, roomId = 'campus-general' } = req.body;

    if (!message || typeof message !== 'string' || message.trim().length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Message text cannot be empty.',
      });
    }

    const cleanMessage = message.trim();
    if (cleanMessage.length > 2000) {
      return res.status(400).json({
        success: false,
        message: 'Message exceeds maximum length of 2000 characters.',
      });
    }

    const messageId = generateMessageId();
    const senderUserId = user.userId || user.id || 'USER';
    const senderRole = user.role || 'STUDENT';
    const senderName = user.name || user.fullName || senderUserId;
    const senderDepartment = user.department || user.branch || '';
    const senderAvatar = user.avatar || user.profilePhoto || '';

    let safeMessageObj;

    const mongoose = require('mongoose');
    if (mongoose.connection && mongoose.connection.readyState === 1) {
      const chatDoc = new ChatMessage({
        messageId,
        senderUserId,
        senderName,
        senderRole,
        senderDepartment,
        senderAvatar,
        roomId: roomId.trim(),
        message: cleanMessage,
        status: 'ACTIVE',
      });

      await chatDoc.save();
      safeMessageObj = chatDoc.toSafeObject();
    } else {
      safeMessageObj = {
        id: `mock-${Date.now()}-${msgCounter++}`,
        messageId,
        senderUserId,
        senderName,
        senderRole,
        senderDepartment,
        senderAvatar,
        roomId: roomId.trim(),
        message: cleanMessage,
        status: 'ACTIVE',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      inMemoryChatStore.push(safeMessageObj);
    }

    // Broadcast through socket.io if available
    if (req.app && req.app.get('io')) {
      const io = req.app.get('io');
      io.to(roomId).emit('chat:message:new', safeMessageObj);
    }

    return res.status(201).json({
      success: true,
      message: 'Message sent successfully.',
      data: safeMessageObj,
    });
  } catch (err) {
    console.error('[ChatController] Error posting message:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to send chat message.',
    });
  }
};

/**
 * DELETE /api/chat/messages/:messageId
 * Deletes or moderates a message (User can delete own; Owner can moderate any)
 */
exports.deleteMessage = async (req, res) => {
  try {
    const user = req.user;
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }

    const { messageId } = req.params;
    const requesterId = user.userId || user.id;
    const requesterRole = user.role;
    const isOwner = requesterRole === 'OWNER';

    const mongoose = require('mongoose');
    if (mongoose.connection && mongoose.connection.readyState === 1) {
      const msg = await ChatMessage.findOne({ messageId });
      if (!msg) {
        return res.status(404).json({
          success: false,
          message: 'Message not found.',
        });
      }

      // Check permission: Owner can moderate any message; regular user only their own
      if (!isOwner && msg.senderUserId !== requesterId) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: You can only delete your own messages.',
        });
      }

      msg.status = isOwner && msg.senderUserId !== requesterId ? 'MODERATED_BY_OWNER' : 'DELETED_BY_USER';
      msg.deletedAt = new Date();
      msg.deletedBy = requesterId;
      msg.deletedByRole = requesterRole;
      await msg.save();

      // Log moderation event in audit log if performed by owner
      if (isOwner) {
        await logAuditEvent({
          actorUserId: requesterId,
          actorRole: requesterRole,
          action: 'CHAT_MESSAGE_MODERATED',
          targetResource: `chat:${msg.messageId}`,
          details: `Moderated message from ${msg.senderName} (${msg.senderUserId})`,
          ipAddress: req.ip,
        });
      }

      // Broadcast update via socket
      if (req.app && req.app.get('io')) {
        const io = req.app.get('io');
        io.to(msg.roomId).emit('chat:message:deleted', {
          messageId: msg.messageId,
          status: msg.status,
          deletedBy: requesterId,
          deletedByRole: requesterRole,
        });
      }

      return res.status(200).json({
        success: true,
        message: isOwner && msg.senderUserId !== requesterId ? 'Message moderated by Owner.' : 'Message deleted.',
        messageId,
        status: msg.status,
      });
    }

    // In-memory fallback
    const idx = inMemoryChatStore.findIndex((m) => m.messageId === messageId);
    if (idx === -1) {
      return res.status(404).json({
        success: false,
        message: 'Message not found.',
      });
    }

    const m = inMemoryChatStore[idx];
    if (!isOwner && m.senderUserId !== requesterId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You can only delete your own messages.',
      });
    }

    m.status = isOwner && m.senderUserId !== requesterId ? 'MODERATED_BY_OWNER' : 'DELETED_BY_USER';
    m.message = m.status === 'MODERATED_BY_OWNER' ? '[Message removed by moderator]' : '[Message deleted]';

    return res.status(200).json({
      success: true,
      message: 'Message removed.',
      messageId,
      status: m.status,
    });
  } catch (err) {
    console.error('[ChatController] Error deleting message:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to delete message.',
    });
  }
};

/**
 * GET /api/chat/online
 * Returns count and list of currently online participants in campus chat
 */
exports.getOnlineUsers = async (req, res) => {
  try {
    const io = req.app ? req.app.get('io') : null;
    const onlineUsers = req.app ? req.app.get('onlineChatUsers') : null;

    if (onlineUsers && onlineUsers instanceof Map) {
      const usersList = Array.from(onlineUsers.values()).map((u) => ({
        userId: u.userId,
        name: u.name,
        role: u.role,
        department: u.department || '',
      }));

      return res.status(200).json({
        success: true,
        count: usersList.length,
        users: usersList,
      });
    }

    return res.status(200).json({
      success: true,
      count: 1,
      users: [
        {
          userId: req.user ? req.user.userId : 'KIST-SYS',
          name: req.user ? req.user.name || 'User' : 'Active User',
          role: req.user ? req.user.role : 'STUDENT',
        },
      ],
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve online users.',
    });
  }
};
