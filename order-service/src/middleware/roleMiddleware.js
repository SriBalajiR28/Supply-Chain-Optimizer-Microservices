/**
 * Factory returning Express RBAC middleware that restricts a route to specific user roles.
 * Must run after authMiddleware so `req.user.role` is populated.
 *
 * @param {...string} allowedRoles list of permitted role names (e.g., 'ADMIN', 'SUPPLY_CHAIN_MANAGER')
 */
function requireRoles(...allowedRoles) {
  return (req, res, next) => {
    const userRole = req.user?.role;
    // Reject with HTTP 403 Forbidden if the user's role is not in allowedRoles
    if (!userRole || !allowedRoles.includes(userRole)) {
      return res.status(403).json({
        error: `Access denied for role ${userRole || 'UNKNOWN'}. Allowed: ${allowedRoles.join(', ')}`,
      });
    }
    return next();
  };
}

module.exports = requireRoles;
