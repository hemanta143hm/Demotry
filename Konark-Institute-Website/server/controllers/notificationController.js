const mongoose = require('mongoose');
const Notification = require('../models/Notification');
const DeviceToken = require('../models/DeviceToken');

/**
 * Konark Institute of Science and Technology (KIST)
 * Notification Controller - Phase 13 Step 3 Push Notifications + Notification Center
 */

/**
 * Helper to get clean current user ID from JWT req.user
 */
function getAuthUserId(req) {
  if (!req.user) return null;
  return req.user.userId || req.user.id || (req.user._id ? req.user._id.toString() : null);
}

/**
 * GET /api/notifications
 * List notifications for the authenticated user with filtering and pagination
 */
async function getMyNotifications(req, res) {
  try {
    const userId = getAuthUserId(req);
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required to access notifications.',
      });
    }

    const {
      page = 1,
      limit = 20,
      status = 'all',
      type,
      priority,
      search,
    } = req.query;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const skip = (pageNum - 1) * limitNum;

    // Strict user isolation
    const query = { userId };

    // Status filter
    if (status === 'unread') {
      query.isRead = false;
    } else if (status === 'read') {
      query.isRead = true;
    }

    // Type filter
    if (type && type.trim() && type.toUpperCase() !== 'ALL') {
      query.notificationType = type.trim().toUpperCase();
    }

    // Priority filter
    if (priority && priority.trim() && priority.toUpperCase() !== 'ALL') {
      query.priority = priority.trim().toUpperCase();
    }

    // Search filter
    if (search && search.trim()) {
      const sanitized = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.$or = [
        { title: { $regex: sanitized, $options: 'i' } },
        { message: { $regex: sanitized, $options: 'i' } },
        { notificationId: { $regex: sanitized, $options: 'i' } },
      ];
    }

    const [notifications, total, unreadCount] = await Promise.all([
      Notification.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      Notification.countDocuments(query),
      Notification.countDocuments({ userId, isRead: false }),
    ]);

    return res.status(200).json({
      success: true,
      data: notifications,
      unreadCount,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    });
  } catch (error) {
    console.error('Error fetching user notifications:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve notifications.',
    });
  }
}

/**
 * GET /api/notifications/unread-count
 * Returns the unread notification count for the authenticated user
 */
async function getUnreadCount(req, res) {
  try {
    const userId = getAuthUserId(req);
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }

    const count = await Notification.countDocuments({ userId, isRead: false });

    return res.status(200).json({
      success: true,
      count,
      unreadCount: count,
    });
  } catch (error) {
    console.error('Error getting unread count:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve unread notification count.',
    });
  }
}

/**
 * GET /api/notifications/:id
 * Retrieve notification details and automatically mark as read
 */
async function getNotificationById(req, res) {
  try {
    const userId = getAuthUserId(req);
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }

    const { id } = req.params;
    let query = {};
    if (mongoose.Types.ObjectId.isValid(id)) {
      query = { $or: [{ _id: id }, { notificationId: id.toUpperCase() }] };
    } else {
      query = { notificationId: id.toUpperCase() };
    }

    const notification = await Notification.findOne(query);

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found.',
      });
    }

    // Strict User Isolation Check:
    // User cannot view another user's notifications!
    if (notification.userId !== userId && req.user.role !== 'OWNER') {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You cannot view another user’s notification.',
      });
    }

    // Auto-mark as read if unread
    if (!notification.isRead) {
      notification.isRead = true;
      notification.readAt = new Date();
      await notification.save();
    }

    return res.status(200).json({
      success: true,
      data: notification,
    });
  } catch (error) {
    console.error('Error fetching notification by id:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve notification.',
    });
  }
}

/**
 * POST /api/notifications/:id/read
 * Mark a single notification as read
 */
async function markNotificationAsRead(req, res) {
  try {
    const userId = getAuthUserId(req);
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }

    const { id } = req.params;
    let query = {};
    if (mongoose.Types.ObjectId.isValid(id)) {
      query = { $or: [{ _id: id }, { notificationId: id.toUpperCase() }] };
    } else {
      query = { notificationId: id.toUpperCase() };
    }

    const notification = await Notification.findOne(query);

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found.',
      });
    }

    // User isolation guard
    if (notification.userId !== userId && req.user.role !== 'OWNER') {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You cannot modify another user’s notification status.',
      });
    }

    if (!notification.isRead) {
      notification.isRead = true;
      notification.readAt = new Date();
      await notification.save();
    }

    return res.status(200).json({
      success: true,
      message: 'Notification marked as read.',
      data: notification,
    });
  } catch (error) {
    console.error('Error marking notification as read:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to mark notification as read.',
    });
  }
}

/**
 * POST /api/notifications/read-all
 * Mark all notifications for the authenticated user as read
 */
async function markAllAsRead(req, res) {
  try {
    const userId = getAuthUserId(req);
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }

    // Scoped strictly to authenticated user
    const result = await Notification.updateMany(
      { userId, isRead: false },
      { $set: { isRead: true, readAt: new Date() } }
    );

    return res.status(200).json({
      success: true,
      message: 'All notifications marked as read.',
      updatedCount: result.modifiedCount || 0,
    });
  } catch (error) {
    console.error('Error marking all as read:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to mark notifications as read.',
    });
  }
}

/**
 * POST /api/notifications/device-token
 * Register or update device push token for authenticated user
 */
async function registerDeviceToken(req, res) {
  try {
    const userId = getAuthUserId(req);
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }

    const { token, platform, deviceName } = req.body;
    if (!token || !token.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Device push token is required.',
      });
    }

    const cleanToken = token.trim();
    const cleanPlatform = (platform || 'ANDROID').toUpperCase();

    // Never allow registering on behalf of another user
    const updated = await DeviceToken.findOneAndUpdate(
      { token: cleanToken },
      {
        userId,
        platform: ['ANDROID', 'WEB', 'OTHER'].includes(cleanPlatform) ? cleanPlatform : 'ANDROID',
        deviceName: (deviceName || '').trim(),
        isActive: true,
        lastSeenAt: new Date(),
      },
      { upsert: true, new: true }
    );

    return res.status(200).json({
      success: true,
      message: 'Device push token registered successfully.',
      data: {
        platform: updated.platform,
        isActive: updated.isActive,
        lastSeenAt: updated.lastSeenAt,
      },
    });
  } catch (error) {
    console.error('Error registering device token:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to register device token.',
    });
  }
}

/**
 * DELETE /api/notifications/device-token
 * Unregister device push token for authenticated user
 */
async function unregisterDeviceToken(req, res) {
  try {
    const userId = getAuthUserId(req);
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }

    const { token } = req.body;
    if (!token || !token.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Device push token is required.',
      });
    }

    // User can only unregister their own token
    const result = await DeviceToken.findOneAndDelete({
      token: token.trim(),
      userId,
    });

    if (!result) {
      return res.status(404).json({
        success: false,
        message: 'Device token not found or already unregistered.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Device token unregistered successfully.',
    });
  } catch (error) {
    console.error('Error unregistering device token:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to unregister device token.',
    });
  }
}

/**
 * GET /api/notifications/owner/stats
 * Safe administrative monitoring of notification stats for OWNER
 */
async function getOwnerNotificationStats(req, res) {
  try {
    if (!req.user || req.user.role !== 'OWNER') {
      return res.status(403).json({
        success: false,
        message: 'Access denied: Only OWNER can view system notification metrics.',
      });
    }

    const [
      totalNotifications,
      totalUnread,
      totalRead,
      noticeGeneratedCount,
      activeDeviceTokens,
      byTypeAgg,
      byPriorityAgg,
      recentLogs,
    ] = await Promise.all([
      Notification.countDocuments(),
      Notification.countDocuments({ isRead: false }),
      Notification.countDocuments({ isRead: true }),
      Notification.countDocuments({ noticeId: { $ne: null } }),
      DeviceToken.countDocuments({ isActive: true }),
      Notification.aggregate([
        { $group: { _id: '$notificationType', count: { $sum: 1 } } },
      ]),
      Notification.aggregate([
        { $group: { _id: '$priority', count: { $sum: 1 } } },
      ]),
      Notification.find()
        .sort({ createdAt: -1 })
        .limit(10)
        .select('notificationId title notificationType priority isRead createdAt userId')
        .lean(),
    ]);

    const typeBreakdown = {};
    byTypeAgg.forEach((b) => {
      typeBreakdown[b._id] = b.count;
    });

    const priorityBreakdown = {};
    byPriorityAgg.forEach((p) => {
      priorityBreakdown[p._id] = p.count;
    });

    return res.status(200).json({
      success: true,
      stats: {
        totalNotifications,
        totalUnread,
        totalRead,
        noticeGeneratedCount,
        activeDeviceTokens,
        typeBreakdown,
        priorityBreakdown,
        recentLogs,
      },
    });
  } catch (error) {
    console.error('Error fetching owner notification stats:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve notification statistics.',
    });
  }
}

module.exports = {
  getMyNotifications,
  getUnreadCount,
  getNotificationById,
  markNotificationAsRead,
  markAllAsRead,
  registerDeviceToken,
  unregisterDeviceToken,
  getOwnerNotificationStats,
};
