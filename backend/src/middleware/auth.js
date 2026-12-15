import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET;

/**
 * Verifies the `Authorization: Bearer <token>` header and attaches the
 * authenticated user's id (`req.userId`) and role (`req.userRole`).
 * Sends a 401 JSON error otherwise.
 */
export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (!scheme || scheme.toLowerCase() !== 'bearer' || !token) {
    return res
      .status(401)
      .json({ error: 'Authentication required. Please log in and send your token as a Bearer header.' });
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.userId = payload.id;
    req.userRole = payload.role || 'user';
    return next();
  } catch {
    return res.status(401).json({ error: 'Your session is invalid or has expired. Please log in again.' });
  }
}

/**
 * Gate for admin-only routes. Must run after requireAuth (it reads
 * req.userRole). Sends a friendly 403 JSON error for non-admin tokens.
 */
export function requireAdmin(req, res, next) {
  if (req.userRole !== 'admin') {
    return res.status(403).json({ error: 'Admin access required.' });
  }
  return next();
}
