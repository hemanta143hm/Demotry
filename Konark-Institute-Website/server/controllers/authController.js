const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const User = require('../models/User');
const PasswordResetToken = require('../models/PasswordResetToken');
const emailService = require('../services/emailService');
const authenticateTokenMiddleware = require('../middleware/auth');

let cachedMemoryUsers = null;

/**
 * In-memory store for password reset tokens (for tests / offline fallback)
 */
const memoryResetTokens = [];

/**
 * Helper to retrieve latest reset token for automated testing without exposing in production API
 */
const getLatestResetTokenForUser = (userId) => {
  const matching = memoryResetTokens.filter((t) => t.userId === userId && !t.used);
  return matching.length > 0 ? matching[matching.length - 1] : null;
};

/**
 * In-memory set of used recovery tokens to prevent replay attacks during the server process lifecycle
 */
const consumedRecoveryTokens = new Set();

/**
 * Constant-time string comparison to prevent timing attacks
 */
function timingSafeCompare(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Returns in-memory User model instances for offline / mock-ready operation
 */
const getInMemoryUsers = async () => {
  const ownerEmail = (process.env.OWNER_EMAIL || 'malikhemanta297@gmail.com').toLowerCase().trim();
  const ownerPassword = process.env.OWNER_PASSWORD || 'KIST@Admin2026';
  const ownerName = process.env.OWNER_NAME || 'Hemanta Malik';
  const ownerUserId = process.env.OWNER_USER_ID || 'KIST-OWN-001';

  if (
    !cachedMemoryUsers ||
    cachedMemoryUsers.ownerEmail !== ownerEmail ||
    cachedMemoryUsers.ownerPassword !== ownerPassword ||
    cachedMemoryUsers.ownerName !== ownerName
  ) {
    const salt = await bcrypt.genSalt(12);
    const ownerHash = await bcrypt.hash(ownerPassword, salt);
    const teacherHash = await bcrypt.hash('Teacher@123', salt);
    const studentHash = await bcrypt.hash('Student@123', salt);

    const ownerUser = new User({
      userId: ownerUserId,
      name: ownerName,
      email: ownerEmail,
      passwordHash: ownerHash,
      role: 'OWNER',
      status: 'ACTIVE',
    });

    const teacherUser = new User({
      userId: 'KIST-TCH-001',
      name: 'Prof. Ramesh Mohanty',
      email: 'teacher@kist.ac.in',
      passwordHash: teacherHash,
      role: 'TEACHER',
      status: 'ACTIVE',
    });

    const studentUser = new User({
      userId: 'KIST-STU-001',
      name: 'Aman Kumar Dash',
      email: 'student@kist.ac.in',
      passwordHash: studentHash,
      role: 'STUDENT',
      status: 'ACTIVE',
    });

    cachedMemoryUsers = {
      ownerEmail,
      ownerPassword,
      ownerName,
      users: [ownerUser, teacherUser, studentUser],
    };
  }

  return cachedMemoryUsers.users;
};

/**
 * Locate user document for authentication across MongoDB or memory store
 */
const findAuthUser = async (identifier) => {
  const normalized = identifier.toLowerCase().trim();
  if (require('mongoose').connection.readyState === 1) {
    return await User.findOne({
      $or: [
        { email: normalized },
        { userId: identifier },
      ],
    }).select('+passwordHash');
  }

  const memoryUsers = await getInMemoryUsers();
  return (
    memoryUsers.find(
      (u) => u.email.toLowerCase() === normalized || u.userId.toLowerCase() === identifier.toLowerCase()
    ) || null
  );
};

/**
 * Generate standard JWT token for authenticated user
 */
const generateToken = (user) => {
  const jwtSecret = process.env.JWT_SECRET || 'kist_portal_default_secret_key';
  const expiresIn = process.env.JWT_EXPIRES_IN || '24h';

  return jwt.sign(
    {
      id: user._id.toString(),
      userId: user.userId,
      email: user.email,
      name: user.name,
      role: user.role,
    },
    jwtSecret,
    { expiresIn }
  );
};

/**
 * POST /api/auth/login
 * Authenticates user credentials and returns JWT with safe user profile
 */
const login = async (req, res, next) => {
  try {
    const { identifier, email, userId, password, role } = req.body;

    // Support identifier (email or userId), or explicit email/userId
    const loginIdentifier = (identifier || email || userId || '').trim();

    // 1. Input Validation
    if (!loginIdentifier) {
      return res.status(400).json({
        success: false,
        message: 'Please provide your email address or User ID.',
      });
    }

    if (!password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide your password.',
      });
    }

    // 2. Find User by email or userId (case-insensitive email)
    const user = await findAuthUser(loginIdentifier);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials. User not found.',
      });
    }

    // Optional Role check if supplied from role dropdown
    if (role && role.toUpperCase() !== user.role.toUpperCase()) {
      return res.status(403).json({
        success: false,
        message: `Account role mismatch. User is registered as ${user.role}, not ${role.toUpperCase()}.`,
      });
    }

    // 3. Check Account Status
    if (user.status !== 'ACTIVE') {
      const statusMsg =
        user.status === 'SUSPENDED'
          ? 'Your account has been suspended. Please contact the college administration.'
          : user.status === 'INACTIVE'
          ? 'Your account is inactive. Please contact the KIST administrator.'
          : `Your account is ${user.status.toLowerCase()}. Please contact the KIST administration.`;
      return res.status(403).json({
        success: false,
        message: statusMsg,
      });
    }

    // 4. Compare Password Hash
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials. Incorrect password.',
      });
    }

    // Update lastLogin timestamp
    user.lastLogin = new Date();
    if (require('mongoose').connection.readyState === 1) {
      await user.save();
    }

    // 5. Generate JWT
    const token = generateToken(user);

    // 6 & 7. Return safe user information (never passwordHash)
    const safeUser = user.toSafeObject();

    return res.status(200).json({
      success: true,
      message: 'Login successful',
      token,
      user: safeUser,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/auth/me
 * Returns current authenticated user profile
 */
const getMe = async (req, res, next) => {
  try {
    let user = null;
    if (require('mongoose').connection.readyState === 1) {
      user = await User.findById(req.user.id);
    } else {
      const memoryUsers = await getInMemoryUsers();
      user = memoryUsers.find((u) => u.userId === req.user.userId || u.email === req.user.email);
    }

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User profile not found.',
      });
    }

    return res.status(200).json({
      success: true,
      user: user.toSafeObject(),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/auth/change-password
 * Authenticated user changes their own password
 */
const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password and new password are required.',
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 8 characters long (at least 6 characters).',
      });
    }

    if (confirmPassword && newPassword !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'New password and confirmation password do not match.',
      });
    }

    // Find authenticated user
    let user = null;
    if (require('mongoose').connection.readyState === 1) {
      const query = req.user.id
        ? { _id: req.user.id }
        : { userId: req.user.userId };
      user = await User.findOne(query).select('+passwordHash');
    } else {
      const memoryUsers = await getInMemoryUsers();
      user = memoryUsers.find((u) => u.userId === req.user.userId || u.email === req.user.email);
    }

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User account not found.',
      });
    }

    if (user.status !== 'ACTIVE') {
      return res.status(403).json({
        success: false,
        message: `Account is ${user.status.toLowerCase()}. Password change denied.`,
      });
    }

    // Verify current password
    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect.',
      });
    }

    // Hash new password using bcrypt 12 rounds
    const salt = await bcrypt.genSalt(12);
    user.passwordHash = await bcrypt.hash(newPassword, salt);
    user.passwordChangedAt = new Date();
    user.mustChangePassword = false;

    if (require('mongoose').connection.readyState === 1) {
      await user.save();
    } else {
      if (user.role === 'OWNER') {
        process.env.OWNER_PASSWORD = newPassword;
        cachedMemoryUsers = null; // force reload
      }
    }

    // Invalidate sessions and revoke current token
    if (authenticateTokenMiddleware.invalidateUserSessions) {
      authenticateTokenMiddleware.invalidateUserSessions(user.userId);
    }
    const authHeader = req.headers && (req.headers['authorization'] || req.headers['Authorization']);
    if (authHeader && authenticateTokenMiddleware.revokeToken) {
      const parts = authHeader.split(' ');
      if (parts.length === 2 && parts[0] === 'Bearer') {
        authenticateTokenMiddleware.revokeToken(parts[1]);
      }
    }

    return res.status(200).json({
      success: true,
      message: 'Password changed successfully. Please log in again using your new credentials.',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/auth/logout
 * Invalidate client-side session credentials cleanly
 */
const logout = async (req, res, next) => {
  try {
    const authHeader = req.headers && (req.headers['authorization'] || req.headers['Authorization']);
    if (authHeader && authenticateTokenMiddleware.revokeToken) {
      const parts = authHeader.split(' ');
      if (parts.length === 2 && parts[0] === 'Bearer') {
        authenticateTokenMiddleware.revokeToken(parts[1]);
      }
    }
    return res.status(200).json({
      success: true,
      message: 'Logged out successfully. Session credentials cleared.',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/auth/verify-token
 * Validates the caller token and returns lightweight status
 */
const verifyToken = async (req, res, next) => {
  try {
    return res.status(200).json({
      success: true,
      valid: true,
      user: {
        id: req.user.id,
        userId: req.user.userId,
        role: req.user.role,
        email: req.user.email,
        name: req.user.name,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/auth/forgot-password
 * Public rate-limited password recovery initialization for Students & Faculty
 * Cryptographically random token generated, single-use, 15-minute expiration
 */
const forgotPassword = async (req, res, next) => {
  try {
    const rawIdentifier = (req.body.identifier || req.body.email || req.body.userId || '').trim();
    const roleHint = (req.body.role || '').toUpperCase().trim();

    if (!rawIdentifier) {
      return res.status(400).json({
        success: false,
        message: 'Please provide your registered email address or ID.',
      });
    }

    // Role safety: Owner recovery is exclusively handled via /api/auth/recover-owner-password
    if (roleHint === 'OWNER') {
      return res.status(400).json({
        success: false,
        message: 'Owner password recovery must be completed via the designated Owner Recovery portal.',
      });
    }

    const identifierLower = rawIdentifier.toLowerCase();
    const identifierUpper = rawIdentifier.toUpperCase();

    // Look up user
    let user = null;
    if (require('mongoose').connection.readyState === 1) {
      const query = {
        $or: [
          { email: identifierLower },
          { userId: identifierUpper },
        ],
      };
      if (roleHint === 'STUDENT' || roleHint === 'TEACHER') {
        query.role = roleHint;
      } else {
        query.role = { $in: ['STUDENT', 'TEACHER'] };
      }
      user = await User.findOne(query);
    } else {
      const memoryUsers = await getInMemoryUsers();
      user = memoryUsers.find((u) => {
        const emailMatch = u.email && u.email.toLowerCase() === identifierLower;
        const idMatch = u.userId && u.userId.toUpperCase() === identifierUpper;
        const roleMatch = roleHint ? u.role === roleHint : (u.role === 'STUDENT' || u.role === 'TEACHER');
        return (emailMatch || idMatch) && roleMatch;
      });
    }

    // Generic safe message to prevent account enumeration
    const genericResponse = {
      success: true,
      message: 'If an account matches the provided identifier, instructions and a one-time reset code have been prepared.',
    };

    // If account doesn't exist, is inactive, or is an OWNER, return generic response
    if (!user || user.status !== 'ACTIVE' || (user.role !== 'STUDENT' && user.role !== 'TEACHER')) {
      return res.status(200).json(genericResponse);
    }

    // Generate cryptographically random token (32 bytes = 64 hex characters)
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes TTL

    if (require('mongoose').connection.readyState === 1) {
      // Invalidate existing unused tokens for this user
      await PasswordResetToken.updateMany(
        { userId: user.userId, used: false },
        { used: true, usedAt: new Date() }
      );

      const resetRecord = new PasswordResetToken({
        userId: user.userId,
        email: user.email,
        role: user.role,
        tokenHash: tokenHash,
        expiresAt: expiresAt,
        used: false,
      });
      await resetRecord.save();
    } else {
      // Invalidate memory tokens for this user
      memoryResetTokens.forEach((t) => {
        if (t.userId === user.userId && !t.used) {
          t.used = true;
          t.usedAt = new Date();
        }
      });

      memoryResetTokens.push({
        userId: user.userId,
        email: user.email,
        role: user.role,
        tokenHash: tokenHash,
        rawToken: rawToken,
        expiresAt: expiresAt,
        used: false,
      });
    }

    // Dispatch reset email through configured service
    await emailService.sendPasswordResetEmail({
      to: user.email,
      name: user.name,
      resetToken: rawToken,
      role: user.role,
    });

    return res.status(200).json({
      ...genericResponse,
      ...(process.env.NODE_ENV === 'test' ? { testResetToken: rawToken } : {}),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/auth/verify-reset-token
 * Validates reset token format, expiration, and usage status before displaying password form
 */
const verifyResetToken = async (req, res, next) => {
  try {
    const rawToken = (req.body.token || '').trim();

    if (!rawToken) {
      return res.status(400).json({
        success: false,
        message: 'Reset token is required.',
      });
    }

    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    let record = null;

    if (require('mongoose').connection.readyState === 1) {
      record = await PasswordResetToken.findOne({ tokenHash });
    } else {
      record = memoryResetTokens.find((r) => r.tokenHash === tokenHash);
    }

    if (!record) {
      return res.status(400).json({
        success: false,
        message: 'Invalid password reset token.',
      });
    }

    if (record.used) {
      return res.status(400).json({
        success: false,
        message: 'This password reset token has already been used.',
      });
    }

    if (new Date(record.expiresAt) < new Date()) {
      return res.status(400).json({
        success: false,
        message: 'Password reset token has expired. Please request a new one.',
      });
    }

    return res.status(200).json({
      success: true,
      valid: true,
      email: emailService.maskEmail(record.email),
      role: record.role,
      message: 'Reset token is valid.',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/auth/reset-password
 * Complete password reset using verified token
 */
const resetPassword = async (req, res, next) => {
  try {
    const rawToken = (req.body.token || '').trim();
    const { newPassword, confirmPassword } = req.body;

    if (!rawToken || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Reset token and new password are required.',
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 8 characters long.',
      });
    }

    if (confirmPassword && newPassword !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'New password and confirmation password do not match.',
      });
    }

    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    let record = null;

    if (require('mongoose').connection.readyState === 1) {
      record = await PasswordResetToken.findOne({ tokenHash });
    } else {
      record = memoryResetTokens.find((r) => r.tokenHash === tokenHash);
    }

    if (!record) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired password reset token.',
      });
    }

    if (record.used) {
      return res.status(400).json({
        success: false,
        message: 'This password reset token has already been used.',
      });
    }

    if (new Date(record.expiresAt) < new Date()) {
      return res.status(400).json({
        success: false,
        message: 'Password reset token has expired. Please request a new one.',
      });
    }

    // Role check: Only STUDENT and TEACHER can reset via this route
    if (record.role !== 'STUDENT' && record.role !== 'TEACHER') {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized role for this password reset flow.',
      });
    }

    // Find linked user
    let user = null;
    if (require('mongoose').connection.readyState === 1) {
      user = await User.findOne({ userId: record.userId }).select('+passwordHash');
    } else {
      const memoryUsers = await getInMemoryUsers();
      user = memoryUsers.find((u) => u.userId === record.userId || u.email.toLowerCase() === record.email.toLowerCase());
    }

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Linked user account not found.',
      });
    }

    // Hash new password using bcrypt 12 rounds
    const salt = await bcrypt.genSalt(12);
    const newHash = await bcrypt.hash(newPassword, salt);

    user.passwordHash = newHash;
    user.passwordChangedAt = new Date();
    user.mustChangePassword = false;

    if (require('mongoose').connection.readyState === 1) {
      await user.save();
      record.used = true;
      record.usedAt = new Date();
      await record.save();
    } else {
      record.used = true;
      record.usedAt = new Date();
    }

    // Invalidate all existing sessions for this user
    if (authenticateTokenMiddleware.invalidateUserSessions) {
      authenticateTokenMiddleware.invalidateUserSessions(user.userId);
    }

    return res.status(200).json({
      success: true,
      message: 'Password has been reset successfully. Please log in with your new password.',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/auth/recover-owner-password
 * Securely resets Owner password using server-side OWNER_RECOVERY_TOKEN
 * Designed for environments without shell access (e.g., Render Free tier)
 */
const recoverOwnerPassword = async (req, res, next) => {
  try {
    const configuredToken = process.env.OWNER_RECOVERY_TOKEN;

    // If recovery token is not configured on server, disable endpoint safely
    if (!configuredToken || configuredToken.trim().length < 8) {
      return res.status(503).json({
        success: false,
        message: 'Owner password recovery is disabled. Set OWNER_RECOVERY_TOKEN in server environment variables to enable.',
      });
    }

    const { email, recoveryToken, newPassword, confirmPassword } = req.body;

    if (!email || !recoveryToken || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Email, recovery token, and new password are required.',
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 8 characters long.',
      });
    }

    if (confirmPassword && newPassword !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'New password and confirmation password do not match.',
      });
    }

    // Check if recovery token has already been consumed
    if (consumedRecoveryTokens.has(configuredToken.trim())) {
      return res.status(403).json({
        success: false,
        message: 'This recovery token has already been used. Please update or rotate OWNER_RECOVERY_TOKEN in your server environment.',
      });
    }

    // Verify recovery token in constant time
    if (!timingSafeCompare(String(recoveryToken).trim(), configuredToken.trim())) {
      return res.status(401).json({
        success: false,
        message: 'Invalid recovery token or unauthorized credentials.',
      });
    }

    // Verify exact target Owner email (prevent account enumeration or modifying other roles)
    const targetOwnerEmail = (process.env.OWNER_EMAIL || 'malikhemanta297@gmail.com').toLowerCase().trim();
    const targetOwnerUserId = (process.env.OWNER_USER_ID || 'KIST-OWN-001').trim();
    const providedEmail = String(email).toLowerCase().trim();

    if (providedEmail !== targetOwnerEmail) {
      return res.status(401).json({
        success: false,
        message: 'Invalid recovery token or unauthorized credentials.',
      });
    }

    // Hash the new password with bcryptjs 12 rounds
    const salt = await bcrypt.genSalt(12);
    const newPasswordHash = await bcrypt.hash(newPassword, salt);

    let actionTaken = 'RESET';

    // Update in MongoDB if connected
    if (require('mongoose').connection.readyState === 1) {
      // 1. Check if an account with the supplied owner email already exists
      const existingUserByEmail = await User.findOne({ email: targetOwnerEmail }).select('+passwordHash');

      if (existingUserByEmail) {
        // Enforce role isolation: non-owner accounts cannot be converted/recovered via this route
        if (existingUserByEmail.role !== 'OWNER') {
          return res.status(400).json({
            success: false,
            message: `Account associated with ${targetOwnerEmail} has role '${existingUserByEmail.role}' and cannot be recovered via Owner recovery.`,
          });
        }

        // Case A: Existing OWNER account -> securely reset password and ensure ACTIVE status
        existingUserByEmail.passwordHash = newPasswordHash;
        existingUserByEmail.status = 'ACTIVE';
        await existingUserByEmail.save();
        actionTaken = 'RESET';
      } else {
        // 2. Target email does not exist. Check if another OWNER account is registered with a different email
        const existingOwnerOtherEmail = await User.findOne({ role: 'OWNER' }).select('+passwordHash');
        if (existingOwnerOtherEmail && existingOwnerOtherEmail.email.toLowerCase() !== targetOwnerEmail) {
          return res.status(409).json({
            success: false,
            message: `An existing Owner account is already registered with a different email (${existingOwnerOtherEmail.email}). Cannot automatically create a second Owner. Please reconcile the owner email or contact the system administrator.`,
          });
        }

        // Case B: No OWNER account exists -> bootstrap exactly one OWNER account safely
        const targetOwnerName = process.env.OWNER_NAME || 'Hemanta Malik';
        let targetOwnerUserId = process.env.OWNER_USER_ID || 'KIST-OWN-001';

        // Check if default userId is taken by any other user
        const existingUserId = await User.findOne({ userId: targetOwnerUserId });
        if (existingUserId) {
          targetOwnerUserId = `KIST-OWN-${Date.now().toString().slice(-4)}`;
        }

        try {
          const newOwner = new User({
            userId: targetOwnerUserId,
            name: targetOwnerName,
            email: targetOwnerEmail,
            passwordHash: newPasswordHash,
            role: 'OWNER',
            status: 'ACTIVE',
          });
          await newOwner.save();
          actionTaken = 'BOOTSTRAP';
        } catch (dbErr) {
          // Handle potential concurrent race condition safely
          if (dbErr.code === 11000) {
            const raceOwner = await User.findOne({ email: targetOwnerEmail }).select('+passwordHash');
            if (raceOwner && raceOwner.role === 'OWNER') {
              raceOwner.passwordHash = newPasswordHash;
              raceOwner.status = 'ACTIVE';
              await raceOwner.save();
              actionTaken = 'RESET';
            } else {
              throw dbErr;
            }
          } else {
            throw dbErr;
          }
        }
      }
    } else {
      // In-memory mode (standalone or test environment)
      const memoryUsers = await getInMemoryUsers();
      const existingUserByEmail = memoryUsers.find((u) => u.email.toLowerCase() === targetOwnerEmail);

      if (existingUserByEmail) {
        if (existingUserByEmail.role !== 'OWNER') {
          return res.status(400).json({
            success: false,
            message: `Account associated with ${targetOwnerEmail} has role '${existingUserByEmail.role}' and cannot be recovered via Owner recovery.`,
          });
        }
        existingUserByEmail.passwordHash = newPasswordHash;
        existingUserByEmail.status = 'ACTIVE';
        process.env.OWNER_PASSWORD = newPassword;
        cachedMemoryUsers = null;
        actionTaken = 'RESET';
      } else {
        const existingOwnerOtherEmail = memoryUsers.find((u) => u.role === 'OWNER');
        if (existingOwnerOtherEmail && existingOwnerOtherEmail.email.toLowerCase() !== targetOwnerEmail) {
          return res.status(409).json({
            success: false,
            message: `An existing Owner account is already registered with a different email (${existingOwnerOtherEmail.email}). Cannot automatically create a second Owner. Please reconcile the owner email or contact the system administrator.`,
          });
        }

        const targetOwnerName = process.env.OWNER_NAME || 'Hemanta Malik';
        const targetOwnerUserId = process.env.OWNER_USER_ID || 'KIST-OWN-001';
        const newOwner = new User({
          userId: targetOwnerUserId,
          name: targetOwnerName,
          email: targetOwnerEmail,
          passwordHash: newPasswordHash,
          role: 'OWNER',
          status: 'ACTIVE',
        });
        memoryUsers.push(newOwner);
        process.env.OWNER_PASSWORD = newPassword;
        cachedMemoryUsers = null;
        actionTaken = 'BOOTSTRAP';
      }
    }

    // Invalidate sessions for Owner upon password reset
    if (authenticateTokenMiddleware.invalidateUserSessions) {
      authenticateTokenMiddleware.invalidateUserSessions(targetOwnerUserId);
    }

    // Mark token as consumed for one-time protection
    consumedRecoveryTokens.add(configuredToken.trim());

    return res.status(200).json({
      success: true,
      action: actionTaken,
      message: actionTaken === 'BOOTSTRAP'
        ? 'Owner account has been initialized and secured successfully. Please remove or rotate OWNER_RECOVERY_TOKEN in Render environment variables and sign in with your new password.'
        : 'Owner password has been reset successfully. Please remove or rotate OWNER_RECOVERY_TOKEN in Render environment variables and sign in with your new password.',
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  login,
  getMe,
  changePassword,
  forgotPassword,
  verifyResetToken,
  resetPassword,
  logout,
  verifyToken,
  recoverOwnerPassword,
  consumedRecoveryTokens,
  getInMemoryUsers,
  memoryResetTokens,
  getLatestResetTokenForUser,
};
