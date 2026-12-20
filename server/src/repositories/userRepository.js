import { safeJsonParse } from '../utils/valueParser.js';
import { DEFAULT_REASONS } from '../config/templates.js';

function sanitizeUser(row) {
  if (!row) return null;
  const reasons = safeJsonParse(row.default_reasons, null);
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    timezone: row.timezone || 'UTC',
    default_weight: row.default_weight ?? null,
    target_weight: row.target_weight ?? null,
    weight_unit: row.weight_unit || 'kg',
    height_cm: row.height_cm ?? null,
    default_reasons: Array.isArray(reasons) && reasons.length > 0 ? reasons : DEFAULT_REASONS,
    created_at: row.created_at
  };
}

export function createUserRepository(pool) {
  return {
    async findByEmail(email) {
      const [rows] = await pool.query(
        `SELECT id, name, email, password_hash, timezone, default_weight, target_weight,
                weight_unit, height_cm, default_reasons, created_at
           FROM users
          WHERE email = ?
          LIMIT 1`,
        [email]
      );
      return rows[0] || null;
    },

    async findById(id) {
      const [rows] = await pool.query(
        `SELECT id, name, email, timezone, default_weight, target_weight,
                weight_unit, height_cm, default_reasons, created_at
           FROM users
          WHERE id = ?
          LIMIT 1`,
        [id]
      );
      return sanitizeUser(rows[0]);
    },

    async findAuthRecordById(id) {
      const [rows] = await pool.query(
        `SELECT id, name, email, password_hash
           FROM users
          WHERE id = ?
          LIMIT 1`,
        [id]
      );
      return rows[0] || null;
    },

    async create({ name, email, passwordHash, timezone = 'UTC' }, conn = pool) {
      const [result] = await conn.query(
        `INSERT INTO users (name, email, password_hash, timezone, default_reasons)
         VALUES (?, ?, ?, ?, ?)`,
        [name, email, passwordHash, timezone, JSON.stringify(DEFAULT_REASONS)]
      );
      return result.insertId;
    },

    async updateProfile(userId, fields) {
      const updates = [];
      const params = [];

      if (fields.name !== undefined) {
        updates.push('name = ?');
        params.push(fields.name);
      }
      if (fields.timezone !== undefined) {
        updates.push('timezone = ?');
        params.push(fields.timezone);
      }
      if (fields.default_weight !== undefined) {
        updates.push('default_weight = ?');
        params.push(fields.default_weight);
      }
      if (fields.target_weight !== undefined) {
        updates.push('target_weight = ?');
        params.push(fields.target_weight);
      }
      if (fields.weight_unit !== undefined) {
        updates.push('weight_unit = ?');
        params.push(fields.weight_unit);
      }
      if (fields.height_cm !== undefined) {
        updates.push('height_cm = ?');
        params.push(fields.height_cm);
      }
      if (fields.default_reasons !== undefined) {
        updates.push('default_reasons = ?');
        params.push(JSON.stringify(fields.default_reasons));
      }

      if (updates.length === 0) {
        return this.findById(userId);
      }

      params.push(userId);
      await pool.query(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`, params);
      return this.findById(userId);
    },

    async updatePassword(userId, passwordHash) {
      await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [passwordHash, userId]);
    },

    async deleteById(userId) {
      const [result] = await pool.query('DELETE FROM users WHERE id = ?', [userId]);
      return result.affectedRows > 0;
    }
  };
}
