import { Router } from 'express';
import { parseFlexibleDate, todayInTimezone } from '../utils/dateUtils.js';
import { asyncHandler, HttpError } from '../utils/httpError.js';

export function createShortcutsV1Routes({ userRepository, plannerRepository, fieldRepository, logService }) {
  const router = Router();

  router.get(
    '/planners',
    asyncHandler(async (req, res) => {
      const planners = await plannerRepository.listByUser(req.user.id);
      const enriched = await Promise.all(
        planners.map(async (planner) => {
          const fields = await fieldRepository.listByPlanner(req.user.id, planner.id);
          return {
            id: planner.id,
            name: planner.name,
            slug: planner.slug,
            is_default: planner.is_default,
            fields: fields.map((f) => ({
              key: f.field_key,
              label: f.label,
              type: f.field_type,
              unit: f.unit,
              options: f.field_type === 'select' ? f.options_json : undefined
            }))
          };
        })
      );
      res.json({ planners: enriched });
    })
  );

  router.get(
    '/planners/:slug/latest',
    asyncHandler(async (req, res) => {
      const planner = await logService.resolvePlannerForApi(req.user.id, req.params.slug);
      const payload = await logService.getTodayPayload(req.user.id, planner.id, req.query.date);
      const habits = payload.fields.filter((f) => f.field_type === 'boolean');
      const habitsDone = habits.filter((f) => f.currentValue === true).length;

      if (req.query.format === 'text') {
        const parts = [];
        if (habits.length > 0) parts.push(`${habitsDone}/${habits.length} done`);
        const numField = payload.fields.find((f) => f.field_type === 'number' && typeof f.currentValue === 'number');
        if (numField) {
          parts.push(`${numField.currentValue}${numField.unit ? ` ${numField.unit}` : ''}`);
        }
        const topStreak = habits.reduce((max, h) => Math.max(max, h.currentStreak || 0), 0);
        if (topStreak > 0) parts.push(`${topStreak}d streak`);
        if (payload.dayLog.day_status !== 'normal') parts.push(payload.dayLog.day_status);
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        return res.send(parts.length > 0 ? parts.join(' · ') : `${planner.name}: nothing logged yet`);
      }

      return res.json({
        planner: { id: planner.id, name: planner.name, slug: planner.slug },
        date: payload.date,
        day_status: payload.dayLog.day_status,
        reason: payload.dayLog.reason,
        habits_done: habitsDone,
        habits_total: habits.length,
        fields: payload.fields.map((f) => ({
          key: f.field_key,
          label: f.label,
          type: f.field_type,
          unit: f.unit,
          todayValue: f.currentValue,
          lastValue: f.previousValue,
          suggestedValue: f.suggestedValue,
          streak: f.currentStreak
        }))
      });
    })
  );

  router.post(
    '/log',
    asyncHandler(async (req, res) => {
      const body = req.body || {};
      const user = await userRepository.findById(req.user.id);
      const planner = await logService.resolvePlannerForApi(req.user.id, body.planner);

      let targetDate = todayInTimezone(user?.timezone || 'UTC');
      if (body.date) {
        const parsedDate = parseFlexibleDate(body.date, 'dmy');
        if (!parsedDate) throw new HttpError(400, 'Could not understand the date format. Use YYYY-MM-DD.');
        targetDate = parsedDate;
      }

      const values = { ...(body.values && typeof body.values === 'object' ? body.values : {}) };
      const deltas = { ...(body.deltas && typeof body.deltas === 'object' ? body.deltas : {}) };

      if (body.field && body.value !== undefined) {
        values[String(body.field)] = body.value;
      }
      if (body.field && body.delta !== undefined) {
        deltas[String(body.field)] = body.delta;
      }

      const result = await logService.saveDayLog(req.user.id, planner.id, targetDate, {
        dayStatus: body.status ?? body.day_status,
        reason: body.reason,
        values,
        deltas,
        source: 'api'
      });

      res.json({
        ok: true,
        message: result.message,
        planner: planner.slug,
        date: result.date,
        day_status: result.dayLog.day_status,
        reason: result.dayLog.reason,
        values: Object.fromEntries(result.fields.map((f) => [f.field_key, f.currentValue])),
        streaks: Object.fromEntries(
          result.fields.filter((f) => f.field_type === 'boolean').map((f) => [f.field_key, f.currentStreak])
        ),
        warnings: result.warnings
      });
    })
  );

  return router;
}
