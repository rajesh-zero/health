import { Router } from 'express';
import { optionalString, parsePositiveInt, requireString } from '../middleware/validate.js';
import { asyncHandler, HttpError } from '../utils/httpError.js';
import { ensureUniqueKey, toFieldKey, toSlug } from '../utils/slugUtils.js';

export function createPlannerRoutes({ plannerRepository, fieldRepository, plannerService }) {
  const router = Router();

  router.get('/templates', (_req, res) => {
    res.json({ templates: plannerService.listTemplates() });
  });

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const includeArchived = req.query.includeArchived === 'true';
      const planners = await plannerRepository.listByUser(req.user.id, { includeArchived });
      res.json({ planners });
    })
  );

  router.post(
    '/',
    asyncHandler(async (req, res) => {
      const name = optionalString(req.body?.name, 120);
      const templateKey = req.body?.templateKey ? String(req.body.templateKey).trim() : 'blank';
      const planner = await plannerService.createFromTemplate(req.user.id, templateKey, {
        name: name || undefined,
        slug: req.body?.slug ? toSlug(req.body.slug) : undefined,
        description: req.body?.description !== undefined ? optionalString(req.body.description, 255) : undefined,
        icon: req.body?.icon ? String(req.body.icon).slice(0, 40) : undefined,
        accentColor: req.body?.accent_color ? String(req.body.accent_color).slice(0, 20) : undefined,
        isDefault: req.body?.is_default === true
      });
      const fields = await fieldRepository.listByPlanner(req.user.id, planner.id);
      res.status(201).json({ planner: { ...planner, field_count: fields.length }, fields });
    })
  );

  router.get(
    '/:plannerId',
    asyncHandler(async (req, res) => {
      const plannerId = parsePositiveInt(req.params.plannerId, 'planner ID');
      const planner = await plannerRepository.findById(req.user.id, plannerId);
      if (!planner) throw new HttpError(404, 'Planner not found.');
      const includeArchived = req.query.includeArchived === 'true';
      const fields = await fieldRepository.listByPlanner(req.user.id, plannerId, { includeArchived });
      res.json({ planner, fields });
    })
  );

  router.patch(
    '/:plannerId',
    asyncHandler(async (req, res) => {
      const plannerId = parsePositiveInt(req.params.plannerId, 'planner ID');
      const existing = await plannerRepository.findById(req.user.id, plannerId);
      if (!existing) throw new HttpError(404, 'Planner not found.');

      const updates = {};
      if (req.body?.name !== undefined) {
        updates.name = requireString(req.body.name, 'Planner name', { min: 1, max: 120 });
      }
      if (req.body?.slug !== undefined) {
        const slugs = await plannerRepository.listSlugs(req.user.id);
        slugs.delete(existing.slug);
        updates.slug = ensureUniqueKey(toSlug(req.body.slug, existing.slug), slugs, '-');
      }
      if (req.body?.description !== undefined) {
        updates.description = optionalString(req.body.description, 255);
      }
      if (req.body?.icon !== undefined) {
        updates.icon = String(req.body.icon).slice(0, 40);
      }
      if (req.body?.accent_color !== undefined) {
        updates.accent_color = String(req.body.accent_color).slice(0, 20);
      }
      if (req.body?.is_default === true) {
        await plannerRepository.clearDefault(req.user.id);
        updates.is_default = true;
      }
      if (req.body?.archived !== undefined) {
        updates.archived_at = req.body.archived ? new Date().toISOString().slice(0, 19).replace('T', ' ') : null;
      }

      const planner = await plannerRepository.update(req.user.id, plannerId, updates);
      res.json({ planner });
    })
  );

  router.delete(
    '/:plannerId',
    asyncHandler(async (req, res) => {
      const plannerId = parsePositiveInt(req.params.plannerId, 'planner ID');
      const deleted = await plannerRepository.delete(req.user.id, plannerId);
      if (!deleted) throw new HttpError(404, 'Planner not found.');
      res.json({ ok: true });
    })
  );

  router.post(
    '/:plannerId/fields',
    asyncHandler(async (req, res) => {
      const plannerId = parsePositiveInt(req.params.plannerId, 'planner ID');
      const field = await plannerService.addField(req.user.id, plannerId, req.body || {});
      res.status(201).json({ field });
    })
  );

  router.put(
    '/:plannerId/fields/reorder',
    asyncHandler(async (req, res) => {
      const plannerId = parsePositiveInt(req.params.plannerId, 'planner ID');
      const orderedIds = Array.isArray(req.body?.orderedIds) ? req.body.orderedIds : [];
      const fields = await plannerService.reorderFields(req.user.id, plannerId, orderedIds);
      res.json({ fields });
    })
  );

  router.patch(
    '/:plannerId/fields/:fieldId',
    asyncHandler(async (req, res) => {
      const plannerId = parsePositiveInt(req.params.plannerId, 'planner ID');
      const fieldId = parsePositiveInt(req.params.fieldId, 'field ID');
      const existing = await fieldRepository.findById(req.user.id, plannerId, fieldId);
      if (!existing) throw new HttpError(404, 'Field not found.');

      const updates = {};
      if (req.body?.label !== undefined) {
        updates.label = requireString(req.body.label, 'Field label', { min: 1, max: 120 });
      }
      if (req.body?.field_key !== undefined) {
        const keys = await fieldRepository.listKeys(req.user.id, plannerId);
        keys.delete(existing.field_key);
        updates.field_key = ensureUniqueKey(toFieldKey(req.body.field_key, existing.field_key), keys, '_');
      }
      if (req.body?.unit !== undefined) updates.unit = optionalString(req.body.unit, 24);
      if (req.body?.default_value !== undefined) updates.default_value = optionalString(req.body.default_value, 255);
      if (req.body?.use_profile_default !== undefined) updates.use_profile_default = optionalString(req.body.use_profile_default, 40);
      if (req.body?.use_last_value !== undefined) updates.use_last_value = Boolean(req.body.use_last_value);
      if (req.body?.step_size !== undefined) {
        updates.step_size = req.body.step_size === '' || req.body.step_size === null ? null : Number(req.body.step_size);
      }
      if (req.body?.quick_deltas !== undefined) {
        if (Array.isArray(req.body.quick_deltas)) {
          updates.quick_deltas = req.body.quick_deltas.map(Number).filter(Number.isFinite);
        } else if (typeof req.body.quick_deltas === 'string') {
          const parsed = req.body.quick_deltas
            .split(',')
            .map((s) => Number(s.trim()))
            .filter(Number.isFinite);
          updates.quick_deltas = parsed.length > 0 ? parsed : null;
        } else {
          updates.quick_deltas = null;
        }
      }
      if (req.body?.target_value !== undefined) {
        updates.target_value = req.body.target_value === '' || req.body.target_value === null ? null : Number(req.body.target_value);
      }
      if (req.body?.target_direction !== undefined) {
        if (['lower', 'higher', 'exact', 'none'].includes(req.body.target_direction)) {
          updates.target_direction = req.body.target_direction;
        }
      }
      if (req.body?.target_band_min !== undefined) {
        updates.target_band_min = req.body.target_band_min === '' || req.body.target_band_min === null ? null : Number(req.body.target_band_min);
      }
      if (req.body?.target_band_max !== undefined) {
        updates.target_band_max = req.body.target_band_max === '' || req.body.target_band_max === null ? null : Number(req.body.target_band_max);
      }
      if (req.body?.group_name !== undefined) {
        updates.group_name = optionalString(req.body.group_name, 40);
      }
      if (req.body?.weekly_target_days !== undefined) {
        updates.weekly_target_days =
          req.body.weekly_target_days === '' || req.body.weekly_target_days === null
            ? null
            : Math.min(7, Math.max(1, Number(req.body.weekly_target_days)));
      }
      if (req.body?.options_json !== undefined) {
        if (existing.field_type === 'select' && typeof req.body.options_json === 'string') {
          updates.options_json = req.body.options_json
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
        } else {
          updates.options_json = req.body.options_json;
        }
      }
      if (req.body?.show_on_today !== undefined) updates.show_on_today = Boolean(req.body.show_on_today);
      if (req.body?.chart_enabled !== undefined) updates.chart_enabled = Boolean(req.body.chart_enabled);
      if (req.body?.archived !== undefined) {
        updates.archived_at = req.body.archived ? new Date().toISOString().slice(0, 19).replace('T', ' ') : null;
      }

      const field = await fieldRepository.update(req.user.id, plannerId, fieldId, updates);
      res.json({ field });
    })
  );

  router.delete(
    '/:plannerId/fields/:fieldId',
    asyncHandler(async (req, res) => {
      const plannerId = parsePositiveInt(req.params.plannerId, 'planner ID');
      const fieldId = parsePositiveInt(req.params.fieldId, 'field ID');
      const deleted = await fieldRepository.delete(req.user.id, plannerId, fieldId);
      if (!deleted) throw new HttpError(404, 'Field not found.');
      res.json({ ok: true });
    })
  );

  return router;
}
