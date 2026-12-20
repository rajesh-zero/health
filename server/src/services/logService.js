import { buildWeeklyCompletion, computeHabitStreaks } from '../utils/analyticsMath.js';
import { addDays, enumerateDates, isValidIsoDate, startOfWeekMonday, todayInTimezone } from '../utils/dateUtils.js';
import { HttpError } from '../utils/httpError.js';
import {
  defaultQuickDeltasForField,
  extractEntryValue,
  formatValueWithUnit,
  parseFieldInput,
  roundDecimal
} from '../utils/valueParser.js';

const VALID_DAY_STATUSES = new Set(['normal', 'sick', 'rest', 'travel']);

function resolveProfileDefault(field, user) {
  if (!field.use_profile_default || !user) return null;
  if (field.use_profile_default === 'weight' && user.default_weight !== null && user.default_weight !== undefined) {
    return Number(user.default_weight);
  }
  if (field.use_profile_default === 'target_weight' && user.target_weight !== null && user.target_weight !== undefined) {
    return Number(user.target_weight);
  }
  return null;
}

function resolveFieldTarget(field, user) {
  if (field.target_value !== null && field.target_value !== undefined) {
    return Number(field.target_value);
  }
  if (field.use_profile_default === 'weight' && user?.target_weight !== null && user?.target_weight !== undefined) {
    return Number(user.target_weight);
  }
  return null;
}

function resolveUnit(field, user) {
  if (field.use_profile_default === 'weight' && user?.weight_unit) {
    return user.weight_unit;
  }
  return field.unit;
}

export function createLogService({ userRepository, plannerRepository, fieldRepository, logRepository }) {
  async function requirePlanner(userId, plannerId) {
    const planner = await plannerRepository.findById(userId, plannerId);
    if (!planner) throw new HttpError(404, 'Planner not found.');
    return planner;
  }

  async function resolvePlannerForApi(userId, identifier) {
    if (!identifier) {
      const def = await plannerRepository.findDefault(userId);
      if (!def) throw new HttpError(404, 'No active planner found.');
      return def;
    }
    const asId = Number(identifier);
    if (Number.isInteger(asId) && asId > 0) {
      const byId = await plannerRepository.findById(userId, asId);
      if (byId) return byId;
    }
    const bySlug = await plannerRepository.findBySlug(userId, String(identifier).trim().toLowerCase());
    if (bySlug) return bySlug;

    const all = await plannerRepository.listByUser(userId);
    const byName = all.find((p) => p.name.toLowerCase() === String(identifier).trim().toLowerCase());
    if (byName) return byName;

    throw new HttpError(404, `Planner "${identifier}" not found.`);
  }

  function matchField(fields, keyOrLabel) {
    const needle = String(keyOrLabel || '').trim().toLowerCase();
    return (
      fields.find((f) => f.field_key.toLowerCase() === needle) ||
      fields.find((f) => f.label.toLowerCase() === needle) ||
      fields.find((f) => f.label.toLowerCase().includes(needle) && needle.length >= 3) ||
      null
    );
  }

  async function getTodayPayload(userId, plannerId, requestedDate) {
    const user = await userRepository.findById(userId);
    const planner = await requirePlanner(userId, plannerId);
    const todayIso = todayInTimezone(user?.timezone || 'UTC');
    const targetDate = requestedDate && isValidIsoDate(requestedDate) ? requestedDate : todayIso;

    const fields = await fieldRepository.listByPlanner(userId, plannerId);
    const historyFrom = addDays(targetDate, -90);
    const dayLogs = await logRepository.listDayLogs(userId, plannerId, { from: historyFrom, to: targetDate });
    const entries = await logRepository.listEntries(userId, plannerId, { from: historyFrom, to: targetDate });
    const latestBeforeRows = await logRepository.findLatestEntriesBefore(userId, plannerId, targetDate);

    const statusByDate = new Map(dayLogs.map((d) => [d.log_date, d.day_status]));
    const currentDayLog = dayLogs.find((d) => d.log_date === targetDate) || {
      log_date: targetDate,
      day_status: 'normal',
      reason: null,
      source: 'web'
    };

    const currentEntryByFieldId = new Map();
    const entriesByFieldId = new Map();
    for (const entry of entries) {
      if (!entriesByFieldId.has(entry.field_id)) entriesByFieldId.set(entry.field_id, new Map());
      const field = fields.find((f) => f.id === entry.field_id);
      if (!field) continue;
      const val = extractEntryValue(field, entry);
      entriesByFieldId.get(entry.field_id).set(entry.log_date, val);
      if (entry.log_date === targetDate) {
        currentEntryByFieldId.set(entry.field_id, val);
      }
    }

    const latestBeforeByFieldId = new Map(latestBeforeRows.map((row) => [row.field_id, row]));
    const streakDates = enumerateDates(historyFrom, targetDate);

    const enrichedFields = fields.map((field) => {
      const valueByDate = entriesByFieldId.get(field.id) || new Map();
      const prevRow = latestBeforeByFieldId.get(field.id) || null;
      const prevValue = prevRow ? extractEntryValue(field, prevRow) : null;
      const currentValue = currentEntryByFieldId.has(field.id) ? currentEntryByFieldId.get(field.id) : null;
      const profileDefault = resolveProfileDefault(field, user);
      const effectiveUnit = resolveUnit(field, user);
      const effectiveTarget = resolveFieldTarget(field, user);

      let suggestedValue = null;
      let suggestionSource = null;
      if (field.use_last_value && prevValue !== null && prevValue !== undefined) {
        suggestedValue = prevValue;
        suggestionSource = 'last';
      } else if (profileDefault !== null) {
        suggestedValue = profileDefault;
        suggestionSource = 'profile';
      } else if (field.default_value !== null && field.default_value !== '') {
        suggestedValue =
          field.field_type === 'number' || field.field_type === 'duration' || field.field_type === 'scale'
            ? Number(field.default_value)
            : field.default_value;
        suggestionSource = 'default';
      }

      const deltaFromPrevious =
        typeof currentValue === 'number' && typeof prevValue === 'number'
          ? roundDecimal(currentValue - prevValue, 2)
          : null;

      let streak = null;
      let weekly = null;
      if (field.field_type === 'boolean') {
        streak = computeHabitStreaks(streakDates, valueByDate, statusByDate, todayIso);
        weekly = buildWeeklyCompletion(valueByDate, statusByDate, targetDate, field.weekly_target_days);
      }

      return {
        ...field,
        unit: effectiveUnit,
        target_value: effectiveTarget,
        quick_deltas:
          field.field_type === 'number' || field.field_type === 'duration'
            ? defaultQuickDeltasForField({ ...field, unit: effectiveUnit })
            : null,
        currentValue,
        previousValue: prevValue,
        previousDate: prevRow?.log_date || null,
        suggestedValue,
        suggestionSource,
        deltaFromPrevious,
        currentStreak: streak ? streak.currentStreak : null,
        bestStreak: streak ? streak.bestStreak : null,
        weekly
      };
    });

    const weekStripDates = enumerateDates(addDays(targetDate, -6), targetDate);
    const activeBooleanFields = fields.filter((f) => f.field_type === 'boolean' && f.show_on_today);
    const dayStrip = weekStripDates.map((date) => {
      const status = statusByDate.get(date) || 'normal';
      const done = activeBooleanFields.filter((f) => entriesByFieldId.get(f.id)?.get(date) === true).length;
      const loggedAny = fields.some((f) => {
        const val = entriesByFieldId.get(f.id)?.get(date);
        return val !== null && val !== undefined;
      });
      return {
        date,
        dayStatus: status,
        habitsDone: done,
        habitsTotal: activeBooleanFields.length,
        hasEntries: loggedAny || dayLogs.some((d) => d.log_date === date)
      };
    });

    const weekStart = startOfWeekMonday(targetDate);
    return {
      today: todayIso,
      date: targetDate,
      weekStart,
      planner,
      dayLog: currentDayLog,
      fields: enrichedFields,
      dayStrip,
      defaultReasons: user?.default_reasons || []
    };
  }

  async function saveDayLog(userId, plannerId, logDate, { dayStatus, reason, values = {}, deltas = {}, source = 'web' }) {
    if (!isValidIsoDate(logDate)) {
      throw new HttpError(400, 'Date must be in YYYY-MM-DD format.');
    }
    if (dayStatus !== undefined && dayStatus !== null && !VALID_DAY_STATUSES.has(dayStatus)) {
      throw new HttpError(400, 'Status must be normal, sick, rest, or travel.');
    }

    const user = await userRepository.findById(userId);
    await requirePlanner(userId, plannerId);
    const fields = await fieldRepository.listByPlanner(userId, plannerId);
    const latestBeforeRows = await logRepository.findLatestEntriesBefore(userId, plannerId, logDate);
    const latestBeforeByFieldId = new Map(latestBeforeRows.map((row) => [row.field_id, row]));

    const resolvedMutations = [];
    const warnings = [];

    for (const [key, rawVal] of Object.entries(values || {})) {
      const field = matchField(fields, key);
      if (!field) {
        warnings.push(`Unknown field "${key}" skipped.`);
        continue;
      }
      const parsed = parseFieldInput(field, rawVal);
      if (parsed.error) {
        throw new HttpError(400, parsed.error);
      }
      resolvedMutations.push({ field, parsed });
    }

    for (const [key, rawDelta] of Object.entries(deltas || {})) {
      const field = matchField(fields, key);
      if (!field) {
        warnings.push(`Unknown field "${key}" skipped.`);
        continue;
      }
      if (field.field_type !== 'number' && field.field_type !== 'duration') {
        throw new HttpError(400, `Relative delta is only supported for numeric fields ("${field.label}").`);
      }
      const deltaNum = Number(rawDelta);
      if (!Number.isFinite(deltaNum)) {
        throw new HttpError(400, `Invalid delta for "${field.label}".`);
      }
      const existingDay = await logRepository.findDayLogByDate(userId, plannerId, logDate);
      const existingEntries = existingDay
        ? await logRepository.listEntries(userId, plannerId, { from: logDate, to: logDate })
        : [];
      const sameDayRow = existingEntries.find((e) => e.field_id === field.id);
      const prevRow = latestBeforeByFieldId.get(field.id);
      const baseValue =
        extractEntryValue(field, sameDayRow) ??
        extractEntryValue(field, prevRow) ??
        resolveProfileDefault(field, user) ??
        (field.default_value ? Number(field.default_value) : 0);

      const nextValue = roundDecimal(Number(baseValue) + deltaNum, 4);
      resolvedMutations.push({
        field,
        parsed: { value_bool: null, value_num: nextValue, value_text: null, empty: false }
      });
    }

    await logRepository.withTransaction(async (conn) => {
      const existingLog = await logRepository.findDayLogByDate(userId, plannerId, logDate, conn);
      const nextStatus = dayStatus !== undefined && dayStatus !== null ? dayStatus : existingLog?.day_status || 'normal';
      const nextReason = reason !== undefined ? (reason ? String(reason).trim().slice(0, 500) : null) : existingLog?.reason ?? null;

      const dayLog = await logRepository.upsertDayLog(
        { userId, plannerId, logDate, dayStatus: nextStatus, reason: nextReason, source },
        conn
      );

      for (const { field, parsed } of resolvedMutations) {
        if (parsed.empty) {
          await logRepository.deleteFieldEntry(userId, dayLog.id, field.id, conn);
        } else {
          await logRepository.upsertFieldEntry(
            {
              userId,
              plannerId,
              dayLogId: dayLog.id,
              fieldId: field.id,
              logDate,
              value_bool: parsed.value_bool,
              value_num: parsed.value_num,
              value_text: parsed.value_text,
              source
            },
            conn
          );
        }
      }
    });

    const refreshed = await getTodayPayload(userId, plannerId, logDate);
    const updatedSummaries = resolvedMutations.map(({ field }) => {
      const item = refreshed.fields.find((f) => f.id === field.id);
      const valueText = formatValueWithUnit(item?.currentValue, item?.unit);
      const deltaText =
        typeof item?.deltaFromPrevious === 'number'
          ? ` (${item.deltaFromPrevious > 0 ? '+' : ''}${item.deltaFromPrevious})`
          : '';
      const streakText = item?.currentStreak ? ` · ${item.currentStreak}d streak` : '';
      return `${field.label}: ${valueText}${deltaText}${streakText}`;
    });

    const message =
      updatedSummaries.length > 0
        ? `Saved ${logDate} — ${updatedSummaries.join(', ')}`
        : `Updated ${logDate} (${refreshed.dayLog.day_status})`;

    return {
      ...refreshed,
      message,
      warnings
    };
  }

  async function listLogsPivoted(userId, plannerId, { from = null, to = null, status = null, search = null, limit = 120, offset = 0 } = {}) {
    await requirePlanner(userId, plannerId);
    const fields = await fieldRepository.listByPlanner(userId, plannerId);
    const dayLogs = await logRepository.listDayLogs(userId, plannerId, { from, to, status, search: null });
    const entries = await logRepository.listEntries(userId, plannerId, { from, to });

    const fieldMap = new Map(fields.map((f) => [f.id, f]));
    const valuesByDate = new Map();
    for (const entry of entries) {
      const field = fieldMap.get(entry.field_id);
      if (!field) continue;
      if (!valuesByDate.has(entry.log_date)) valuesByDate.set(entry.log_date, {});
      valuesByDate.get(entry.log_date)[field.field_key] = extractEntryValue(field, entry);
    }

    let rows = dayLogs
      .map((d) => ({
        id: d.id,
        log_date: d.log_date,
        day_status: d.day_status,
        reason: d.reason,
        source: d.source,
        values: valuesByDate.get(d.log_date) || {}
      }))
      .reverse();

    if (search && search.trim()) {
      const needle = search.trim().toLowerCase();
      rows = rows.filter((row) => {
        if ((row.reason || '').toLowerCase().includes(needle)) return true;
        if (row.log_date.includes(needle)) return true;
        return Object.values(row.values).some((val) => String(val ?? '').toLowerCase().includes(needle));
      });
    }

    const total = rows.length;
    const paged = rows.slice(offset, offset + limit);
    return { fields, rows: paged, total };
  }

  return {
    getTodayPayload,
    saveDayLog,
    listLogsPivoted,
    resolvePlannerForApi
  };
}
