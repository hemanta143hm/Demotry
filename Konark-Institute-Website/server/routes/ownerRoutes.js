const express = require('express');
const router = express.Router();

const authenticateToken = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/role');
const { exportRateLimiter } = require('../middleware/rateLimiter');
const ownerController = require('../controllers/ownerController');

/**
 * Konark Institute of Science and Technology (KIST)
 * Owner Routes — Phase 16 Full Control Center & System Oversight
 * Strictly secured to OWNER role
 */

// All routes in this module require valid JWT and OWNER role
router.use(authenticateToken);
router.use(authorizeRoles('OWNER'));

// Global Search
router.get('/search', ownerController.globalSearch);

// Analytics Dashboard
router.get('/analytics', ownerController.getAnalytics);

// Audit Logs
router.get('/audit-logs', ownerController.getAuditLogs);
router.get('/audit-logs/:id', ownerController.getAuditLogById);

// System Activity
router.get('/system-activity', ownerController.getSystemActivity);

// User Management
router.get('/users', ownerController.getUsers);
router.get('/users/:id', ownerController.getUserById);
router.patch('/users/:id/status', ownerController.updateUserStatus);
router.post('/users/:id/reset-password', ownerController.resetUserPassword);

// Data Export (CSV)
router.get('/export/:dataset', exportRateLimiter, ownerController.exportDataset);

// System Health & Monitoring
router.get('/system-health', ownerController.getSystemHealth);

// Administrative Settings
router.get('/settings', ownerController.getSettings);
router.put('/settings', ownerController.updateSettings);

module.exports = router;
