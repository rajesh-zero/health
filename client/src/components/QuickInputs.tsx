import { useEffect, useState } from 'react';
import { Check, Clock, RotateCcw } from 'lucide-react';
import type { ScaleOptions, TodayField } from '../types/healthy';
import { formatDurationCompact, formatNumber } from '../utils/formatters';

export function DurationInput({
  field,
  onCommit,
  saving = false
}: {
  field: TodayField;
  onCommit: (value: number | null) => void;
  saving?: boolean;
}) {
  const isLogged = typeof field.currentValue === 'number';
  const current = isLogged ? (field.currentValue as number) : 0;
  const [editing, setEditing] = useState(false);
  const [textVal, setTextVal] = useState(current ? String(current) : '');
  const presets = [15, 30, 45, 60, 90];

  useEffect(() => {
    setTextVal(isLogged ? String(current) : '');
  }, [isLogged, current]);

  const commitManual = () => {
    setEditing(false);
    if (textVal.trim() === '') return;
    const parsed = Math.max(0, Math.round(Number(textVal)));
    if (Number.isFinite(parsed)) onCommit(parsed);
  };

  return (
    <div className="surface-card p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4" style={{ color: 'var(--accent)' }} />
            <h3 className="text-[15px] font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
              {field.label}
            </h3>
          </div>
          <p className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
            {field.previousValue !== null ? `Last: ${formatDurationCompact(Number(field.previousValue))}` : 'Tap a preset or type minutes'}
            {field.target_value !== null ? ` · Goal: ${formatDurationCompact(field.target_value)}` : ''}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {editing ? (
            <input
              type="number"
              inputMode="numeric"
              min="0"
              autoFocus
              value={textVal}
              onChange={(e) => setTextVal(e.target.value)}
              onBlur={commitManual}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitManual();
                if (e.key === 'Escape') {
                  setEditing(false);
                  setTextVal(isLogged ? String(current) : '');
                }
              }}
              placeholder="min"
              className="input-field tabular-nums w-24 py-1.5 text-right text-base font-extrabold"
            />
          ) : (
            <button
              type="button"
              onClick={() => {
                setTextVal(isLogged ? String(current) : '');
                setEditing(true);
              }}
              className="tabular-nums rounded-lg px-2 py-0.5 text-xl font-extrabold transition hover:opacity-80"
              style={{
                color: isLogged ? 'var(--text-primary)' : 'var(--text-muted)',
                backgroundColor: isLogged ? 'transparent' : 'var(--bg-subtle)'
              }}
              title="Tap to type exact minutes"
            >
              {isLogged ? formatDurationCompact(current) : '0m'}
            </button>
          )}
          {isLogged && (
            <button
              type="button"
              onClick={() => onCommit(null)}
              disabled={saving}
              className="rounded-lg p-1.5 opacity-60 hover:opacity-100"
              style={{ color: 'var(--text-secondary)' }}
              aria-label={`Clear ${field.label}`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {presets.map((mins) => {
          const active = current === mins && isLogged;
          return (
            <button
              key={mins}
              type="button"
              disabled={saving}
              onClick={() => onCommit(mins)}
              className="tabular-nums rounded-xl px-3 py-2 text-xs font-bold transition active:scale-95"
              style={{
                backgroundColor: active ? 'var(--accent)' : 'var(--bg-subtle)',
                color: active ? '#ffffff' : 'var(--text-primary)',
                border: `1px solid ${active ? 'var(--accent)' : 'var(--border-hairline)'}`
              }}
            >
              {formatDurationCompact(mins)}
            </button>
          );
        })}
        <button
          type="button"
          disabled={saving || current <= 0}
          onClick={() => onCommit(Math.max(0, current - 5))}
          className="tabular-nums rounded-xl px-3 py-2 text-xs font-bold transition active:scale-95 disabled:opacity-40"
          style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-primary)', border: '1px solid var(--border-hairline)' }}
        >
          -5m
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={() => onCommit(Math.max(0, current + 5))}
          className="tabular-nums rounded-xl px-3 py-2 text-xs font-bold transition active:scale-95"
          style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-ink)', border: '1px solid var(--border-hairline)' }}
        >
          +5m
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={() => onCommit(Math.max(0, current + 15))}
          className="tabular-nums rounded-xl px-3 py-2 text-xs font-bold transition active:scale-95"
          style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-ink)', border: '1px solid var(--border-hairline)' }}
        >
          +15m
        </button>
      </div>
    </div>
  );
}

export function ScaleInput({
  field,
  onCommit,
  saving = false
}: {
  field: TodayField;
  onCommit: (value: number | null) => void;
  saving?: boolean;
}) {
  const opts = (field.options_json && !Array.isArray(field.options_json) ? field.options_json : { min: 1, max: 5 }) as ScaleOptions;
  const min = Number.isFinite(opts.min) ? opts.min : 1;
  const max = Number.isFinite(opts.max) ? opts.max : 5;
  const values: number[] = [];
  for (let i = min; i <= max; i += 1) values.push(i);
  const current = typeof field.currentValue === 'number' ? field.currentValue : null;

  return (
    <div className="surface-card p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[15px] font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
          {field.label}
        </h3>
        {current !== null && (
          <span className="tabular-nums text-xs font-bold" style={{ color: 'var(--accent-ink)' }}>
            {opts.labels?.[current - min] ? `${opts.labels[current - min]} (${current})` : `${formatNumber(current, 0)} / ${max}`}
          </span>
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {values.map((num, idx) => {
          const active = current === num;
          return (
            <button
              key={num}
              type="button"
              disabled={saving}
              onClick={() => onCommit(active ? null : num)}
              className="tabular-nums flex min-w-[44px] flex-1 flex-col items-center justify-center rounded-xl px-2 py-2.5 text-sm font-bold transition active:scale-95"
              style={{
                backgroundColor: active ? 'var(--accent)' : 'var(--bg-subtle)',
                color: active ? '#ffffff' : 'var(--text-primary)',
                border: `1px solid ${active ? 'var(--accent)' : 'var(--border-hairline)'}`
              }}
            >
              <span>{num}</span>
              {opts.labels?.[idx] && values.length <= 5 && (
                <span className="mt-0.5 text-[10px] font-medium opacity-80">{opts.labels[idx]}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function SelectChipsInput({
  field,
  onCommit,
  saving = false
}: {
  field: TodayField;
  onCommit: (value: string | null) => void;
  saving?: boolean;
}) {
  const options = Array.isArray(field.options_json) ? field.options_json : [];
  const current = typeof field.currentValue === 'string' ? field.currentValue : null;

  return (
    <div className="surface-card p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[15px] font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
          {field.label}
        </h3>
        {current && (
          <span className="inline-flex items-center gap-1 text-xs font-semibold" style={{ color: 'var(--accent-ink)' }}>
            <Check className="h-3.5 w-3.5" />
            {current}
          </span>
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {options.map((opt) => {
          const active = current === opt;
          return (
            <button
              key={opt}
              type="button"
              disabled={saving}
              onClick={() => onCommit(active ? null : opt)}
              className="rounded-xl px-3.5 py-2 text-sm font-semibold transition active:scale-95"
              style={{
                backgroundColor: active ? 'var(--accent)' : 'var(--bg-subtle)',
                color: active ? '#ffffff' : 'var(--text-primary)',
                border: `1px solid ${active ? 'var(--accent)' : 'var(--border-hairline)'}`
              }}
            >
              {opt}
            </button>
          );
        })}
      </div>
    </div>
  );
}
