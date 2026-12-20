import { Router } from 'express';
import { parsePositiveInt } from '../middleware/validate.js';
import { asyncHandler, HttpError } from '../utils/httpError.js';

export function createLogRoutes({ logService, logRepository, insightsService, csvService }) {
  const router = Router();

  router.get(
    '/:plannerId/today',
    asyncHandler(async (req, res) => {
      const plannerId = parsePositiveInt(req.params.plannerId, 'planner ID');
      const payload = await logService.getTodayPayload(req.user.id, plannerId, req.query.date);
      res.json(payload);
    })
  );

  router.put(
    '/:plannerId/logs/:date',
    asyncHandler(async (req, res) => {
      const plannerId = parsePositiveInt(req.params.plannerId, 'planner ID');
      const result = await logService.saveDayLog(req.user.id, plannerId, req.params.date, {
        dayStatus: req.body?.day_status ?? req.body?.status,
        reason: req.body?.reason,
        values: req.body?.values || {},
        deltas: req.body?.deltas || {},
        source: req.user.authType === 'api_key' ? 'api' : 'web'
      });
      res.json(result);
    })
  );

  router.get(
    '/:plannerId/logs',
    asyncHandler(async (req, res) => {
      const plannerId = parsePositiveInt(req.params.plannerId, 'planner ID');
      const limit = Math.min(500, Math.max(1, Number(req.query.limit) || 120));
      const offset = Math.max(0, Number(req.query.offset) || 0);
      const data = await logService.listLogsPivoted(req.user.id, plannerId, {
        from: req.query.from || null,
        to: req.query.to || null,
        status: req.query.status || null,
        search: req.query.q || null,
        limit,
        offset
      });
      res.json(data);
    })
  );

  router.delete(
    '/:plannerId/logs/:date',
    asyncHandler(async (req, res) => {
      const plannerId = parsePositiveInt(req.params.plannerId, 'planner ID');
      const deleted = await logRepository.deleteDayLogByDate(req.user.id, plannerId, req.params.date);
      if (!deleted) throw new HttpError(404, 'Log entry not found for that date.');
      res.json({ ok: true });
    })
  );

  router.get(
    '/:plannerId/insights',
    asyncHandler(async (req, res) => {
      const plannerId = parsePositiveInt(req.params.plannerId, 'planner ID');
      const rawDays = req.query.days;
      const days = rawDays === 'all' ? 'all' : Math.min(365, Math.max(7, Number(rawDays) || 30));
      const insights = await insightsService.getInsights(req.user.id, plannerId, days);
      res.json(insights);
    })
  );

  router.get(
    '/:plannerId/export.csv',
    asyncHandler(async (req, res) => {
      const plannerId = parsePositiveInt(req.params.plannerId, 'planner ID');
      const { filename, csv } = await csvService.exportPlannerCsv(req.user.id, plannerId);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(csv);
    })
  );

  router.post(
    '/:plannerId/import/preview',
    asyncHandler(async (req, res) => {
      const plannerId = parsePositiveInt(req.params.plannerId, 'planner ID');
      const csvText = String(req.body?.csvText || '');
      const datePreference = req.body?.datePreference === 'mdy' ? 'mdy' : 'dmy';
      const preview = await csvService.previewImport(req.user.id, plannerId, csvText, datePreference);
      res.json(preview);
    })
  );

  router.post(
    '/:plannerId/import/commit',
    asyncHandler(async (req, res) => {
      const plannerId = parsePositiveInt(req.params.plannerId, 'planner ID');
      const csvText = String(req.body?.csvText || '');
      const columnMappings = Array.isArray(req.body?.columnMappings) ? req.body.columnMappings : [];
      const datePreference = req.body?.datePreference === 'mdy' ? 'mdy' : 'dmy';
      const inferStatus = req.body?.inferStatus !== false;
      const result = await csvService.commitImport(req.user.id, plannerId, {
        csvText,
        columnMappings,
        datePreference,
        inferStatus
      });
      res.json(result);
    })
  );

  return router;
}
