const express = require('express');
const router = express.Router();

const authenticateToken = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/role');
const scholarshipController = require('../controllers/scholarshipController');

/**
 * Konark Institute of Science and Technology (KIST)
 * Scholarship Routes — Phase 15 Scholarship Management
 */

// Catalog & Details
router.get('/', authenticateToken, scholarshipController.getScholarships);
router.get('/:id', authenticateToken, scholarshipController.getScholarshipById);
router.post('/', authenticateToken, authorizeRoles('OWNER'), scholarshipController.createScholarship);
router.put('/:id', authenticateToken, authorizeRoles('OWNER'), scholarshipController.updateScholarship);
router.patch('/:id/status', authenticateToken, authorizeRoles('OWNER'), scholarshipController.updateScholarshipStatus);

// Applications
router.post('/applications', authenticateToken, authorizeRoles('STUDENT'), scholarshipController.applyForScholarship);
router.get('/applications/me', authenticateToken, authorizeRoles('STUDENT'), scholarshipController.getMyApplications);
router.get('/applications', authenticateToken, authorizeRoles('OWNER'), scholarshipController.getAllApplications);
router.patch('/applications/:id/review', authenticateToken, authorizeRoles('OWNER'), scholarshipController.reviewApplication);

// Statistics
router.get('/stats', authenticateToken, scholarshipController.getStats);

module.exports = router;
