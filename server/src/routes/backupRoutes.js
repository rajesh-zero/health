import { Router } from 'express';
import { asyncHandler } from '../utils/httpError.js';

export function createBackupRoutes({ backupService }) {
  const router = Router();

  router.get(
    '/export',
    asyncHandler(async (req, res) => {
      const payload = await backupService.exportAll(req.user.id);
      const stamp = new Date().toISOString().slice(0, 10);
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="healthy-backup-${stamp}.json"`);
      res.send(JSON.stringify(payload, null, 2));
    })
  );

  router.post(
    '/import',
    asyncHandler(async (req, res) => {
      const result = await backupService.importAll(req.user.id, req.body);
      res.status(201).json(result);
    })
  );

  return router;
}
