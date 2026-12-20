import { safeJsonParse } from '../utils/valueParser.js';

function normalizeField(row) {
  if (!row) return null;
  return {
    id: row.id,
    user_id: row.user_id,
    planner_id: row.planner_id,
    field_key: row.field_key,
    label: row.label,
    field_type: row.field_type,
    unit: row.unit ?? null,
    default_value: row.default_value ?? null,
    use_profile_default: row.use_profile_default ?? null,
    use_last_value: Boolean(row.use_last_value),
    step_size: row.step_size !== null && row.step_size !== undefined ? Number(row.step_size) : null,
    quick_deltas: safeJsonParse(row.quick_deltas, null),
    target_value: row.target_value !== null && row.target_value !== undefined ? Number(row.target_value) : null,
    target_direction: row.target_direction || 'none',
    target_band_min: row.target_band_min !== null && row.target_band_min !== undefined ? Number(row.target_band_min) : null,
    target_band_max: row.target_band_max !== null && row.target_band_max !== undefined ? Number(row.target_band_max) : null,
    weekly_target_days: row.weekly_target_days !== null && row.weekly_target_days !== undefined ? Number(row.weekly_target_days) : null,
    options_json: safeJsonParse(row.options_json, null),
    group_name: row.group_name ?? null,
    show_on_today: Boolean(row.show_on_today),
    chart_enabled: Boolean(row.chart_enabled),
    sort_order: row.sort_order,
    archived_at: row.archived_at ?? null,
    created_at: row.created_at,
    updated_at: row.updated_at
  };
}

export function createFieldRepository(pool) {
  return {
    async listByPlanner(userId, plannerId, { includeArchived = false } = {}, conn = pool) {
      const archiveClause = includeArchived ? '' : 'AND archived_at IS NULL';
      const [rows] = await conn.query(
        `SELECT *
           FROM planner_fields
          WHERE user_id = ? AND planner_id = ? ${archiveClause}
          ORDER BY sort_order ASC, id ASC`,
        [userId, plannerId]
      );
      return rows.map(normalizeField);
    },

    async findById(userId, plannerId, fieldId, conn = pool) {
      const [rows] = await conn.query(
        `SELECT *
           FROM planner_fields
          WHERE id = ? AND planner_id = ? AND user_id = ?
          LIMIT 1`,
        [fieldId, plannerId, userId]
      );
      return normalizeField(rows[0]);
    },

    async listKeys(userId, plannerId, conn = pool) {
      const [rows] = await conn.query(
        'SELECT field_key FROM planner_fields WHERE user_id = ? AND planner_id = ?',
        [userId, plannerId]
      );
      return new Set(rows.map((r) => r.field_key));
    },

    async create(data, conn = pool) {
      const quickDeltas = Array.isArray(data.quick_deltas) ? JSON.stringify(data.quick_deltas) : data.quick_deltas ?? null;
      const optionsJson =
        data.options_json !== null && data.options_json !== undefined && typeof data.options_json !== 'string'
          ? JSON.stringify(data.options_json)
          : data.options_json ?? null;

      const [result] = await conn.query(
        `INSERT INTO planner_fields (
          user_id, planner_id, field_key, label, field_type, unit, default_value,
          use_profile_default, use_last_value, step_size, quick_deltas,
          target_value, target_direction, target_band_min, target_band_max,
          weekly_target_days, options_json, group_name,
          show_on_today, chart_enabled, sort_order
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          data.user_id,
          data.planner_id,
          data.field_key,
          data.label,
          data.field_type,
          data.unit ?? null,
          data.default_value ?? null,
          data.use_profile_default ?? null,
          data.use_last_value === false || data.use_last_value === 0 ? 0 : 1,
          data.step_size ?? null,
          quickDeltas,
          data.target_value ?? null,
          data.target_direction || 'none',
          data.target_band_min ?? null,
          data.target_band_max ?? null,
          data.weekly_target_days ?? null,
          optionsJson,
          data.group_name ?? null,
          data.show_on_today === false || data.show_on_today === 0 ? 0 : 1,
          data.chart_enabled === false || data.chart_enabled === 0 ? 0 : 1,
          data.sort_order ?? 0
        ]
      );
      return this.findById(data.user_id, data.planner_id, result.insertId, conn);
    },

    async update(userId, plannerId, fieldId, fields, conn = pool) {
      const updates = [];
      const params = [];
      const allowedScalars = [
        'label',
        'field_key',
        'unit',
        'default_value',
        'use_profile_default',
        'step_size',
        'target_value',
        'target_direction',
        'target_band_min',
        'target_band_max',
        'weekly_target_days',
        'group_name',
        'sort_order',
        'archived_at'
      ];

      for (const col of allowedScalars) {
        if (fields[col] !== undefined) {
          updates.push(`${col} = ?`);
          params.push(fields[col]);
        }
      }
      if (fields.use_last_value !== undefined) {
        updates.push('use_last_value = ?');
        params.push(fields.use_last_value ? 1 : 0);
      }
      if (fields.show_on_today !== undefined) {
        updates.push('show_on_today = ?');
        params.push(fields.show_on_today ? 1 : 0);
      }
      if (fields.chart_enabled !== undefined) {
        updates.push('chart_enabled = ?');
        params.push(fields.chart_enabled ? 1 : 0);
      }
      if (fields.quick_deltas !== undefined) {
        updates.push('quick_deltas = ?');
        params.push(Array.isArray(fields.quick_deltas) ? JSON.stringify(fields.quick_deltas) : fields.quick_deltas);
      }
      if (fields.options_json !== undefined) {
        updates.push('options_json = ?');
        params.push(
          fields.options_json !== null && typeof fields.options_json !== 'string'
            ? JSON.stringify(fields.options_json)
            : fields.options_json
        );
      }

      if (updates.length === 0) return this.findById(userId, plannerId, fieldId, conn);
      params.push(fieldId, plannerId, userId);
      await conn.query(
        `UPDATE planner_fields SET ${updates.join(', ')} WHERE id = ? AND planner_id = ? AND user_id = ?`,
        params
      );
      return this.findById(userId, plannerId, fieldId, conn);
    },

    async reorder(userId, plannerId, orderedIds, conn = pool) {
      for (let i = 0; i < orderedIds.length; i += 1) {
        await conn.query(
          'UPDATE planner_fields SET sort_order = ? WHERE id = ? AND planner_id = ? AND user_id = ?',
          [i, orderedIds[i], plannerId, userId]
        );
      }
    },

    async delete(userId, plannerId, fieldId) {
      const [result] = await pool.query(
        'DELETE FROM planner_fields WHERE id = ? AND planner_id = ? AND user_id = ?',
        [fieldId, plannerId, userId]
      );
      return result.affectedRows > 0;
    }
  };
}
