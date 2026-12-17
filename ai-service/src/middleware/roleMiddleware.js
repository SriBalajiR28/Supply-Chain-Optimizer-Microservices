/**
 * Express RBAC middleware factory restricting AI actions (such as approving PO plans)
 * to authorized user roles.
 *
 * @param {...string} allowedRoles permitted role names
 */
function requireRoles(...allowedRoles) {
  return (req, res, next) => {
    const userRole = req.user?.role;
    if (!userRole || !allowedRoles.includes(userRole)) {
      return res.status(403).json({
        error: `Access denied for role ${userRole || 'UNKNOWN'}. Allowed: ${allowedRoles.join(', ')}`,
      });
    }
    return next();
  };
}

module.exports = requireRoles;
