import { useState } from 'react';
import type { HeatmapCell } from '../../types/healthy';
import { formatShortDate, statusLabel } from '../../utils/formatters';

export function ConsistencyHeatmap({ cells }: { cells: HeatmapCell[] }) {
  const [selected, setSelected] = useState<HeatmapCell | null>(null);

  const cellStyle = (cell: HeatmapCell) => {
    if (cell.dayStatus === 'sick') return { backgroundColor: 'var(--amber)', opacity: 0.72 };
    if (cell.dayStatus === 'rest') return { backgroundColor: 'var(--indigo)', opacity: 0.65 };
    if (cell.dayStatus === 'travel') return { backgroundColor: 'var(--sky)', opacity: 0.65 };
    if (!cell.loggedAny && cell.done === 0) return { backgroundColor: 'var(--bg-subtle)', opacity: 1 };
    if (cell.ratio >= 0.99) return { backgroundColor: 'var(--accent)', opacity: 1 };
    if (cell.ratio >= 0.66) return { backgroundColor: 'var(--accent)', opacity: 0.7 };
    if (cell.ratio >= 0.33) return { backgroundColor: 'var(--accent)', opacity: 0.42 };
    return { backgroundColor: 'var(--danger)', opacity: 0.45 };
  };

  return (
    <div className="surface-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
            12-Week Consistency
          </h3>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            {selected
              ? `${formatShortDate(selected.date)} · ${
                  selected.dayStatus !== 'normal'
                    ? `${statusLabel(selected.dayStatus)} (paused)`
                    : selected.total > 0
                      ? `${selected.done}/${selected.total} habits`
                      : selected.loggedAny
                        ? 'Logged'
                        : 'No entry'
                }${selected.reason ? ` — "${selected.reason}"` : ''}`
              : 'Tap any square to inspect that day'}
          </p>
        </div>

        <div className="flex items-center gap-2 text-[11px]" style={{ color: 'var(--text-muted)' }}>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-xs" style={{ backgroundColor: 'var(--accent)' }} />
            Done
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-xs" style={{ backgroundColor: 'var(--amber)' }} />
            Sick
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-xs" style={{ backgroundColor: 'var(--bg-subtle)' }} />
            Empty
          </span>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-12 gap-1.5 sm:gap-2">
        {cells.map((cell) => (
          <button
            key={cell.date}
            type="button"
            onClick={() => setSelected(cell)}
            onMouseEnter={() => setSelected(cell)}
            title={`${cell.date}: ${cell.dayStatus}`}
            className="aspect-square w-full rounded-[5px] transition hover:scale-110 focus:outline-none"
            style={{
              ...cellStyle(cell),
              border: selected?.date === cell.date ? '2px solid var(--text-primary)' : '1px solid var(--border-hairline)'
            }}
            aria-label={`${formatShortDate(cell.date)} ${cell.dayStatus}`}
          />
        ))}
      </div>
    </div>
  );
}
