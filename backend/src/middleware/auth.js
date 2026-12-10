import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET;

/**
 * Verifies the `Authorization: Bearer <token>` header and attaches the
 * authenticated user's id to `req.userId`. Sends a 401 JSON error otherwise.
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
    return next();
  } catch {
    return res.status(401).json({ error: 'Your session is invalid or has expired. Please log in again.' });
  }
}
