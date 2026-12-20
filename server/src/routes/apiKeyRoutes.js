import crypto from 'node:crypto';
import { Router } from 'express';
import { hashApiToken } from '../middleware/authenticate.js';
import { parsePositiveInt, requireString } from '../middleware/validate.js';
import { asyncHandler, HttpError } from '../utils/httpError.js';

export function createApiKeyRoutes({ apiKeyRepository }) {
  const router = Router();

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const keys = await apiKeyRepository.listByUser(req.user.id);
      res.json({ keys });
    })
  );

  router.post(
    '/',
    asyncHandler(async (req, res) => {
      const name = requireString(req.body?.name, 'Key name', { min: 1, max: 120 });
      const rawToken = `hlth_${crypto.randomBytes(24).toString('hex')}`;
      const tokenPrefix = rawToken.slice(0, 12);
      const tokenHash = hashApiToken(rawToken);

      const record = await apiKeyRepository.create({
        userId: req.user.id,
        name,
        tokenPrefix,
        tokenHash
      });

      res.status(201).json({ key: record, token: rawToken });
    })
  );

  router.delete(
    '/:id',
    asyncHandler(async (req, res) => {
      const id = parsePositiveInt(req.params.id, 'API key ID');
      const revoked = await apiKeyRepository.revoke(req.user.id, id);
      if (!revoked) throw new HttpError(404, 'API key not found or already revoked.');
      res.json({ ok: true });
    })
  );

  return router;
}
