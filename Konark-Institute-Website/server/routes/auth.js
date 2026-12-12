const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const authenticateToken = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/role');
const { authRateLimiter } = require('../middleware/rateLimiter');

/**
 * @route   POST /api/auth/login
 * @desc    Authenticate user and get token
 * @access  Public (Rate-limited)
 */
router.post('/login', authRateLimiter, authController.login);

/**
 * @route   POST /api/auth/logout
 * @desc    Invalidate client session
 * @access  Private
 */
router.post('/logout', authenticateToken, authController.logout);

/**
 * @route   GET /api/auth/verify-token
 * @desc    Verify caller JWT validity
 * @access  Private
 */
router.get('/verify-token', authenticateToken, authController.verifyToken);

/**
 * @route   GET /api/auth/me
 * @desc    Get currently logged in user profile
 * @access  Private (Any authenticated user)
 */
router.get('/me', authenticateToken, authController.getMe);

/**
 * @route   POST /api/auth/change-password
 * @desc    Change password for authenticated user
 * @access  Private (Any authenticated user, Rate-limited)
 */
router.post('/change-password', authenticateToken, authRateLimiter, authController.changePassword);

/**
 * @route   POST /api/auth/forgot-password
 * @desc    Initiate password reset for Student or Faculty
 * @access  Public (Rate-limited)
 */
router.post('/forgot-password', authRateLimiter, authController.forgotPassword);

/**
 * @route   POST /api/auth/verify-reset-token
 * @desc    Verify reset token validity
 * @access  Public (Rate-limited)
 */
router.post('/verify-reset-token', authRateLimiter, authController.verifyResetToken);

/**
 * @route   POST /api/auth/reset-password
 * @desc    Reset password using single-use verified token
 * @access  Public (Rate-limited)
 */
router.post('/reset-password', authRateLimiter, authController.resetPassword);

/**
 * @route   POST /api/auth/recover-owner-password
 * @desc    Securely reset Owner password using server-side OWNER_RECOVERY_TOKEN
 * @access  Public (Rate-limited, Requires valid server secret OWNER_RECOVERY_TOKEN)
 */
router.post('/recover-owner-password', authRateLimiter, authController.recoverOwnerPassword);

/**
 * Role-protected test routes to verify backend role enforcement
 */
router.get('/role/owner', authenticateToken, authorizeRoles('OWNER'), (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Authorized: Access granted to Owner resource.',
    role: req.user.role,
  });
});

router.get('/role/teacher', authenticateToken, authorizeRoles('TEACHER'), (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Authorized: Access granted to Teacher resource.',
    role: req.user.role,
  });
});

router.get('/role/student', authenticateToken, authorizeRoles('STUDENT'), (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Authorized: Access granted to Student resource.',
    role: req.user.role,
  });
});

module.exports = router;
