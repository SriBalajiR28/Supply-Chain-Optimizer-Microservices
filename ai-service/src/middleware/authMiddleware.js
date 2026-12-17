const jwt = require('jsonwebtoken');

/**
 * Verifies the HS256 JWT Bearer token on incoming /ai/** requests and populates `req.user`
 * plus `req.authToken` so contextFetcher can forward the token to peer services.
 */
function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or invalid Authorization header' });
  }

  const token = authHeader.substring(7).trim();
  const secret =
    process.env.JWT_SECRET ||
    'SupplyChainOptimizerSuperSecretKey2026ForJwtSigningAndValidationAcrossSpringAndNode!';

  try {
    const decoded = jwt.verify(token, secret);
    req.user = {
      userId: decoded.userId || req.headers['x-user-id'] || '',
      email: decoded.sub || req.headers['x-user-email'] || '',
      role: decoded.role || req.headers['x-user-role'] || 'SUPPLY_CHAIN_MANAGER',
      fullName: decoded.fullName || '',
    };
    req.authToken = authHeader;
    return next();
  } catch (error) {
    return res.status(401).json({ error: 'Invalid or expired JWT token' });
  }
}

module.exports = authMiddleware;
