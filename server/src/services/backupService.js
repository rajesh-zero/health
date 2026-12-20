import { isValidIsoDate } from '../utils/dateUtils.js';
import { HttpError } from '../utils/httpError.js';
import { ensureUniqueKey, toFieldKey, toSlug } from '../utils/slugUtils.js';
import { extractEntryValue, parseFieldInput } from '../utils/valueParser.js';

const VALID_FIELD_TYPES = new Set(['boolean', 'number', 'select', 'scale', 'duration', 'text']);
const VALID_STATUSES = new Set(['normal', 'sick', 'rest', 'travel']);

export function createBackupService({ userRepository, plannerRepository, fieldRepository, logRepository }) {
  async function exportAll(userId) {
    const user = await userRepository.findById(userId);
    const planners = await plannerRepository.listByUser(userId, { includeArchived: true });
    const exportedPlanners = [];

    for (const planner of planners) {
      const fields = await fieldRepository.listByPlanner(userId, planner.id, { includeArchived: true });
      const dayLogs = await logRepository.listDayLogs(userId, planner.id);
      const entries = await logRepository.listEntries(userId, planner.id);
      const fieldById = new Map(fields.map((f) => [f.id, f]));
      const valuesByDate = new Map();

      for (const entry of entries) {
        const field = fieldById.get(entry.field_id);
        if (!field) continue;
        if (!valuesByDate.has(entry.log_date)) valuesByDate.set(entry.log_date, {});
        valuesByDate.get(entry.log_date)[field.field_key] = extractEntryValue(field, entry);
      }

      exportedPlanners.push({
        name: planner.name,
        slug: planner.slug,
        description: planner.description,
        icon: planner.icon,
        accent_color: planner.accent_color,
        is_default: planner.is_default,
        sort_order: planner.sort_order,
        archived_at: planner.archived_at,
        fields: fields.map((f) => ({
          field_key: f.field_key,
          label: f.label,
          field_type: f.field_type,
          unit: f.unit,
          default_value: f.default_value,
          use_profile_default: f.use_profile_default,
          use_last_value: f.use_last_value,
          step_size: f.step_size,
          quick_deltas: f.quick_deltas,
          target_value: f.target_value,
          target_direction: f.target_direction,
          target_band_min: f.target_band_min,
          target_band_max: f.target_band_max,
          weekly_target_days: f.weekly_target_days,
          options_json: f.options_json,
          group_name: f.group_name,
          show_on_today: f.show_on_today,
          chart_enabled: f.chart_enabled,
          sort_order: f.sort_order,
          archived_at: f.archived_at
        })),
        logs: dayLogs.map((d) => ({
          log_date: d.log_date,
          day_status: d.day_status,
          reason: d.reason,
          source: d.source,
          values: valuesByDate.get(d.log_date) || {}
        }))
      });
    }

    return {
      format: 'healthy-backup-v1',
      exported_at: new Date().toISOString(),
      profile: user
        ? {
            timezone: user.timezone,
            default_weight: user.default_weight,
            target_weight: user.target_weight,
            weight_unit: user.weight_unit,
            height_cm: user.height_cm,
            default_reasons: user.default_reasons
          }
        : null,
      planners: exportedPlanners
    };
  }

  async function importAll(userId, backup) {
    if (!backup || typeof backup !== 'object' || !Array.isArray(backup.planners)) {
      throw new HttpError(400, 'Invalid backup file. Expected a Healthy JSON backup.');
    }

    return logRepository.withTransaction(async (conn) => {
      const existingSlugs = await plannerRepository.listSlugs(userId, conn);
      let plannersImported = 0;
      let logsImported = 0;

      for (const rawPlanner of backup.planners.slice(0, 50)) {
        if (!rawPlanner || typeof rawPlanner !== 'object') continue;
        const name = String(rawPlanner.name || 'Imported Planner').trim().slice(0, 120);
        const slug = ensureUniqueKey(toSlug(rawPlanner.slug || name, 'imported'), existingSlugs, '-');
        existingSlugs.add(slug);

        const plannerId = await plannerRepository.create(
          {
            userId,
            name,
            slug,
            description: rawPlanner.description ? String(rawPlanner.description).slice(0, 255) : null,
            icon: rawPlanner.icon ? String(rawPlanner.icon).slice(0, 40) : 'heart-pulse',
            accentColor: rawPlanner.accent_color ? String(rawPlanner.accent_color).slice(0, 20) : 'emerald',
            isDefault: false,
            sortOrder: Number(rawPlanner.sort_order) || 0
          },
          conn
        );

        const fieldKeys = new Set();
        const fieldByKey = new Map();
        const rawFields = Array.isArray(rawPlanner.fields) ? rawPlanner.fields : [];
        for (let i = 0; i < rawFields.length; i += 1) {
          const rf = rawFields[i];
          if (!rf || !VALID_FIELD_TYPES.has(rf.field_type)) continue;
          const fieldKey = ensureUniqueKey(toFieldKey(rf.field_key || rf.label || 'item'), fieldKeys, '_');
          fieldKeys.add(fieldKey);
          const created = await fieldRepository.create(
            {
              user_id: userId,
              planner_id: plannerId,
              field_key: fieldKey,
              label: String(rf.label || fieldKey).slice(0, 120),
              field_type: rf.field_type,
              unit: rf.unit ? String(rf.unit).slice(0, 24) : null,
              default_value: rf.default_value !== null && rf.default_value !== undefined ? String(rf.default_value).slice(0, 255) : null,
              use_profile_default: rf.use_profile_default ? String(rf.use_profile_default).slice(0, 40) : null,
              use_last_value: rf.use_last_value !== false,
              step_size: rf.step_size !== null && rf.step_size !== undefined ? Number(rf.step_size) : null,
              quick_deltas: Array.isArray(rf.quick_deltas) ? rf.quick_deltas.map(Number).filter(Number.isFinite) : null,
              target_value: rf.target_value !== null && rf.target_value !== undefined ? Number(rf.target_value) : null,
              target_direction: ['lower', 'higher', 'exact', 'none'].includes(rf.target_direction) ? rf.target_direction : 'none',
              target_band_min: rf.target_band_min !== null && rf.target_band_min !== undefined ? Number(rf.target_band_min) : null,
              target_band_max: rf.target_band_max !== null && rf.target_band_max !== undefined ? Number(rf.target_band_max) : null,
              weekly_target_days: rf.weekly_target_days ? Math.min(7, Math.max(1, Number(rf.weekly_target_days))) : null,
              options_json: rf.options_json ?? null,
              group_name: rf.group_name ? String(rf.group_name).slice(0, 40) : null,
              show_on_today: rf.show_on_today !== false,
              chart_enabled: rf.chart_enabled !== false,
              sort_order: Number(rf.sort_order) || i
            },
            conn
          );
          fieldByKey.set(String(rf.field_key || fieldKey), created);
        }

        const rawLogs = Array.isArray(rawPlanner.logs) ? rawPlanner.logs : [];
        for (const rl of rawLogs) {
          if (!rl || !isValidIsoDate(rl.log_date)) continue;
          const dayStatus = VALID_STATUSES.has(rl.day_status) ? rl.day_status : 'normal';
          const reason = rl.reason ? String(rl.reason).slice(0, 500) : null;
          const dayLog = await logRepository.upsertDayLog(
            { userId, plannerId, logDate: rl.log_date, dayStatus, reason, source: 'import' },
            conn
          );

          for (const [key, val] of Object.entries(rl.values || {})) {
            const field = fieldByKey.get(key);
            if (!field) continue;
            const parsed = parseFieldInput(field, val);
            if (parsed.error || parsed.empty) continue;
            await logRepository.upsertFieldEntry(
              {
                userId,
                plannerId,
                dayLogId: dayLog.id,
                fieldId: field.id,
                logDate: rl.log_date,
                value_bool: parsed.value_bool,
                value_num: parsed.value_num,
                value_text: parsed.value_text,
                source: 'import'
              },
              conn
            );
          }
          logsImported += 1;
        }
        plannersImported += 1;
      }

      return { plannersImported, logsImported };
    });
  }

  return { exportAll, importAll };
}
