export function createPlannerRepository(pool) {
  return {
    async listByUser(userId, { includeArchived = false } = {}) {
      const archiveClause = includeArchived ? '' : 'AND p.archived_at IS NULL';
      const [rows] = await pool.query(
        `SELECT p.id, p.user_id, p.name, p.slug, p.description, p.icon, p.accent_color,
                p.is_default, p.sort_order, p.archived_at, p.created_at, p.updated_at,
                (SELECT COUNT(*) FROM planner_fields f
                  WHERE f.planner_id = p.id AND f.user_id = p.user_id AND f.archived_at IS NULL) AS field_count,
                (SELECT MAX(d.log_date) FROM day_logs d
                  WHERE d.planner_id = p.id AND d.user_id = p.user_id) AS last_log_date,
                (SELECT COUNT(*) FROM day_logs d
                  WHERE d.planner_id = p.id AND d.user_id = p.user_id) AS total_logs
           FROM planners p
          WHERE p.user_id = ? ${archiveClause}
          ORDER BY p.is_default DESC, p.sort_order ASC, p.id ASC`,
        [userId]
      );
      return rows.map((row) => ({ ...row, is_default: Boolean(row.is_default) }));
    },

    async findById(userId, plannerId, conn = pool) {
      const [rows] = await conn.query(
        `SELECT id, user_id, name, slug, description, icon, accent_color,
                is_default, sort_order, archived_at, created_at, updated_at
           FROM planners
          WHERE id = ? AND user_id = ?
          LIMIT 1`,
        [plannerId, userId]
      );
      return rows[0] ? { ...rows[0], is_default: Boolean(rows[0].is_default) } : null;
    },

    async findBySlug(userId, slug, conn = pool) {
      const [rows] = await conn.query(
        `SELECT id, user_id, name, slug, description, icon, accent_color,
                is_default, sort_order, archived_at, created_at, updated_at
           FROM planners
          WHERE slug = ? AND user_id = ? AND archived_at IS NULL
          LIMIT 1`,
        [slug, userId]
      );
      return rows[0] ? { ...rows[0], is_default: Boolean(rows[0].is_default) } : null;
    },

    async findDefault(userId, conn = pool) {
      const [rows] = await conn.query(
        `SELECT id, user_id, name, slug, description, icon, accent_color,
                is_default, sort_order, archived_at, created_at, updated_at
           FROM planners
          WHERE user_id = ? AND archived_at IS NULL
          ORDER BY is_default DESC, sort_order ASC, id ASC
          LIMIT 1`,
        [userId]
      );
      return rows[0] ? { ...rows[0], is_default: Boolean(rows[0].is_default) } : null;
    },

    async listSlugs(userId, conn = pool) {
      const [rows] = await conn.query('SELECT slug FROM planners WHERE user_id = ?', [userId]);
      return new Set(rows.map((r) => r.slug));
    },

    async create({ userId, name, slug, description = null, icon = 'heart-pulse', accentColor = 'emerald', isDefault = false, sortOrder = 0 }, conn = pool) {
      const [result] = await conn.query(
        `INSERT INTO planners (user_id, name, slug, description, icon, accent_color, is_default, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [userId, name, slug, description, icon, accentColor, isDefault ? 1 : 0, sortOrder]
      );
      return result.insertId;
    },

    async clearDefault(userId, conn = pool) {
      await conn.query('UPDATE planners SET is_default = 0 WHERE user_id = ?', [userId]);
    },

    async update(userId, plannerId, fields, conn = pool) {
      const updates = [];
      const params = [];

      if (fields.name !== undefined) {
        updates.push('name = ?');
        params.push(fields.name);
      }
      if (fields.slug !== undefined) {
        updates.push('slug = ?');
        params.push(fields.slug);
      }
      if (fields.description !== undefined) {
        updates.push('description = ?');
        params.push(fields.description);
      }
      if (fields.icon !== undefined) {
        updates.push('icon = ?');
        params.push(fields.icon);
      }
      if (fields.accent_color !== undefined) {
        updates.push('accent_color = ?');
        params.push(fields.accent_color);
      }
      if (fields.is_default !== undefined) {
        updates.push('is_default = ?');
        params.push(fields.is_default ? 1 : 0);
      }
      if (fields.sort_order !== undefined) {
        updates.push('sort_order = ?');
        params.push(fields.sort_order);
      }
      if (fields.archived_at !== undefined) {
        updates.push('archived_at = ?');
        params.push(fields.archived_at);
      }

      if (updates.length === 0) return this.findById(userId, plannerId, conn);
      params.push(plannerId, userId);
      await conn.query(`UPDATE planners SET ${updates.join(', ')} WHERE id = ? AND user_id = ?`, params);
      return this.findById(userId, plannerId, conn);
    },

    async delete(userId, plannerId) {
      const [result] = await pool.query('DELETE FROM planners WHERE id = ? AND user_id = ?', [plannerId, userId]);
      return result.affectedRows > 0;
    }
  };
}
