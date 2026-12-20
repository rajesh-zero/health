import { useEffect, useState } from 'react';
import { Coffee, HeartCrack, Plane, Sparkles } from 'lucide-react';
import type { DayStatus } from '../types/healthy';

const STATUS_OPTIONS: { value: DayStatus; label: string; hint: string; icon: typeof Sparkles; tone: string; soft: string }[] = [
  { value: 'normal', label: 'Normal', hint: 'Streaks active', icon: Sparkles, tone: 'var(--accent)', soft: 'var(--accent-soft)' },
  { value: 'sick', label: 'Sick', hint: 'Streaks paused', icon: HeartCrack, tone: 'var(--amber)', soft: 'var(--amber-soft)' },
  { value: 'rest', label: 'Rest', hint: 'Recovery day', icon: Coffee, tone: 'var(--indigo)', soft: 'var(--indigo-soft)' },
  { value: 'travel', label: 'Travel', hint: 'Away from routine', icon: Plane, tone: 'var(--sky)', soft: 'var(--sky-soft)' }
];

interface DayStatusBarProps {
  status: DayStatus;
  reason: string | null;
  quickReasons: string[];
  onSaveStatus: (status: DayStatus) => void;
  onSaveReason: (reason: string) => void;
}

export function DayStatusBar({ status, reason, quickReasons, onSaveStatus, onSaveReason }: DayStatusBarProps) {
  const [note, setNote] = useState(reason || '');
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    setNote(reason || '');
    setDirty(false);
  }, [reason]);

  const handleChip = (chip: string) => {
    const next = note.trim() ? (note.toLowerCase().includes(chip.toLowerCase()) ? note : `${note.trim()}, ${chip}`) : chip;
    setNote(next);
    setDirty(false);
    onSaveReason(next);
  };

  return (
    <div className="surface-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
          Day Status &amp; Note
        </span>
        {status !== 'normal' && (
          <span
            className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
            style={{ backgroundColor: 'var(--amber-soft)', color: 'var(--amber)' }}
          >
            Streaks paused today
          </span>
        )}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {STATUS_OPTIONS.map((opt) => {
          const active = status === opt.value;
          const Icon = opt.icon;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onSaveStatus(opt.value)}
              aria-pressed={active}
              className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-left transition active:scale-[0.98]"
              style={{
                backgroundColor: active ? opt.soft : 'var(--bg-subtle)',
                border: `1px solid ${active ? opt.tone : 'var(--border-hairline)'}`,
                color: active ? opt.tone : 'var(--text-secondary)'
              }}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <div className="min-w-0">
                <div className="truncate text-xs font-bold">{opt.label}</div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {quickReasons.map((chip) => (
          <button
            key={chip}
            type="button"
            onClick={() => handleChip(chip)}
            className="rounded-full px-2.5 py-1 text-xs font-medium transition hover:opacity-80"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              color: 'var(--text-secondary)',
              border: '1px solid var(--border-hairline)'
            }}
          >
            + {chip}
          </button>
        ))}
      </div>

      <div className="mt-2.5 flex gap-2">
        <input
          type="text"
          value={note}
          onChange={(e) => {
            setNote(e.target.value);
            setDirty(true);
          }}
          onBlur={() => {
            if (dirty) {
              setDirty(false);
              onSaveReason(note);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && dirty) {
              setDirty(false);
              onSaveReason(note);
            }
          }}
          placeholder="Optional note or reason (e.g. slept late, no water, sick)..."
          className="input-field py-2 text-sm"
        />
        {dirty && (
          <button
            type="button"
            onClick={() => {
              setDirty(false);
              onSaveReason(note);
            }}
            className="btn-primary shrink-0 px-4 py-2 text-sm"
          >
            Save
          </button>
        )}
      </div>
    </div>
  );
}
