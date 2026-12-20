import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  X
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { usePlanners } from '../context/PlannerContext';
import type { DayStatus, EntryValue, HistoryPayload, HistoryRow, PlannerField } from '../types/healthy';
import {
  formatFullDate,
  formatNumber,
  formatSigned,
  statusLabel
} from '../utils/formatters';

interface CalendarPageProps {
  onEditDate: (date: string) => void;
  onToast: (kind: 'success' | 'error', text: string) => void;
}

const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const PAUSED_STATUSES = new Set<DayStatus>(['sick', 'rest', 'travel']);

function toIsoDate(year: number, monthIndex: number, day: number): string {
  const dt = new Date(Date.UTC(year, monthIndex, day));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

function getTodayInTimezone(timezone?: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone || 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(new Date());
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // fallback to UTC below
  }
  const now = new Date();
  return toIsoDate(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
}

function formatMonthTitle(year: number, monthIndex: number): string {
  const dt = new Date(Date.UTC(year, monthIndex, 1));
  return new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(dt);
}

function statusBadgeColors(status: DayStatus): { bg: string; fg: string; border: string } {
  if (status === 'sick') return { bg: 'var(--amber-soft)', fg: 'var(--amber)', border: 'var(--amber)' };
  if (status === 'rest') return { bg: 'var(--indigo-soft)', fg: 'var(--indigo)', border: 'var(--indigo)' };
  if (status === 'travel') return { bg: 'var(--sky-soft)', fg: 'var(--sky)', border: 'var(--sky)' };
  return { bg: 'var(--bg-subtle)', fg: 'var(--text-muted)', border: 'var(--border-hairline)' };
}

function effectiveFieldUnit(field: PlannerField, userWeightUnit?: string): string {
  if (field.use_profile_default === 'weight' && userWeightUnit) return userWeightUnit;
  return field.unit || '';
}

export function CalendarPage({ onEditDate, onToast }: CalendarPageProps) {
  const { user } = useAuth();
  const { activePlanner } = usePlanners();
  const todayIso = useMemo(() => getTodayInTimezone(user?.timezone), [user?.timezone]);
  const [todayYear, todayMonth] = todayIso.split('-').map(Number);

  const [viewYear, setViewYear] = useState(todayYear);
  const [viewMonth, setViewMonth] = useState(todayMonth - 1);
  const [selectedDate, setSelectedDate] = useState(todayIso);
  const [focusKey, setFocusKey] = useState<string>('__all__');
  const [data, setData] = useState<HistoryPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [togglingKey, setTogglingKey] = useState<string | null>(null);

  const gridCells = useMemo(() => {
    const firstOfMonth = new Date(Date.UTC(viewYear, viewMonth, 1));
    const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
    const startOffset = (firstOfMonth.getUTCDay() + 6) % 7;
    const totalSlots = Math.ceil((startOffset + daysInMonth) / 7) * 7;

    const cells: { iso: string; day: number; inCurrentMonth: boolean }[] = [];
    for (let i = 0; i < totalSlots; i += 1) {
      const dayNum = i - startOffset + 1;
      const dt = new Date(Date.UTC(viewYear, viewMonth, dayNum));
      cells.push({
        iso: toIsoDate(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate()),
        day: dt.getUTCDate(),
        inCurrentMonth: dt.getUTCMonth() === viewMonth
      });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const rangeFrom = gridCells[0]?.iso;
  const rangeTo = gridCells[gridCells.length - 1]?.iso;

  const loadMonth = useCallback(async () => {
    if (!activePlanner || !rangeFrom || !rangeTo) {
      setData(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const params = new URLSearchParams({ from: rangeFrom, to: rangeTo, limit: '100' });
      const res = await apiRequest<HistoryPayload>(`/api/planners/${activePlanner.id}/logs?${params.toString()}`);
      setData(res);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to load calendar.');
    } finally {
      setLoading(false);
    }
  }, [activePlanner?.id, rangeFrom, rangeTo]);

  useEffect(() => {
    loadMonth();
  }, [loadMonth]);

  useEffect(() => {
    setFocusKey('__all__');
  }, [activePlanner?.id]);

  const fields = data?.fields || [];
  const booleanFields = useMemo(() => fields.filter((f) => f.field_type === 'boolean'), [fields]);
  const numericFields = useMemo(
    () => fields.filter((f) => f.field_type === 'number' || f.field_type === 'duration' || f.field_type === 'scale'),
    [fields]
  );
  const focusedField = useMemo(() => fields.find((f) => f.field_key === focusKey) || null, [fields, focusKey]);

  const rowByDate = useMemo(() => {
    const map = new Map<string, HistoryRow>();
    for (const row of data?.rows || []) map.set(row.log_date, row);
    return map;
  }, [data?.rows]);

  const monthStats = useMemo(() => {
    const inMonthCells = gridCells.filter((c) => c.inCurrentMonth && c.iso <= todayIso);
    let loggedDays = 0;
    let pausedDays = 0;
    let doneTotal = 0;
    let expectedTotal = 0;
    const focusedNumericValues: number[] = [];
    const primaryNumField =
      focusedField && (focusedField.field_type === 'number' || focusedField.field_type === 'duration' || focusedField.field_type === 'scale')
        ? focusedField
        : numericFields[0] || null;

    for (const cell of inMonthCells) {
      const row = rowByDate.get(cell.iso);
      if (row) {
        loggedDays += 1;
        if (PAUSED_STATUSES.has(row.day_status)) {
          pausedDays += 1;
        }
        if (primaryNumField && typeof row.values[primaryNumField.field_key] === 'number') {
          focusedNumericValues.push(row.values[primaryNumField.field_key] as number);
        }
      }

      if (focusedField?.field_type === 'boolean') {
        if (!row || !PAUSED_STATUSES.has(row.day_status)) {
          const val = row?.values[focusedField.field_key];
          if (val === true) {
            doneTotal += 1;
            expectedTotal += 1;
          } else if (val === false) {
            expectedTotal += 1;
          }
        }
      } else if (row && !PAUSED_STATUSES.has(row.day_status)) {
        for (const bf of booleanFields) {
          const val = row.values[bf.field_key];
          if (val === true) {
            doneTotal += 1;
            expectedTotal += 1;
          } else if (val === false) {
            expectedTotal += 1;
          }
        }
      }
    }

    const rate = expectedTotal > 0 ? Math.round((doneTotal / expectedTotal) * 100) : null;
    const metricDelta =
      focusedNumericValues.length >= 2
        ? focusedNumericValues[focusedNumericValues.length - 1] - focusedNumericValues[0]
        : null;

    return {
      loggedDays,
      pausedDays,
      doneTotal,
      expectedTotal,
      rate,
      primaryNumField,
      metricDelta,
      metricCount: focusedNumericValues.length
    };
  }, [gridCells, todayIso, rowByDate, booleanFields, numericFields, focusedField]);

  const shiftMonth = (delta: number) => {
    const dt = new Date(Date.UTC(viewYear, viewMonth + delta, 1));
    setViewYear(dt.getUTCFullYear());
    setViewMonth(dt.getUTCMonth());
  };

  const jumpToToday = () => {
    setViewYear(todayYear);
    setViewMonth(todayMonth - 1);
    setSelectedDate(todayIso);
  };

  const handleQuickToggle = async (date: string, field: PlannerField, current: EntryValue) => {
    if (!activePlanner || date > todayIso) return;
    const nextVal = current === true ? false : current === false ? null : true;
    setTogglingKey(`${date}:${field.field_key}`);
    try {
      await apiRequest(`/api/planners/${activePlanner.id}/logs/${date}`, {
        method: 'PUT',
        body: JSON.stringify({ values: { [field.field_key]: nextVal } })
      });
      await loadMonth();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Could not update habit.');
    } finally {
      setTogglingKey(null);
    }
  };

  const isViewingCurrentMonth = viewYear === todayYear && viewMonth === todayMonth - 1;
  const selectedRow = rowByDate.get(selectedDate) || null;
  const selectedIsFuture = selectedDate > todayIso;

  if (!activePlanner) {
    return (
      <div className="surface-card p-8 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
        Create or pick a planner to view the calendar.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
            {activePlanner.name}
          </p>
          <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight sm:text-3xl" style={{ color: 'var(--text-primary)' }}>
            {formatMonthTitle(viewYear, viewMonth)}
          </h1>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            className="btn-secondary p-2"
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          {!isViewingCurrentMonth && (
            <button type="button" onClick={jumpToToday} className="btn-secondary px-3 py-2 text-xs">
              Today
            </button>
          )}
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            className="btn-secondary p-2"
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {fields.length > 0 && (
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => setFocusKey('__all__')}
            className="shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold transition"
            style={{
              backgroundColor: focusKey === '__all__' ? 'var(--accent)' : 'var(--bg-subtle)',
              color: focusKey === '__all__' ? '#ffffff' : 'var(--text-secondary)',
              border: '1px solid var(--border-hairline)'
            }}
          >
            All Items
          </button>
          {booleanFields.map((field) => (
            <button
              key={field.id}
              type="button"
              onClick={() => setFocusKey(field.field_key)}
              className="shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold transition"
              style={{
                backgroundColor: focusKey === field.field_key ? 'var(--accent)' : 'var(--bg-subtle)',
                color: focusKey === field.field_key ? '#ffffff' : 'var(--text-secondary)',
                border: '1px solid var(--border-hairline)'
              }}
            >
              {field.label}
            </button>
          ))}
          {numericFields.map((field) => (
            <button
              key={field.id}
              type="button"
              onClick={() => setFocusKey(field.field_key)}
              className="shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold transition"
              style={{
                backgroundColor: focusKey === field.field_key ? 'var(--indigo)' : 'var(--bg-subtle)',
                color: focusKey === field.field_key ? '#ffffff' : 'var(--text-secondary)',
                border: '1px solid var(--border-hairline)'
              }}
            >
              {field.label}
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="surface-card p-3.5">
          <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Logged Days
          </div>
          <div className="tabular-nums mt-1 text-xl font-extrabold" style={{ color: 'var(--text-primary)' }}>
            {monthStats.loggedDays}
          </div>
        </div>
        <div className="surface-card p-3.5">
          <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            {focusedField?.field_type === 'boolean' ? 'Habit Rate' : 'Completion'}
          </div>
          <div className="tabular-nums mt-1 text-xl font-extrabold" style={{ color: 'var(--text-primary)' }}>
            {monthStats.rate !== null ? `${monthStats.rate}%` : '—'}
          </div>
        </div>
        <div className="surface-card p-3.5">
          <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Paused Days
          </div>
          <div className="tabular-nums mt-1 text-xl font-extrabold" style={{ color: 'var(--amber)' }}>
            {monthStats.pausedDays}
          </div>
        </div>
        <div className="surface-card p-3.5">
          <div className="truncate text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            {monthStats.primaryNumField ? monthStats.primaryNumField.label : 'Yes Count'}
          </div>
          <div className="tabular-nums mt-1 text-xl font-extrabold" style={{ color: 'var(--text-primary)' }}>
            {monthStats.primaryNumField
              ? monthStats.metricDelta !== null
                ? `${formatSigned(monthStats.metricDelta, 2)} ${effectiveFieldUnit(monthStats.primaryNumField, user?.weight_unit)}`.trim()
                : `${monthStats.metricCount} logged`
              : monthStats.doneTotal}
          </div>
        </div>
      </div>

      <div className="surface-card p-3 sm:p-4">
        <div className="mb-2 grid grid-cols-7 gap-1 text-center">
          {WEEKDAY_LABELS.map((day) => (
            <div key={day} className="py-1 text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              {day}
            </div>
          ))}
        </div>

        <div className={`grid grid-cols-7 gap-1 sm:gap-1.5 ${loading && !data ? 'opacity-50' : ''}`}>
          {gridCells.map((cell) => {
            const row = rowByDate.get(cell.iso);
            const isToday = cell.iso === todayIso;
            const isSelected = cell.iso === selectedDate;
            const isFuture = cell.iso > todayIso;
            const isPaused = row ? PAUSED_STATUSES.has(row.day_status) : false;

            const doneCount = row ? booleanFields.filter((f) => row.values[f.field_key] === true).length : 0;
            const answeredCount = row
              ? booleanFields.filter((f) => row.values[f.field_key] === true || row.values[f.field_key] === false).length
              : 0;
            const ratio = booleanFields.length > 0 && answeredCount > 0 ? doneCount / booleanFields.length : null;
            const focusedVal = focusedField ? row?.values[focusedField.field_key] : null;
            const primaryNumField = numericFields[0] || null;
            const cellNumVal =
              focusedField && (focusedField.field_type === 'number' || focusedField.field_type === 'duration' || focusedField.field_type === 'scale')
                ? focusedVal
                : primaryNumField
                  ? row?.values[primaryNumField.field_key]
                  : null;

            let bg = 'var(--bg-canvas)';
            if (isPaused && row) {
              bg = statusBadgeColors(row.day_status).bg;
            } else if (focusedField?.field_type === 'boolean') {
              if (focusedVal === true) bg = 'var(--accent-soft)';
              else if (focusedVal === false) bg = 'var(--danger-soft)';
            } else if (ratio !== null) {
              if (ratio >= 0.99) bg = 'var(--accent-soft)';
              else if (ratio > 0) bg = 'color-mix(in srgb, var(--accent-soft) 55%, var(--bg-canvas))';
              else bg = 'var(--danger-soft)';
            } else if (row) {
              bg = 'var(--bg-subtle)';
            }

            return (
              <button
                key={cell.iso}
                type="button"
                onClick={() => {
                  setSelectedDate(cell.iso);
                  if (!cell.inCurrentMonth) {
                    const [y, m] = cell.iso.split('-').map(Number);
                    setViewYear(y);
                    setViewMonth(m - 1);
                  }
                }}
                className="relative flex min-h-[54px] flex-col items-center justify-between rounded-xl p-1.5 text-center transition hover:brightness-95 active:scale-[0.97] sm:min-h-[76px] sm:items-stretch sm:p-2 sm:text-left"
                style={{
                  backgroundColor: bg,
                  opacity: cell.inCurrentMonth ? (isFuture ? 0.45 : 1) : 0.35,
                  border: isSelected
                    ? '2px solid var(--accent)'
                    : isToday
                      ? '1.5px solid var(--text-primary)'
                      : '1px solid var(--border-hairline)'
                }}
                aria-label={`${formatFullDate(cell.iso)}${row ? `, ${statusLabel(row.day_status)}` : ''}`}
              >
                <div className="flex w-full items-center justify-center gap-1 sm:justify-between">
                  <span
                    className="tabular-nums text-xs font-bold"
                    style={{ color: isToday ? 'var(--accent-ink)' : 'var(--text-primary)' }}
                  >
                    {cell.day}
                  </span>
                  {row?.reason && (
                    <span
                      className="hidden h-1.5 w-1.5 rounded-full sm:inline-block"
                      style={{ backgroundColor: 'var(--amber)' }}
                      title={row.reason}
                    />
                  )}
                </div>

                {isPaused && row ? (
                  <span
                    className="text-[9px] font-bold uppercase sm:text-[10px]"
                    style={{ color: statusBadgeColors(row.day_status).fg }}
                  >
                    <span className="sm:hidden">{statusLabel(row.day_status).slice(0, 1)}</span>
                    <span className="hidden sm:inline">{statusLabel(row.day_status)}</span>
                  </span>
                ) : focusedField?.field_type === 'boolean' ? (
                  <div className="flex items-center justify-center sm:justify-start">
                    {focusedVal === true ? (
                      <Check className="h-3.5 w-3.5 sm:h-4 sm:w-4" style={{ color: 'var(--accent)' }} />
                    ) : focusedVal === false ? (
                      <X className="h-3.5 w-3.5 sm:h-4 sm:w-4" style={{ color: 'var(--danger)' }} />
                    ) : (
                      <span className="h-3.5" />
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-0.5 sm:items-start">
                    {typeof cellNumVal === 'number' && (
                      <span
                        className={`tabular-nums text-[10px] font-extrabold leading-none ${
                          focusedField ? '' : 'hidden sm:inline'
                        }`}
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {formatNumber(cellNumVal, 1)}
                      </span>
                    )}
                    {booleanFields.length > 0 && answeredCount > 0 && (
                      <span
                        className="tabular-nums text-[9px] font-bold sm:text-[10px]"
                        style={{
                          color: doneCount === booleanFields.length ? 'var(--accent-ink)' : 'var(--text-secondary)'
                        }}
                      >
                        {doneCount}/{booleanFields.length}
                      </span>
                    )}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 border-t pt-3 text-[11px]" style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-muted)' }}>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs" style={{ backgroundColor: 'var(--accent-soft)', border: '1px solid var(--accent)' }} />
            Complete
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs" style={{ backgroundColor: 'var(--danger-soft)', border: '1px solid var(--danger)' }} />
            Missed
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs" style={{ backgroundColor: 'var(--amber-soft)', border: '1px solid var(--amber)' }} />
            Sick
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs" style={{ backgroundColor: 'var(--indigo-soft)', border: '1px solid var(--indigo)' }} />
            Rest
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs" style={{ backgroundColor: 'var(--sky-soft)', border: '1px solid var(--sky)' }} />
            Travel
          </span>
        </div>
      </div>

      <div className="surface-card p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-extrabold tracking-tight" style={{ color: 'var(--text-primary)' }}>
                {formatFullDate(selectedDate)}
              </h2>
              {selectedRow && (
                <span
                  className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase"
                  style={{
                    backgroundColor: statusBadgeColors(selectedRow.day_status).bg,
                    color: statusBadgeColors(selectedRow.day_status).fg
                  }}
                >
                  {statusLabel(selectedRow.day_status)}
                </span>
              )}
            </div>
            {selectedRow?.reason ? (
              <p className="mt-1 text-xs italic" style={{ color: 'var(--text-secondary)' }}>
                "{selectedRow.reason}"
              </p>
            ) : (
              <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                {selectedIsFuture
                  ? 'Future date — check back when the day arrives.'
                  : selectedRow
                    ? 'Tap any habit pill below to toggle quickly.'
                    : 'Nothing logged for this day yet.'}
              </p>
            )}
          </div>

          {!selectedIsFuture && (
            <button type="button" onClick={() => onEditDate(selectedDate)} className="btn-primary text-xs">
              {selectedRow ? <Pencil className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              {selectedRow ? 'Edit full day' : 'Log this day'}
            </button>
          )}
        </div>

        {!selectedIsFuture && fields.length > 0 && (
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {fields.map((field) => {
              const val = selectedRow?.values[field.field_key] ?? null;
              const unit = effectiveFieldUnit(field, user?.weight_unit);
              if (field.field_type === 'boolean') {
                const isBusy = togglingKey === `${selectedDate}:${field.field_key}`;
                return (
                  <button
                    key={field.id}
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleQuickToggle(selectedDate, field, val)}
                    className="surface-subtle flex items-center justify-between gap-2 px-3 py-2.5 text-left transition active:scale-[0.99]"
                    style={{
                      borderColor: val === true ? 'var(--accent)' : val === false ? 'var(--danger)' : 'var(--border-hairline)',
                      backgroundColor: val === true ? 'var(--accent-soft)' : val === false ? 'var(--danger-soft)' : 'var(--bg-subtle)'
                    }}
                  >
                    <span className="truncate text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                      {field.label}
                    </span>
                    <span
                      className="shrink-0 text-xs font-extrabold"
                      style={{
                        color: val === true ? 'var(--accent-ink)' : val === false ? 'var(--danger)' : 'var(--text-muted)'
                      }}
                    >
                      {val === true ? 'Yes' : val === false ? 'No' : '—'}
                    </span>
                  </button>
                );
              }
              return (
                <div key={field.id} className="surface-subtle flex items-center justify-between gap-2 px-3 py-2.5">
                  <span className="truncate text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    {field.label}
                  </span>
                  <span className="tabular-nums shrink-0 text-xs font-extrabold" style={{ color: 'var(--text-primary)' }}>
                    {typeof val === 'number'
                      ? `${formatNumber(val, 2)}${unit ? ` ${unit}` : ''}`
                      : val
                        ? String(val)
                        : '—'}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
