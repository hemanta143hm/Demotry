const express = require('express');
const router = express.Router();
const admissionController = require('../controllers/admissionController');
const authenticateToken = require('../middleware/auth');
const { admissionRateLimiter } = require('../middleware/rateLimiter');

// Public: Anyone can apply for admission without logging in
router.post('/apply', admissionRateLimiter, admissionController.submitApplication);

// Protected: Only OWNER / ADMIN can view or manage admission applications
router.get('/applications', authenticateToken, admissionController.getApplications);
router.get('/applications/:applicationId', authenticateToken, admissionController.getApplicationById);
router.patch('/applications/:applicationId/status', authenticateToken, admissionController.updateApplicationStatus);
router.get('/stats', authenticateToken, admissionController.getAdmissionStats);

module.exports = router;
