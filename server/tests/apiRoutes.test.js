import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { createApp } from '../src/app.js';
import { DEFAULT_REASONS } from '../src/config/templates.js';
import { createAuthService } from '../src/services/authService.js';
import { createBackupService } from '../src/services/backupService.js';
import { createCsvService } from '../src/services/csvService.js';
import { createInsightsService } from '../src/services/insightsService.js';
import { createLogService } from '../src/services/logService.js';
import { createPlannerService } from '../src/services/plannerService.js';

function createInMemoryRepos() {
  let seq = 1;
  const users = [];
  const apiTokens = [];
  const planners = [];
  const fields = [];
  const dayLogs = [];
  const entries = [];

  const sanitizeUser = (u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    timezone: u.timezone,
    default_weight: u.default_weight ?? null,
    target_weight: u.target_weight ?? null,
    weight_unit: u.weight_unit || 'kg',
    height_cm: u.height_cm ?? null,
    default_reasons: u.default_reasons || DEFAULT_REASONS
  });

  const userRepository = {
    async findByEmail(email) {
      return users.find((u) => u.email === email) || null;
    },
    async findById(id) {
      const u = users.find((x) => x.id === Number(id));
      return u ? sanitizeUser(u) : null;
    },
    async findAuthRecordById(id) {
      return users.find((x) => x.id === Number(id)) || null;
    },
    async create({ name, email, passwordHash, timezone = 'UTC' }) {
      const id = seq++;
      users.push({ id, name, email, password_hash: passwordHash, timezone, weight_unit: 'kg', default_reasons: DEFAULT_REASONS });
      return id;
    },
    async updateProfile(userId, patch) {
      const u = users.find((x) => x.id === Number(userId));
      Object.assign(u, patch);
      return sanitizeUser(u);
    },
    async updatePassword(userId, passwordHash) {
      const u = users.find((x) => x.id === Number(userId));
      u.password_hash = passwordHash;
    },
    async deleteById(userId) {
      const idx = users.findIndex((x) => x.id === Number(userId));
      if (idx === -1) return false;
      users.splice(idx, 1);
      return true;
    }
  };

  const apiKeyRepository = {
    async listByUser(userId) {
      return apiTokens.filter((t) => t.user_id === userId).map(({ token_hash, ...rest }) => rest);
    },
    async create({ userId, name, tokenPrefix, tokenHash }) {
      const rec = { id: seq++, user_id: userId, name, token_prefix: tokenPrefix, token_hash: tokenHash, last_used_at: null, expires_at: null, revoked_at: null, created_at: '2026-12-20' };
      apiTokens.push(rec);
      const { token_hash, ...pub } = rec;
      return pub;
    },
    async findActiveByHash(tokenHash) {
      const rec = apiTokens.find((t) => t.token_hash === tokenHash && !t.revoked_at);
      if (!rec) return null;
      const u = users.find((x) => x.id === rec.user_id);
      return { id: rec.id, user_id: rec.user_id, email: u.email, name: u.name };
    },
    async touchLastUsed(id) {
      const rec = apiTokens.find((t) => t.id === id);
      if (rec) rec.last_used_at = '2026-12-20';
    },
    async revoke(userId, id) {
      const rec = apiTokens.find((t) => t.id === id && t.user_id === userId && !t.revoked_at);
      if (!rec) return false;
      rec.revoked_at = '2026-12-20';
      return true;
    }
  };

  const plannerRepository = {
    async listByUser(userId) {
      return planners.filter((p) => p.user_id === userId && !p.archived_at);
    },
    async findById(userId, id) {
      return planners.find((p) => p.id === Number(id) && p.user_id === userId) || null;
    },
    async findBySlug(userId, slug) {
      return planners.find((p) => p.slug === slug && p.user_id === userId && !p.archived_at) || null;
    },
    async findDefault(userId) {
      return planners.find((p) => p.user_id === userId && p.is_default && !p.archived_at) || planners.find((p) => p.user_id === userId) || null;
    },
    async listSlugs(userId) {
      return new Set(planners.filter((p) => p.user_id === userId).map((p) => p.slug));
    },
    async create(data) {
      const id = seq++;
      planners.push({ id, user_id: data.userId, name: data.name, slug: data.slug, description: data.description, icon: data.icon, accent_color: data.accentColor, is_default: data.isDefault, sort_order: data.sortOrder, archived_at: null });
      return id;
    },
    async clearDefault(userId) {
      planners.filter((p) => p.user_id === userId).forEach((p) => { p.is_default = false; });
    },
    async update(userId, id, patch) {
      const p = planners.find((x) => x.id === Number(id) && x.user_id === userId);
      Object.assign(p, patch);
      return p;
    },
    async delete(userId, id) {
      const idx = planners.findIndex((x) => x.id === Number(id) && x.user_id === userId);
      if (idx === -1) return false;
      planners.splice(idx, 1);
      return true;
    }
  };

  const fieldRepository = {
    async listByPlanner(userId, plannerId) {
      return fields.filter((f) => f.user_id === userId && f.planner_id === Number(plannerId) && !f.archived_at).sort((a, b) => a.sort_order - b.sort_order);
    },
    async findById(userId, plannerId, id) {
      return fields.find((f) => f.id === Number(id) && f.planner_id === Number(plannerId) && f.user_id === userId) || null;
    },
    async listKeys(userId, plannerId) {
      return new Set(fields.filter((f) => f.user_id === userId && f.planner_id === Number(plannerId)).map((f) => f.field_key));
    },
    async create(data) {
      const rec = { id: seq++, ...data, use_last_value: data.use_last_value !== 0 && data.use_last_value !== false, show_on_today: true, chart_enabled: true, archived_at: null };
      fields.push(rec);
      return rec;
    },
    async update(userId, plannerId, id, patch) {
      const f = fields.find((x) => x.id === Number(id) && x.planner_id === Number(plannerId) && x.user_id === userId);
      Object.assign(f, patch);
      return f;
    },
    async reorder(userId, plannerId, ids) {
      ids.forEach((id, idx) => {
        const f = fields.find((x) => x.id === id && x.planner_id === Number(plannerId) && x.user_id === userId);
        if (f) f.sort_order = idx;
      });
    },
    async delete(userId, plannerId, id) {
      const idx = fields.findIndex((x) => x.id === Number(id) && x.planner_id === Number(plannerId) && x.user_id === userId);
      if (idx === -1) return false;
      fields.splice(idx, 1);
      return true;
    }
  };

  const logRepository = {
    async listDayLogs(userId, plannerId, { from, to } = {}) {
      return dayLogs
        .filter((d) => d.user_id === userId && d.planner_id === Number(plannerId) && (!from || d.log_date >= from) && (!to || d.log_date <= to))
        .sort((a, b) => a.log_date.localeCompare(b.log_date));
    },
    async findDayLogByDate(userId, plannerId, date) {
      return dayLogs.find((d) => d.user_id === userId && d.planner_id === Number(plannerId) && d.log_date === date) || null;
    },
    async listEntries(userId, plannerId, { from, to } = {}) {
      return entries.filter((e) => e.user_id === userId && e.planner_id === Number(plannerId) && (!from || e.log_date >= from) && (!to || e.log_date <= to));
    },
    async findLatestEntriesBefore(userId, plannerId, beforeDate) {
      const grouped = new Map();
      for (const e of entries) {
        if (e.user_id !== userId || e.planner_id !== Number(plannerId) || e.log_date >= beforeDate) continue;
        const prev = grouped.get(e.field_id);
        if (!prev || e.log_date > prev.log_date) grouped.set(e.field_id, e);
      }
      return Array.from(grouped.values());
    },
    async upsertDayLog({ userId, plannerId, logDate, dayStatus = 'normal', reason = null, source = 'web' }) {
      const existing = dayLogs.find((d) => d.user_id === userId && d.planner_id === Number(plannerId) && d.log_date === logDate);
      if (existing) {
        existing.day_status = dayStatus;
        existing.reason = reason;
        existing.source = source;
        return existing;
      }
      const rec = { id: seq++, user_id: userId, planner_id: Number(plannerId), log_date: logDate, day_status: dayStatus, reason, source };
      dayLogs.push(rec);
      return rec;
    },
    async upsertFieldEntry({ userId, plannerId, dayLogId, fieldId, logDate, value_bool, value_num, value_text, source = 'web' }) {
      const existing = entries.find((e) => e.day_log_id === dayLogId && e.field_id === fieldId);
      if (existing) {
        Object.assign(existing, { value_bool, value_num, value_text, source });
        return;
      }
      entries.push({ id: seq++, user_id: userId, planner_id: Number(plannerId), day_log_id: dayLogId, field_id: fieldId, log_date: logDate, value_bool, value_num, value_text, source });
    },
    async deleteFieldEntry(userId, dayLogId, fieldId) {
      const idx = entries.findIndex((e) => e.user_id === userId && e.day_log_id === dayLogId && e.field_id === fieldId);
      if (idx !== -1) entries.splice(idx, 1);
    },
    async deleteDayLogByDate(userId, plannerId, logDate) {
      const idx = dayLogs.findIndex((d) => d.user_id === userId && d.planner_id === Number(plannerId) && d.log_date === logDate);
      if (idx === -1) return false;
      dayLogs.splice(idx, 1);
      return true;
    },
    async withTransaction(fn) {
      return fn({});
    }
  };

  return { userRepository, apiKeyRepository, plannerRepository, fieldRepository, logRepository };
}

async function startTestServer(allowRegistration = true) {
  const repos = createInMemoryRepos();
  const plannerService = createPlannerService(repos);
  const jwtSecret = 'test-secret-with-more-than-thirty-two-chars-ok';
  const authService = createAuthService({ ...repos, plannerService, jwtSecret });
  const logService = createLogService(repos);
  const insightsService = createInsightsService(repos);
  const csvService = createCsvService(repos);
  const backupService = createBackupService(repos);

  const app = createApp({
    config: { cookieSecure: false, allowRegistration, jwtSecret, clientOrigin: '' },
    checkDatabase: async () => true,
    ...repos,
    authService,
    plannerService,
    logService,
    insightsService,
    csvService,
    backupService,
    clientDistDir: '/nonexistent-dir'
  });

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return { server, baseUrl: `http://127.0.0.1:${port}` };
}

test('health, auth config, cookie-only auth, API keys, shortcuts v1, and tenant isolation', async () => {
  const { server, baseUrl } = await startTestServer(true);
  try {
    const health = await fetch(`${baseUrl}/api/health`);
    assert.equal(health.status, 200);
    assert.deepEqual(await health.json(), { status: 'ok', database: 'connected' });
    const csp = health.headers.get('content-security-policy') || '';
    assert.ok(csp.includes("script-src 'self'"));
    assert.ok(!csp.includes('upgrade-insecure-requests'));

    const cfg = await (await fetch(`${baseUrl}/api/auth/config`)).json();
    assert.equal(cfg.allowRegistration, true);

    const regA = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Alex', email: 'a@example.com', password: 'password123', templateKey: 'health-cut' })
    });
    assert.equal(regA.status, 201);
    const cookieA = regA.headers.get('set-cookie');
    assert.ok(cookieA.includes('HttpOnly'));
    const bodyA = await regA.json();
    assert.equal(bodyA.token, undefined);

    const profileRes = await fetch(`${baseUrl}/api/auth/profile`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ default_weight: 68.5, target_weight: 64.0, weight_unit: 'kg' })
    });
    assert.equal(profileRes.status, 200);

    const plannersA = (await (await fetch(`${baseUrl}/api/planners`, { headers: { Cookie: cookieA } })).json()).planners;
    assert.equal(plannersA.length, 1);
    const plannerIdA = plannersA[0].id;

    const todayBefore = await (await fetch(`${baseUrl}/api/planners/${plannerIdA}/today?date=2026-10-18`, { headers: { Cookie: cookieA } })).json();
    const weightField = todayBefore.fields.find((f) => f.field_key === 'weight');
    assert.equal(weightField.suggestedValue, 68.5);
    assert.equal(weightField.suggestionSource, 'profile');

    const keyRes = await fetch(`${baseUrl}/api/api-keys`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ name: 'iPhone Test' })
    });
    assert.equal(keyRes.status, 201);
    const rawKey = (await keyRes.json()).token;
    assert.ok(rawKey.startsWith('hlth_'));

    const blockedKeyMgmt = await fetch(`${baseUrl}/api/api-keys`, {
      headers: { Authorization: `Bearer ${rawKey}` }
    });
    assert.equal(blockedKeyMgmt.status, 403);

    const blockedPwChange = await fetch(`${baseUrl}/api/auth/change-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-API-Key': rawKey },
      body: JSON.stringify({ currentPassword: 'password123', newPassword: 'newpassword123' })
    });
    assert.equal(blockedPwChange.status, 403);

    const shortcutLog = await fetch(`${baseUrl}/api/v1/log`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-API-Key': rawKey },
      body: JSON.stringify({ date: '2026-10-18', field: 'weight', delta: -0.25 })
    });
    assert.equal(shortcutLog.status, 200);
    const shortcutData = await shortcutLog.json();
    assert.equal(shortcutData.values.weight, 68.25);

    const batchLog = await fetch(`${baseUrl}/api/v1/log`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${rawKey}` },
      body: JSON.stringify({ date: '2026-10-19', status: 'sick', reason: 'Fever', values: { workout: 'no' } })
    });
    assert.equal(batchLog.status, 200);
    assert.equal((await batchLog.json()).day_status, 'sick');

    const regB = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Other', email: 'b@example.com', password: 'password123' })
    });
    const cookieB = regB.headers.get('set-cookie');
    const crossTenant = await fetch(`${baseUrl}/api/planners/${plannerIdA}/today`, { headers: { Cookie: cookieB } });
    assert.equal(crossTenant.status, 404);

    const textSummary = await fetch(`${baseUrl}/api/v1/planners/${plannersA[0].slug}/latest?format=text&date=2026-10-18`, {
      headers: { 'X-API-Key': rawKey }
    });
    assert.equal(textSummary.status, 200);
    assert.ok((await textSummary.text()).includes('68.25'));

    const backupBlocked = await fetch(`${baseUrl}/api/backup/export`, {
      headers: { 'X-API-Key': rawKey }
    });
    assert.equal(backupBlocked.status, 403);

    const backupExport = await fetch(`${baseUrl}/api/backup/export`, { headers: { Cookie: cookieA } });
    assert.equal(backupExport.status, 200);
    const backupJson = await backupExport.json();
    assert.equal(backupJson.format, 'healthy-backup-v1');
    assert.equal(backupJson.planners.length, 1);

    const backupRestore = await fetch(`${baseUrl}/api/backup/import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieB },
      body: JSON.stringify(backupJson)
    });
    assert.equal(backupRestore.status, 201);
    assert.equal((await backupRestore.json()).plannersImported, 1);

    const delBlockedKey = await fetch(`${baseUrl}/api/auth/account`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', 'X-API-Key': rawKey },
      body: JSON.stringify({ password: 'password123' })
    });
    assert.equal(delBlockedKey.status, 403);

    const delWrongPw = await fetch(`${baseUrl}/api/auth/account`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', Cookie: cookieB },
      body: JSON.stringify({ password: 'wrongpassword' })
    });
    assert.equal(delWrongPw.status, 400);

    const delOk = await fetch(`${baseUrl}/api/auth/account`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', Cookie: cookieB },
      body: JSON.stringify({ password: 'password123' })
    });
    assert.equal(delOk.status, 200);
  } finally {
    server.close();
  }
});

test('registration returns 403 when ALLOW_REGISTRATION is false', async () => {
  const { server, baseUrl } = await startTestServer(false);
  try {
    const cfg = await (await fetch(`${baseUrl}/api/auth/config`)).json();
    assert.equal(cfg.allowRegistration, false);
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Blocked', email: 'x@example.com', password: 'password123' })
    });
    assert.equal(res.status, 403);
  } finally {
    server.close();
  }
});
