export function createApiKeyRepository(pool) {
  return {
    async listByUser(userId) {
      const [rows] = await pool.query(
        `SELECT id, name, token_prefix, last_used_at, expires_at, revoked_at, created_at
           FROM api_tokens
          WHERE user_id = ?
          ORDER BY created_at DESC`,
        [userId]
      );
      return rows;
    },

    async create({ userId, name, tokenPrefix, tokenHash, expiresAt = null }) {
      const [result] = await pool.query(
        `INSERT INTO api_tokens (user_id, name, token_prefix, token_hash, expires_at)
         VALUES (?, ?, ?, ?, ?)`,
        [userId, name, tokenPrefix, tokenHash, expiresAt]
      );
      const [rows] = await pool.query(
        `SELECT id, name, token_prefix, last_used_at, expires_at, revoked_at, created_at
           FROM api_tokens
          WHERE id = ? AND user_id = ?`,
        [result.insertId, userId]
      );
      return rows[0];
    },

    async findActiveByHash(tokenHash) {
      const [rows] = await pool.query(
        `SELECT t.id, t.user_id, u.email, u.name
           FROM api_tokens t
           INNER JOIN users u ON u.id = t.user_id
          WHERE t.token_hash = ?
            AND t.revoked_at IS NULL
            AND (t.expires_at IS NULL OR t.expires_at > UTC_TIMESTAMP())
          LIMIT 1`,
        [tokenHash]
      );
      return rows[0] || null;
    },

    async touchLastUsed(id) {
      await pool.query('UPDATE api_tokens SET last_used_at = UTC_TIMESTAMP() WHERE id = ?', [id]);
    },

    async revoke(userId, id) {
      const [result] = await pool.query(
        `UPDATE api_tokens
            SET revoked_at = UTC_TIMESTAMP()
          WHERE id = ? AND user_id = ? AND revoked_at IS NULL`,
        [id, userId]
      );
      return result.affectedRows > 0;
    }
  };
}
