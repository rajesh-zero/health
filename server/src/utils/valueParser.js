const TRUE_VALUES = new Set(['yes', 'y', 'true', '1', 'done', 'checked', 'on', 'hit', 'ok', 'completed', 'x']);
const FALSE_VALUES = new Set(['no', 'n', 'false', '0', 'missed', 'off', 'skip', 'skipped', 'none', 'unchecked']);

export function safeJsonParse(raw, fallback = null) {
  if (raw === null || raw === undefined || raw === '') return fallback;
  if (typeof raw !== 'string') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function roundDecimal(value, decimals = 4) {
  const factor = 10 ** decimals;
  return Math.round((Number(value) + Number.EPSILON) * factor) / factor;
}

export function parseBoolInput(raw) {
  if (raw === null || raw === undefined || raw === '') return null;
  if (typeof raw === 'boolean') return raw ? 1 : 0;
  if (typeof raw === 'number') {
    if (raw === 1) return 1;
    if (raw === 0) return 0;
    return null;
  }
  const normalized = String(raw).trim().toLowerCase();
  if (!normalized) return null;
  if (TRUE_VALUES.has(normalized)) return 1;
  if (FALSE_VALUES.has(normalized)) return 0;
  return undefined;
}

export function parseNumberInput(raw) {
  if (raw === null || raw === undefined || raw === '') return null;
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? roundDecimal(raw, 4) : undefined;
  }
  const text = String(raw).trim().replace(/,/g, '');
  if (!text) return null;
  const match = text.match(/^[-+]?\d*\.?\d+/);
  if (!match) return undefined;
  const parsed = Number(match[0]);
  return Number.isFinite(parsed) ? roundDecimal(parsed, 4) : undefined;
}

export function parseFieldInput(field, raw) {
  if (raw === null || raw === undefined || (typeof raw === 'string' && raw.trim() === '')) {
    return { value_bool: null, value_num: null, value_text: null, empty: true };
  }

  switch (field.field_type) {
    case 'boolean': {
      const parsed = parseBoolInput(raw);
      if (parsed === undefined) {
        return { error: `Expected Yes/No for "${field.label}".` };
      }
      return { value_bool: parsed, value_num: null, value_text: null, empty: parsed === null };
    }
    case 'number':
    case 'duration': {
      const parsed = parseNumberInput(raw);
      if (parsed === undefined) {
        return { error: `Expected a number for "${field.label}".` };
      }
      if (field.field_type === 'duration' && parsed !== null && parsed < 0) {
        return { error: `Duration for "${field.label}" cannot be negative.` };
      }
      return { value_bool: null, value_num: parsed, value_text: null, empty: parsed === null };
    }
    case 'scale': {
      const parsed = parseNumberInput(raw);
      const opts = safeJsonParse(field.options_json, { min: 1, max: 5 }) || { min: 1, max: 5 };
      const min = Number.isFinite(Number(opts.min)) ? Number(opts.min) : 1;
      const max = Number.isFinite(Number(opts.max)) ? Number(opts.max) : 5;
      if (parsed === undefined || parsed === null || parsed < min || parsed > max) {
        return { error: `Expected a rating between ${min} and ${max} for "${field.label}".` };
      }
      return { value_bool: null, value_num: Math.round(parsed), value_text: null, empty: false };
    }
    case 'select': {
      const text = String(raw).trim().slice(0, 500);
      const options = safeJsonParse(field.options_json, []);
      if (Array.isArray(options) && options.length > 0) {
        const matched = options.find((opt) => String(opt).toLowerCase() === text.toLowerCase());
        if (!matched) {
          return { error: `"${text}" is not an option for "${field.label}".` };
        }
        return { value_bool: null, value_num: null, value_text: String(matched), empty: false };
      }
      return { value_bool: null, value_num: null, value_text: text, empty: false };
    }
    case 'text':
    default: {
      const text = String(raw).trim().slice(0, 500);
      return { value_bool: null, value_num: null, value_text: text || null, empty: !text };
    }
  }
}

export function extractEntryValue(field, entry) {
  if (!entry) return null;
  if (field.field_type === 'boolean') {
    if (entry.value_bool === null || entry.value_bool === undefined) return null;
    return Boolean(entry.value_bool);
  }
  if (field.field_type === 'number' || field.field_type === 'duration' || field.field_type === 'scale') {
    if (entry.value_num === null || entry.value_num === undefined) return null;
    return Number(entry.value_num);
  }
  return entry.value_text ?? null;
}

export function inferDayStatusFromReason(reason) {
  const lower = String(reason || '').toLowerCase();
  if (!lower) return 'normal';
  if (/\b(sick|fever|ill|flu|cold|unwell|doctor|hospital|migraine)\b/.test(lower)) return 'sick';
  if (/\b(travel|trip|flight|vacation|holiday)\b/.test(lower)) return 'travel';
  if (/\b(rest day|recovery day|deload)\b/.test(lower)) return 'rest';
  return 'normal';
}

export function defaultQuickDeltasForField(field) {
  const stored = safeJsonParse(field.quick_deltas, null);
  if (Array.isArray(stored) && stored.length > 0) {
    return stored.map(Number).filter(Number.isFinite);
  }
  const unit = String(field.unit || '').toLowerCase();
  const key = String(field.field_key || '').toLowerCase();
  if (unit === 'kg' || unit === 'lb' || unit === 'lbs' || key.includes('weight')) {
    return [-0.5, -0.2, -0.1, 0.1, 0.2, 0.5];
  }
  if (unit === 'ml') return [-250, -100, 100, 250, 500];
  if (unit === 'l' || unit === 'liters') return [-0.5, -0.25, 0.25, 0.5, 1];
  if (unit === 'min' || field.field_type === 'duration') return [-15, -5, 5, 15, 30];
  if (unit === 'hrs' || unit === 'hr' || unit === 'h') return [-1, -0.5, 0.25, 0.5, 1];
  if (unit === 'steps') return [-1000, -500, 500, 1000, 2000];
  const step = Number(field.step_size) || 1;
  return [roundDecimal(-step * 2, 2), roundDecimal(-step, 2), roundDecimal(step, 2), roundDecimal(step * 2, 2)];
}

export function formatValueWithUnit(value, unit) {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'number') {
    const formatted = Number.isInteger(value) ? String(value) : String(roundDecimal(value, 2));
    return unit ? `${formatted} ${unit}` : formatted;
  }
  return String(value);
}
