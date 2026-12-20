import { Router } from 'express';
import { AUTH_COOKIE_NAME, requireSessionAuth } from '../middleware/authenticate.js';
import { optionalNumber, optionalString, requireEmail, requireString } from '../middleware/validate.js';
import { asyncHandler, HttpError } from '../utils/httpError.js';
import { isValidTimezone } from '../utils/dateUtils.js';

function cookieOptions(cookieSecure) {
  return {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    secure: Boolean(cookieSecure),
    maxAge: 30 * 24 * 60 * 60 * 1000
  };
}

export function createAuthRoutes({
  authService,
  userRepository,
  authenticate,
  cookieSecure,
  allowRegistration = true,
  authLimiter
}) {
  const router = Router();

  router.get('/config', (_req, res) => {
    res.json({ allowRegistration: Boolean(allowRegistration) });
  });

  router.post(
    '/register',
    authLimiter,
    asyncHandler(async (req, res) => {
      if (!allowRegistration) {
        throw new HttpError(403, 'New account registration is currently closed.');
      }
      const name = requireString(req.body?.name, 'Name', { min: 1, max: 120 });
      const email = requireEmail(req.body?.email);
      const password = requireString(req.body?.password, 'Password', { min: 8, max: 200 });
      const timezone = req.body?.timezone ? String(req.body.timezone).trim() : 'UTC';
      const templateKey = req.body?.templateKey ? String(req.body.templateKey).trim() : 'health-cut';

      const { user, token } = await authService.register({ name, email, password, timezone, templateKey });
      res.cookie(AUTH_COOKIE_NAME, token, cookieOptions(cookieSecure));
      res.status(201).json({ user });
    })
  );

  router.post(
    '/login',
    authLimiter,
    asyncHandler(async (req, res) => {
      const email = requireEmail(req.body?.email);
      const password = requireString(req.body?.password, 'Password', { min: 1, max: 200 });
      const { user, token } = await authService.login({ email, password });
      res.cookie(AUTH_COOKIE_NAME, token, cookieOptions(cookieSecure));
      res.json({ user });
    })
  );

  router.post('/logout', (_req, res) => {
    res.clearCookie(AUTH_COOKIE_NAME, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      secure: Boolean(cookieSecure)
    });
    res.json({ ok: true });
  });

  router.get(
    '/me',
    authenticate,
    asyncHandler(async (req, res) => {
      const user = await userRepository.findById(req.user.id);
      if (!user) throw new HttpError(404, 'User not found.');
      res.json({ user, authType: req.user.authType });
    })
  );

  router.patch(
    '/profile',
    authenticate,
    requireSessionAuth,
    asyncHandler(async (req, res) => {
      const updates = {};
      if (req.body?.name !== undefined) {
        updates.name = requireString(req.body.name, 'Name', { min: 1, max: 120 });
      }
      if (req.body?.timezone !== undefined) {
        const tz = String(req.body.timezone || '').trim();
        if (!isValidTimezone(tz)) throw new HttpError(400, 'Invalid timezone.');
        updates.timezone = tz;
      }
      if (req.body?.default_weight !== undefined) {
        updates.default_weight = optionalNumber(req.body.default_weight, 'Starting weight', { min: 1, max: 999 });
      }
      if (req.body?.target_weight !== undefined) {
        updates.target_weight = optionalNumber(req.body.target_weight, 'Target weight', { min: 1, max: 999 });
      }
      if (req.body?.weight_unit !== undefined) {
        const unit = String(req.body.weight_unit || '').trim().toLowerCase();
        if (!['kg', 'lb'].includes(unit)) throw new HttpError(400, 'Weight unit must be kg or lb.');
        updates.weight_unit = unit;
      }
      if (req.body?.height_cm !== undefined) {
        updates.height_cm = optionalNumber(req.body.height_cm, 'Height', { min: 30, max: 300 });
      }
      if (req.body?.default_reasons !== undefined) {
        if (!Array.isArray(req.body.default_reasons)) {
          throw new HttpError(400, 'Quick reasons must be a list.');
        }
        const cleaned = req.body.default_reasons
          .map((item) => optionalString(item, 40))
          .filter(Boolean)
          .slice(0, 12);
        updates.default_reasons = cleaned;
      }

      const user = await userRepository.updateProfile(req.user.id, updates);
      res.json({ user });
    })
  );

  router.post(
    '/change-password',
    authenticate,
    requireSessionAuth,
    asyncHandler(async (req, res) => {
      const currentPassword = requireString(req.body?.currentPassword, 'Current password', { min: 1, max: 200 });
      const newPassword = requireString(req.body?.newPassword, 'New password', { min: 8, max: 200 });
      await authService.changePassword(req.user.id, { currentPassword, newPassword });
      res.json({ ok: true });
    })
  );

  router.delete(
    '/account',
    authenticate,
    requireSessionAuth,
    asyncHandler(async (req, res) => {
      const password = requireString(req.body?.password, 'Password', { min: 1, max: 200 });
      await authService.deleteAccount(req.user.id, { password });
      res.clearCookie(AUTH_COOKIE_NAME, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: Boolean(cookieSecure)
      });
      res.json({ ok: true });
    })
  );

  return router;
}
