const jwt = require('jsonwebtoken');

/**
 * Memory stores for invalidated sessions and revoked tokens
 */
const revokedTokens = new Set();
const userPasswordInvalidatedAt = new Map();

/**
 * Revoke an explicit JWT token string (e.g., on logout or password change)
 */
const revokeToken = (token) => {
  if (token && typeof token === 'string') {
    revokedTokens.add(token.trim());
  }
};

/**
 * Invalidate all active sessions for a user by timestamp
 */
const invalidateUserSessions = (userId) => {
  if (userId) {
    userPasswordInvalidatedAt.set(String(userId).trim(), Math.floor(Date.now() / 1000));
  }
};

/**
 * Authentication Middleware
 * Validates JWT token from the Authorization header
 * Attaches decoded payload to req.user
 */
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'] || req.headers['Authorization'];

  if (!authHeader) {
    return res.status(401).json({
      success: false,
      message: 'Access denied. No authentication token provided.',
    });
  }

  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    return res.status(401).json({
      success: false,
      message: 'Invalid authorization format. Format must be: Bearer <token>',
    });
  }

  const token = parts[1];
  const jwtSecret = process.env.JWT_SECRET || 'kist_portal_default_secret_key';

  // Check if token was explicitly revoked
  if (revokedTokens.has(token.trim())) {
    return res.status(401).json({
      success: false,
      message: 'Session has been invalidated. Please log in again.',
    });
  }

  try {
    const decoded = jwt.verify(token, jwtSecret);

    // Check if user's sessions were invalidated due to password change
    const invalidatedAt = userPasswordInvalidatedAt.get(String(decoded.userId || '').trim());
    if (invalidatedAt && decoded.iat && decoded.iat < invalidatedAt) {
      return res.status(401).json({
        success: false,
        message: 'Session has been invalidated due to a password change. Please log in again.',
      });
    }

    req.user = decoded;
    req.token = token;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Session has expired. Please log in again.',
      });
    }
    return res.status(401).json({
      success: false,
      message: 'Invalid authentication token.',
    });
  }
};

authenticateToken.revokeToken = revokeToken;
authenticateToken.invalidateUserSessions = invalidateUserSessions;
authenticateToken.revokedTokens = revokedTokens;
authenticateToken.userPasswordInvalidatedAt = userPasswordInvalidatedAt;

module.exports = authenticateToken;
