const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const [, y, m, d] = value.match(ISO_DATE_RE);
  const year = Number(y);
  const month = Number(m);
  const day = Number(d);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return dt.getUTCFullYear() === year && dt.getUTCMonth() === month - 1 && dt.getUTCDate() === day;
}

export function isValidTimezone(tz) {
  if (typeof tz !== 'string' || !tz.trim()) return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz.trim() });
    return true;
  } catch {
    return false;
  }
}

export function todayInTimezone(timezone = 'UTC', now = new Date()) {
  const safeTz = isValidTimezone(timezone) ? timezone : 'UTC';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year')?.value;
  const month = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;
  return `${year}-${month}-${day}`;
}

export function toIsoDate(year, month, day) {
  const candidate = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return isValidIsoDate(candidate) ? candidate : null;
}

export function parseFlexibleDate(raw, preference = 'dmy') {
  const text = String(raw || '').trim();
  if (!text) return null;

  if (ISO_DATE_RE.test(text)) {
    return isValidIsoDate(text) ? text : null;
  }

  const slashMatch = text.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})$/);
  if (slashMatch) {
    const first = Number(slashMatch[1]);
    const second = Number(slashMatch[2]);
    let year = Number(slashMatch[3]);
    if (year < 100) year += 2000;

    let day = first;
    let month = second;
    if (preference === 'mdy') {
      month = first;
      day = second;
    }

    if (month > 12 && day <= 12) {
      const swap = month;
      month = day;
      day = swap;
    }

    return toIsoDate(year, month, day);
  }

  const isoPrefix = text.match(/^(\d{4}-\d{2}-\d{2})T/);
  if (isoPrefix && isValidIsoDate(isoPrefix[1])) {
    return isoPrefix[1];
  }

  const parsed = Date.parse(text);
  if (!Number.isNaN(parsed)) {
    const dt = new Date(parsed);
    return toIsoDate(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
  }

  return null;
}

export function addDays(isoDate, deltaDays) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return toIsoDate(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function daysBetween(startIso, endIso) {
  const [sy, sm, sd] = startIso.split('-').map(Number);
  const [ey, em, ed] = endIso.split('-').map(Number);
  const ms = Date.UTC(ey, em - 1, ed) - Date.UTC(sy, sm - 1, sd);
  return Math.round(ms / 86400000);
}

export function startOfWeekMonday(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const weekday = dt.getUTCDay();
  const offset = weekday === 0 ? -6 : 1 - weekday;
  return addDays(isoDate, offset);
}

export function enumerateDates(startIso, endIso) {
  if (!isValidIsoDate(startIso) || !isValidIsoDate(endIso) || startIso > endIso) {
    return [];
  }
  const result = [];
  let current = startIso;
  let guard = 0;
  while (current <= endIso && guard < 2000) {
    result.push(current);
    current = addDays(current, 1);
    guard += 1;
  }
  return result;
}
