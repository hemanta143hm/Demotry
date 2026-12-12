const socketIO = require('socket.io');
const jwt = require('jsonwebtoken');
const ChatMessage = require('../models/ChatMessage');
const authenticateToken = require('../middleware/auth');
const { logAuditEvent } = require('../services/auditService');

// Online chat presence map: socketId -> { userId, name, role, department }
const onlineChatUsers = new Map();

/**
 * Initialize Socket.IO real-time server with strict JWT authentication
 * @param {import('http').Server} httpServer
 * @param {import('express').Application} app
 */
function initSocketServer(httpServer, app) {
  const io = socketIO(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  // Attach io and online users map to app instance for controller access
  if (app) {
    app.set('io', io);
    app.set('onlineChatUsers', onlineChatUsers);
  }

  // Socket authentication middleware
  io.use((socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        socket.handshake.headers?.authorization?.replace('Bearer ', '') ||
        socket.handshake.query?.token;

      if (!token) {
        return next(new Error('Authentication required for Campus Live Chat.'));
      }

      const jwtSecret = process.env.JWT_SECRET || 'kist_portal_default_secret_key';
      const decoded = jwt.verify(token, jwtSecret);

      if (authenticateToken.revokedTokens && authenticateToken.revokedTokens.has(token.trim())) {
        return next(new Error('Session has been invalidated. Please log in again.'));
      }

      const role = (decoded.role || 'STUDENT').toUpperCase();
      const allowedRoles = ['STUDENT', 'TEACHER', 'FACULTY', 'OWNER', 'ADMIN'];
      if (!allowedRoles.includes(role)) {
        return next(new Error('Access denied: Campus Live Chat is restricted to authenticated Students, Faculty, and Administrators.'));
      }

      socket.user = {
        userId: decoded.userId || decoded.id,
        name: decoded.name || decoded.fullName || decoded.userId || 'KISTian',
        role: role,
        department: decoded.department || decoded.branch || '',
      };

      return next();
    } catch (err) {
      return next(new Error('Invalid or expired authentication token.'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.user;
    onlineChatUsers.set(socket.id, user);

    // Broadcast updated presence list
    const broadcastPresence = () => {
      const usersList = Array.from(onlineChatUsers.values()).map((u) => ({
        userId: u.userId,
        name: u.name,
        role: u.role,
        department: u.department,
      }));
      io.emit('chat:presence', {
        count: usersList.length,
        users: usersList,
      });
    };

    broadcastPresence();

    // Default join campus-general room
    socket.join('campus-general');

    // Handle explicit room join
    socket.on('chat:join', (data) => {
      const room = (data?.room || 'campus-general').trim();
      socket.join(room);
    });

    // Handle typing start
    socket.on('chat:typing:start', (data) => {
      const room = (data?.room || 'campus-general').trim();
      socket.to(room).emit('chat:typing:update', {
        userId: user.userId,
        name: user.name,
        role: user.role,
        isTyping: true,
      });
    });

    // Handle typing stop
    socket.on('chat:typing:stop', (data) => {
      const room = (data?.room || 'campus-general').trim();
      socket.to(room).emit('chat:typing:update', {
        userId: user.userId,
        name: user.name,
        role: user.role,
        isTyping: false,
      });
    });

    // Handle real-time message sending via socket
    socket.on('chat:message', async (data, callback) => {
      try {
        const text = (data?.message || '').trim();
        const room = (data?.room || 'campus-general').trim();

        if (!text) {
          if (typeof callback === 'function') callback({ success: false, message: 'Message cannot be empty.' });
          return;
        }

        if (text.length > 2000) {
          if (typeof callback === 'function') callback({ success: false, message: 'Message exceeds 2000 characters.' });
          return;
        }

        const messageId = `CHAT-${Date.now()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
        const newMsg = {
          messageId,
          senderUserId: user.userId,
          senderName: user.name,
          senderRole: user.role,
          senderDepartment: user.department,
          senderAvatar: '',
          roomId: room,
          message: text,
          status: 'ACTIVE',
          createdAt: new Date(),
        };

        // Persist to MongoDB if connected
        const mongoose = require('mongoose');
        if (mongoose.connection && mongoose.connection.readyState === 1) {
          try {
            const chatDoc = new ChatMessage(newMsg);
            await chatDoc.save();
          } catch (dbErr) {
            console.warn('[Socket.IO Chat] Could not persist message to DB:', dbErr.message);
          }
        }

        // Broadcast to all sockets in room (including sender)
        io.to(room).emit('chat:message:new', newMsg);

        if (typeof callback === 'function') {
          callback({ success: true, message: newMsg });
        }
      } catch (err) {
        console.error('[Socket.IO Chat] Message send error:', err);
        if (typeof callback === 'function') callback({ success: false, message: 'Server error sending message.' });
      }
    });

    // Disconnect cleanup
    socket.on('disconnect', () => {
      onlineChatUsers.delete(socket.id);
      broadcastPresence();
    });
  });

  return io;
}

module.exports = {
  initSocketServer,
  onlineChatUsers,
};
