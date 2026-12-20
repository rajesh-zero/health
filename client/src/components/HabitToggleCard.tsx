import { Check, Flame, X } from 'lucide-react';
import type { TodayField } from '../types/healthy';
import { formatWeekdayTiny } from '../utils/formatters';

interface HabitToggleCardProps {
  field: TodayField;
  onCommit: (value: boolean | null) => void;
  saving?: boolean;
}

export function HabitToggleCard({ field, onCommit, saving = false }: HabitToggleCardProps) {
  const val = typeof field.currentValue === 'boolean' ? field.currentValue : null;
  const streak = field.currentStreak ?? 0;
  const weekly = field.weekly;

  const handlePress = (next: boolean) => {
    onCommit(val === next ? null : next);
  };

  return (
    <div
      className="surface-card flex flex-col gap-3 p-4 transition sm:flex-row sm:items-center sm:justify-between"
      style={{
        borderColor: val === true ? 'var(--accent)' : val === false ? 'var(--danger)' : 'var(--border-hairline)'
      }}
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-[15px] font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
            {field.label}
          </h3>
          {streak > 0 && (
            <span
              className="tabular-nums inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-ink)' }}
            >
              <Flame className="h-3 w-3" />
              {streak}d
            </span>
          )}
        </div>

        {weekly && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {weekly.days.map((day) => {
              const isPaused = day.status !== 'normal';
              let bg = 'var(--bg-subtle)';
              let border = 'var(--border-hairline)';
              let color = 'var(--text-muted)';

              if (day.value === true) {
                bg = 'var(--accent)';
                border = 'var(--accent)';
                color = '#ffffff';
              } else if (day.value === false) {
                bg = 'var(--danger-soft)';
                border = 'var(--danger)';
                color = 'var(--danger)';
              } else if (isPaused) {
                bg = 'var(--amber-soft)';
                border = 'var(--amber)';
                color = 'var(--amber)';
              }

              return (
                <span
                  key={day.date}
                  title={`${day.date}: ${day.value === true ? 'Done' : day.value === false ? 'Missed' : isPaused ? day.status : 'Not logged'}`}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[10px] font-bold"
                  style={{
                    backgroundColor: bg,
                    border: `1px solid ${border}`,
                    color,
                    opacity: day.isFuture ? 0.45 : 1
                  }}
                >
                  {formatWeekdayTiny(day.date)}
                </span>
              );
            })}
            <span className="tabular-nums ml-1 text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
              {weekly.doneCount}/{weekly.target} wk
            </span>
          </div>
        )}
      </div>

      <div className="grid shrink-0 grid-cols-2 gap-2 sm:flex">
        <button
          type="button"
          disabled={saving}
          onClick={() => handlePress(true)}
          aria-pressed={val === true}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold transition active:scale-95 sm:min-w-[84px]"
          style={{
            backgroundColor: val === true ? 'var(--accent)' : 'var(--bg-subtle)',
            color: val === true ? '#ffffff' : 'var(--text-secondary)',
            border: `1px solid ${val === true ? 'var(--accent)' : 'var(--border-hairline)'}`
          }}
        >
          <Check className="h-4 w-4" />
          Yes
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={() => handlePress(false)}
          aria-pressed={val === false}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold transition active:scale-95 sm:min-w-[84px]"
          style={{
            backgroundColor: val === false ? 'var(--danger)' : 'var(--bg-subtle)',
            color: val === false ? '#ffffff' : 'var(--text-secondary)',
            border: `1px solid ${val === false ? 'var(--danger)' : 'var(--border-hairline)'}`
          }}
        >
          <X className="h-4 w-4" />
          No
        </button>
      </div>
    </div>
  );
}
