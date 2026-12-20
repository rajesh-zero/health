import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { HttpError } from '../utils/httpError.js';

export const AUTH_COOKIE_NAME = 'healthy_session';

export function hashApiToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

export function createAuthenticateMiddleware(jwtSecret, apiKeyRepository = null) {
  return async (req, _res, next) => {
    try {
      const authHeader = req.headers.authorization || '';
      const headerApiKey = req.headers['x-api-key'];
      let rawApiKey = null;

      if (typeof headerApiKey === 'string' && headerApiKey.trim()) {
        rawApiKey = headerApiKey.trim();
      } else if (authHeader.startsWith('Bearer ')) {
        rawApiKey = authHeader.slice(7).trim();
      }

      if (rawApiKey && apiKeyRepository) {
        const tokenHash = hashApiToken(rawApiKey);
        const tokenRecord = await apiKeyRepository.findActiveByHash(tokenHash);
        if (!tokenRecord) {
          return next(new HttpError(401, 'Invalid or revoked API key.'));
        }
        req.user = {
          id: tokenRecord.user_id,
          email: tokenRecord.email,
          name: tokenRecord.name,
          authType: 'api_key',
          apiKeyId: tokenRecord.id
        };
        apiKeyRepository.touchLastUsed(tokenRecord.id).catch(() => {});
        return next();
      }

      const cookieToken = req.cookies?.[AUTH_COOKIE_NAME];
      if (!cookieToken) {
        return next(new HttpError(401, 'Authentication required.'));
      }

      const decoded = jwt.verify(cookieToken, jwtSecret);
      req.user = {
        id: Number(decoded.sub),
        email: decoded.email,
        name: decoded.name,
        authType: 'session'
      };
      return next();
    } catch {
      return next(new HttpError(401, 'Session expired or invalid. Please sign in again.'));
    }
  };
}

export function requireSessionAuth(req, _res, next) {
  if (!req.user || req.user.authType !== 'session') {
    return next(new HttpError(403, 'This action requires a browser sign-in session, not an API key.'));
  }
  return next();
}
