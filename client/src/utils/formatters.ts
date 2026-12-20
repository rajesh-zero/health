import type { DayStatus } from '../types/healthy';

export function roundTo(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function formatNumber(value: number | null | undefined, maxDecimals = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return Number(value).toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals
  });
}

export function formatSigned(value: number | null | undefined, maxDecimals = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '';
  const rounded = roundTo(value, maxDecimals);
  if (rounded === 0) return '0';
  return `${rounded > 0 ? '+' : ''}${formatNumber(rounded, maxDecimals)}`;
}

export function formatShortDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC'
  }).format(dt);
}

export function formatFullDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC'
  }).format(dt);
}

export function formatWeekdayTiny(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat(undefined, { weekday: 'short', timeZone: 'UTC' }).format(dt).slice(0, 1);
}

export function formatDayNumber(isoDate: string): string {
  return String(Number(isoDate.split('-')[2]));
}

export function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

export function formatRelativeDateLabel(isoDate: string, todayIso: string): string {
  if (isoDate === todayIso) return 'Today';
  if (isoDate === shiftIsoDate(todayIso, -1)) return 'Yesterday';
  return formatFullDate(isoDate);
}

export function statusLabel(status: DayStatus): string {
  switch (status) {
    case 'sick':
      return 'Sick';
    case 'rest':
      return 'Rest';
    case 'travel':
      return 'Travel';
    default:
      return 'Normal';
  }
}

export function formatDurationCompact(minutes: number): string {
  if (minutes < 60) return `${formatNumber(minutes, 0)}m`;
  const hrs = Math.floor(minutes / 60);
  const rem = Math.round(minutes % 60);
  return rem === 0 ? `${hrs}h` : `${hrs}h ${rem}m`;
}
