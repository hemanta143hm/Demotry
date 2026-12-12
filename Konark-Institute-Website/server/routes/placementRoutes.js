const express = require('express');
const router = express.Router();

const authenticateToken = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/role');
const placementController = require('../controllers/placementController');

/**
 * Konark Institute of Science and Technology (KIST)
 * Placement Routes — Phase 15 Placement Management
 */

// Drives
router.get('/drives', authenticateToken, placementController.getDrives);
router.get('/drives/:id', authenticateToken, placementController.getDriveById);
router.post('/drives', authenticateToken, authorizeRoles('OWNER'), placementController.createDrive);
router.put('/drives/:id', authenticateToken, authorizeRoles('OWNER'), placementController.updateDrive);
router.patch('/drives/:id/status', authenticateToken, authorizeRoles('OWNER'), placementController.updateDriveStatus);

// Applications
router.post('/applications', authenticateToken, authorizeRoles('STUDENT'), placementController.applyForDrive);
router.get('/applications/me', authenticateToken, authorizeRoles('STUDENT'), placementController.getMyApplications);
router.get('/applications', authenticateToken, authorizeRoles('OWNER'), placementController.getAllApplications);
router.patch('/applications/:id/status', authenticateToken, authorizeRoles('OWNER'), placementController.updateApplicationStatus);

// Statistics
router.get('/stats', authenticateToken, placementController.getStats);

module.exports = router;
