import { findTemplate, PLANNER_TEMPLATES } from '../config/templates.js';
import { HttpError } from '../utils/httpError.js';
import { ensureUniqueKey, toFieldKey, toSlug } from '../utils/slugUtils.js';
import { defaultQuickDeltasForField } from '../utils/valueParser.js';

const VALID_FIELD_TYPES = new Set(['boolean', 'number', 'select', 'scale', 'duration', 'text']);
const VALID_DIRECTIONS = new Set(['lower', 'higher', 'exact', 'none']);

export function createPlannerService({ plannerRepository, fieldRepository, logRepository }) {
  async function createFromTemplate(userId, templateKey = 'health-cut', overrides = {}) {
    const template = findTemplate(templateKey) || findTemplate('health-cut');
    const name = overrides.name || template.name;
    const baseSlug = toSlug(overrides.slug || name, template.slug);

    return logRepository.withTransaction(async (conn) => {
      const existingSlugs = await plannerRepository.listSlugs(userId, conn);
      const slug = ensureUniqueKey(baseSlug, existingSlugs, '-');
      const existingPlanners = await plannerRepository.listByUser(userId);
      const shouldBeDefault = overrides.isDefault !== undefined ? Boolean(overrides.isDefault) : existingPlanners.length === 0;

      if (shouldBeDefault) {
        await plannerRepository.clearDefault(userId, conn);
      }

      const plannerId = await plannerRepository.create(
        {
          userId,
          name,
          slug,
          description: overrides.description !== undefined ? overrides.description : template.description,
          icon: overrides.icon || template.icon,
          accentColor: overrides.accentColor || template.accent_color,
          isDefault: shouldBeDefault,
          sortOrder: existingPlanners.length
        },
        conn
      );

      for (let i = 0; i < template.fields.length; i += 1) {
        const tplField = template.fields[i];
        await fieldRepository.create(
          {
            user_id: userId,
            planner_id: plannerId,
            field_key: tplField.field_key,
            label: tplField.label,
            field_type: tplField.field_type,
            unit: tplField.unit ?? null,
            default_value: tplField.default_value ?? null,
            use_profile_default: tplField.use_profile_default ?? null,
            use_last_value: tplField.use_last_value ?? 1,
            step_size: tplField.step_size ?? null,
            quick_deltas: tplField.quick_deltas ?? null,
            target_value: tplField.target_value ?? null,
            target_direction: tplField.target_direction ?? 'none',
            weekly_target_days: tplField.weekly_target_days ?? null,
            options_json: tplField.options_json ?? null,
            show_on_today: tplField.show_on_today ?? 1,
            chart_enabled: tplField.chart_enabled ?? 1,
            sort_order: i
          },
          conn
        );
      }

      return plannerRepository.findById(userId, plannerId, conn);
    });
  }

  async function addField(userId, plannerId, payload) {
    const planner = await plannerRepository.findById(userId, plannerId);
    if (!planner) throw new HttpError(404, 'Planner not found.');

    const fieldType = payload.field_type;
    if (!VALID_FIELD_TYPES.has(fieldType)) {
      throw new HttpError(400, 'Invalid field type.');
    }

    const label = String(payload.label || '').trim();
    if (!label || label.length > 120) {
      throw new HttpError(400, 'Field label must be between 1 and 120 characters.');
    }

    const existingFields = await fieldRepository.listByPlanner(userId, plannerId, { includeArchived: true });
    const existingKeys = new Set(existingFields.map((f) => f.field_key));
    const requestedKey = payload.field_key ? toFieldKey(payload.field_key) : toFieldKey(label);
    const fieldKey = ensureUniqueKey(requestedKey, existingKeys, '_');

    const targetDirection = VALID_DIRECTIONS.has(payload.target_direction) ? payload.target_direction : 'none';
    const quickDeltas =
      Array.isArray(payload.quick_deltas) && payload.quick_deltas.length > 0
        ? payload.quick_deltas.map(Number).filter(Number.isFinite)
        : fieldType === 'number' || fieldType === 'duration'
          ? defaultQuickDeltasForField({
              field_key: fieldKey,
              field_type: fieldType,
              unit: payload.unit,
              step_size: payload.step_size
            })
          : null;

    let optionsJson = payload.options_json ?? null;
    if (fieldType === 'select' && typeof optionsJson === 'string') {
      optionsJson = optionsJson
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    }
    if (fieldType === 'scale' && !optionsJson) {
      optionsJson = { min: 1, max: 5, labels: ['Low', 'Fair', 'Good', 'Great', 'Peak'] };
    }

    return fieldRepository.create({
      user_id: userId,
      planner_id: plannerId,
      field_key: fieldKey,
      label,
      field_type: fieldType,
      unit: payload.unit ? String(payload.unit).trim().slice(0, 24) : null,
      default_value:
        payload.default_value !== undefined && payload.default_value !== null && payload.default_value !== ''
          ? String(payload.default_value).trim().slice(0, 255)
          : null,
      use_profile_default: payload.use_profile_default || null,
      use_last_value: payload.use_last_value !== undefined ? Boolean(payload.use_last_value) : true,
      step_size: payload.step_size !== undefined && payload.step_size !== null && payload.step_size !== '' ? Number(payload.step_size) : null,
      quick_deltas: quickDeltas,
      target_value:
        payload.target_value !== undefined && payload.target_value !== null && payload.target_value !== ''
          ? Number(payload.target_value)
          : null,
      target_direction: targetDirection,
      target_band_min:
        payload.target_band_min !== undefined && payload.target_band_min !== null && payload.target_band_min !== ''
          ? Number(payload.target_band_min)
          : null,
      target_band_max:
        payload.target_band_max !== undefined && payload.target_band_max !== null && payload.target_band_max !== ''
          ? Number(payload.target_band_max)
          : null,
      weekly_target_days:
        payload.weekly_target_days !== undefined && payload.weekly_target_days !== null && payload.weekly_target_days !== ''
          ? Math.min(7, Math.max(1, Number(payload.weekly_target_days)))
          : null,
      options_json: optionsJson,
      group_name: payload.group_name ? String(payload.group_name).trim().slice(0, 40) : null,
      show_on_today: payload.show_on_today !== undefined ? Boolean(payload.show_on_today) : true,
      chart_enabled: payload.chart_enabled !== undefined ? Boolean(payload.chart_enabled) : fieldType !== 'text',
      sort_order: existingFields.length
    });
  }

  async function reorderFields(userId, plannerId, orderedIds) {
    const planner = await plannerRepository.findById(userId, plannerId);
    if (!planner) throw new HttpError(404, 'Planner not found.');
    const existing = await fieldRepository.listByPlanner(userId, plannerId, { includeArchived: true });
    const validIds = new Set(existing.map((f) => f.id));
    const filtered = orderedIds.map(Number).filter((id) => validIds.has(id));

    await logRepository.withTransaction(async (conn) => {
      await fieldRepository.reorder(userId, plannerId, filtered, conn);
    });

    return fieldRepository.listByPlanner(userId, plannerId);
  }

  function listTemplates() {
    return PLANNER_TEMPLATES;
  }

  return {
    createFromTemplate,
    addField,
    reorderFields,
    listTemplates
  };
}
