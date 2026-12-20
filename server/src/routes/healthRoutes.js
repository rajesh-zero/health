import { Router } from 'express';

export function createHealthRoutes({ checkDatabase }) {
  const router = Router();

  router.get('/health', async (_req, res) => {
    try {
      await checkDatabase();
      res.json({ status: 'ok', database: 'connected' });
    } catch {
      res.status(503).json({ status: 'error', database: 'disconnected' });
    }
  });

  return router;
}
