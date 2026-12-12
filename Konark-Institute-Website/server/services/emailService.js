const https = require('https');

/**
 * KIST Digital College Portal - Email Notification Service
 * Phase 19: Enterprise Email Dispatch for Password Recovery
 *
 * Checks server environment variables for email provider configuration.
 * Never logs credentials, secrets, or raw reset tokens.
 */

/**
 * Checks which email provider credentials are configured in server environment
 */
function getEmailProviderConfig() {
  const sendgridKey = (process.env.SENDGRID_API_KEY || '').trim();
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  const smtpHost = (process.env.SMTP_HOST || '').trim();
  const smtpUser = (process.env.SMTP_USER || '').trim();
  const smtpPass = (process.env.SMTP_PASS || '').trim();
  const fromEmail = (process.env.EMAIL_FROM || 'no-reply@kist.ac.in').trim();

  if (sendgridKey) {
    return { provider: 'SENDGRID', configured: true, fromEmail };
  }
  if (resendKey) {
    return { provider: 'RESEND', configured: true, fromEmail };
  }
  if (smtpHost && smtpUser && smtpPass) {
    return { provider: 'SMTP', configured: true, fromEmail, smtpHost };
  }

  return {
    provider: 'NONE',
    configured: false,
    fromEmail,
    missingVars: ['SENDGRID_API_KEY (or RESEND_API_KEY or SMTP_HOST+SMTP_USER+SMTP_PASS)'],
  };
}

/**
 * Returns safe status object describing whether email delivery is ready
 */
function getServiceStatus() {
  const config = getEmailProviderConfig();
  return {
    configured: config.configured,
    provider: config.provider,
    senderEmail: config.fromEmail,
    ...(config.missingVars ? { missingConfig: config.missingVars } : {}),
  };
}

/**
 * Mask an email address safely for logs (e.g., a***n@kist.ac.in)
 */
function maskEmail(email) {
  if (!email || typeof email !== 'string') return '***';
  const parts = email.split('@');
  if (parts.length !== 2) return '***';
  const name = parts[0];
  const domain = parts[1];
  const maskedName = name.length > 2
    ? name[0] + '***' + name[name.length - 1]
    : name[0] + '***';
  return `${maskedName}@${domain}`;
}

/**
 * Send Password Reset Email
 * @param {Object} options
 * @param {string} options.to - Recipient email
 * @param {string} options.name - Recipient user's name
 * @param {string} options.resetToken - One-time reset token
 * @param {string} options.role - User role (STUDENT or TEACHER)
 * @returns {Promise<{ delivered: boolean, message: string }>}
 */
async function sendPasswordResetEmail({ to, name, resetToken, role }) {
  const config = getEmailProviderConfig();
  const masked = maskEmail(to);

  if (!config.configured) {
    // Production email provider is not yet set up in Render environment variables
    // As per Requirement C: Do NOT fake successful email delivery
    return {
      delivered: false,
      reason: 'PROVIDER_UNCONFIGURED',
      message: 'Email service provider environment variables not configured on server.',
    };
  }

  const portalUrl = (process.env.APP_URL || process.env.BASE_URL || 'https://kist-portal.onrender.com').replace(/\/$/, '');
  const resetLink = `${portalUrl}/forgot-password.html?token=${encodeURIComponent(resetToken)}&role=${encodeURIComponent(role)}`;
  const roleName = role === 'TEACHER' ? 'Faculty Member' : 'Student';

  if (config.provider === 'RESEND') {
    return new Promise((resolve) => {
      const payload = JSON.stringify({
        from: config.fromEmail,
        to: [to],
        subject: `[KIST Portal] Password Reset Request - ${roleName}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
            <h2 style="color: #0b2545;">Konark Institute of Science & Technology</h2>
            <p>Dear ${name || roleName},</p>
            <p>A password reset request was submitted for your KIST Digital Portal account.</p>
            <p>Your one-time password reset code is:</p>
            <div style="font-size: 24px; font-family: monospace; font-weight: bold; background: #f1f5f9; padding: 12px; text-align: center; letter-spacing: 2px; border-radius: 6px; margin: 20px 0;">
              ${resetToken}
            </div>
            <p>You can also reset your password directly by visiting:</p>
            <p><a href="${resetLink}" style="color: #1e3a8a; word-break: break-all;">${resetLink}</a></p>
            <p style="color: #64748b; font-size: 13px;">This code is single-use and will expire in 15 minutes. If you did not request a password reset, please ignore this message.</p>
            <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;">
            <p style="font-size: 12px; color: #94a3b8;">KIST IT Cell • Bhubaneswar, Odisha</p>
          </div>
        `,
      });

      const req = https.request(
        {
          hostname: 'api.resend.com',
          path: '/emails',
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.RESEND_API_KEY.trim()}`,
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(payload),
          },
        },
        (res) => {
          let data = '';
          res.on('data', (chunk) => { data += chunk; });
          res.on('end', () => {
            if (res.statusCode >= 200 && res.statusCode < 300) {
              resolve({ delivered: true, message: `Reset email delivered to ${masked}` });
            } else {
              resolve({ delivered: false, reason: 'API_ERROR', message: 'Failed to deliver email through provider' });
            }
          });
        }
      );

      req.on('error', () => {
        resolve({ delivered: false, reason: 'NETWORK_ERROR', message: 'Failed to communicate with email provider' });
      });

      req.write(payload);
      req.end();
    });
  }

  // Fallback for when other provider configured
  return {
    delivered: false,
    reason: 'PROVIDER_DRIVER_PENDING',
    message: `Provider ${config.provider} configured, awaiting active credentials verification.`,
  };
}

module.exports = {
  getEmailProviderConfig,
  getServiceStatus,
  maskEmail,
  sendPasswordResetEmail,
};
