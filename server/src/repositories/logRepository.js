export function createLogRepository(pool) {
  return {
    async listDayLogs(userId, plannerId, { from = null, to = null, status = null, search = null } = {}, conn = pool) {
      const clauses = ['user_id = ?', 'planner_id = ?'];
      const params = [userId, plannerId];

      if (from) {
        clauses.push('log_date >= ?');
        params.push(from);
      }
      if (to) {
        clauses.push('log_date <= ?');
        params.push(to);
      }
      if (status) {
        clauses.push('day_status = ?');
        params.push(status);
      }
      if (search) {
        clauses.push('reason LIKE ?');
        params.push(`%${search}%`);
      }

      const [rows] = await conn.query(
        `SELECT id, user_id, planner_id, log_date, day_status, reason, source, created_at, updated_at
           FROM day_logs
          WHERE ${clauses.join(' AND ')}
          ORDER BY log_date ASC`,
        params
      );
      return rows;
    },

    async findDayLogByDate(userId, plannerId, logDate, conn = pool) {
      const [rows] = await conn.query(
        `SELECT id, user_id, planner_id, log_date, day_status, reason, source, created_at, updated_at
           FROM day_logs
          WHERE user_id = ? AND planner_id = ? AND log_date = ?
          LIMIT 1`,
        [userId, plannerId, logDate]
      );
      return rows[0] || null;
    },

    async listEntries(userId, plannerId, { from = null, to = null } = {}, conn = pool) {
      const clauses = ['user_id = ?', 'planner_id = ?'];
      const params = [userId, plannerId];

      if (from) {
        clauses.push('log_date >= ?');
        params.push(from);
      }
      if (to) {
        clauses.push('log_date <= ?');
        params.push(to);
      }

      const [rows] = await conn.query(
        `SELECT id, user_id, planner_id, day_log_id, field_id, log_date,
                value_bool, value_num, value_text, source, updated_at
           FROM field_entries
          WHERE ${clauses.join(' AND ')}
          ORDER BY log_date ASC`,
        params
      );
      return rows;
    },

    async findLatestEntriesBefore(userId, plannerId, beforeDate, conn = pool) {
      const [rows] = await conn.query(
        `SELECT e.field_id, e.log_date, e.value_bool, e.value_num, e.value_text
           FROM field_entries e
           INNER JOIN (
             SELECT field_id, MAX(log_date) AS max_date
               FROM field_entries
              WHERE user_id = ? AND planner_id = ? AND log_date < ?
                AND (value_bool IS NOT NULL OR value_num IS NOT NULL OR value_text IS NOT NULL)
              GROUP BY field_id
           ) latest ON latest.field_id = e.field_id AND latest.max_date = e.log_date
          WHERE e.user_id = ? AND e.planner_id = ?`,
        [userId, plannerId, beforeDate, userId, plannerId]
      );
      return rows;
    },

    async upsertDayLog({ userId, plannerId, logDate, dayStatus = 'normal', reason = null, source = 'web' }, conn = pool) {
      const existing = await this.findDayLogByDate(userId, plannerId, logDate, conn);
      if (existing) {
        const nextStatus = dayStatus !== undefined ? dayStatus : existing.day_status;
        const nextReason = reason !== undefined ? reason : existing.reason;
        await conn.query(
          `UPDATE day_logs
              SET day_status = ?, reason = ?, source = ?
            WHERE id = ? AND user_id = ?`,
          [nextStatus, nextReason, source, existing.id, userId]
        );
        return this.findDayLogByDate(userId, plannerId, logDate, conn);
      }

      const [result] = await conn.query(
        `INSERT INTO day_logs (user_id, planner_id, log_date, day_status, reason, source)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [userId, plannerId, logDate, dayStatus ?? 'normal', reason ?? null, source]
      );
      return {
        id: result.insertId,
        user_id: userId,
        planner_id: plannerId,
        log_date: logDate,
        day_status: dayStatus ?? 'normal',
        reason: reason ?? null,
        source
      };
    },

    async upsertFieldEntry({ userId, plannerId, dayLogId, fieldId, logDate, value_bool, value_num, value_text, source = 'web' }, conn = pool) {
      await conn.query(
        `INSERT INTO field_entries (
          user_id, planner_id, day_log_id, field_id, log_date, value_bool, value_num, value_text, source
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          value_bool = VALUES(value_bool),
          value_num = VALUES(value_num),
          value_text = VALUES(value_text),
          source = VALUES(source)`,
        [userId, plannerId, dayLogId, fieldId, logDate, value_bool, value_num, value_text, source]
      );
    },

    async deleteFieldEntry(userId, dayLogId, fieldId, conn = pool) {
      await conn.query(
        'DELETE FROM field_entries WHERE user_id = ? AND day_log_id = ? AND field_id = ?',
        [userId, dayLogId, fieldId]
      );
    },

    async deleteDayLogByDate(userId, plannerId, logDate) {
      const [result] = await pool.query(
        'DELETE FROM day_logs WHERE user_id = ? AND planner_id = ? AND log_date = ?',
        [userId, plannerId, logDate]
      );
      return result.affectedRows > 0;
    },

    async withTransaction(work) {
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const result = await work(conn);
        await conn.commit();
        return result;
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
    }
  };
}
