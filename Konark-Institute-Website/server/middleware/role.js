/**
 * Role-Based Access Control Middleware
 * Restricts route access to specific roles
 * Supported roles: 'OWNER', 'TEACHER', 'STUDENT'
 *
 * @param  {...string} allowedRoles - List of authorized role names
 */
const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user || !req.user.role) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required before role verification.',
      });
    }

    const userRole = req.user.role.toUpperCase();
    const normalizedAllowed = allowedRoles.map((r) => r.toUpperCase());

    if (!normalizedAllowed.includes(userRole)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden. Role '${userRole}' does not have permission to access this resource. Required: ${normalizedAllowed.join(', ')}`,
      });
    }

    next();
  };
};

module.exports = {
  authorizeRoles,
};
