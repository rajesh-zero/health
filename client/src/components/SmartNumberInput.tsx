import { useEffect, useState } from 'react';
import { Check, RotateCcw, TrendingDown, TrendingUp } from 'lucide-react';
import type { TodayField } from '../types/healthy';
import { formatNumber, formatShortDate, formatSigned, roundTo } from '../utils/formatters';

interface SmartNumberInputProps {
  field: TodayField;
  onCommit: (value: number | null) => void;
  saving?: boolean;
}

export function SmartNumberInput({ field, onCommit, saving = false }: SmartNumberInputProps) {
  const isLogged = typeof field.currentValue === 'number';
  const anchor =
    (isLogged ? (field.currentValue as number) : null) ??
    (typeof field.suggestedValue === 'number' ? field.suggestedValue : null) ??
    (typeof field.target_value === 'number' ? field.target_value : null) ??
    0;

  const [draft, setDraft] = useState<number>(anchor);
  const [editingText, setEditingText] = useState(false);
  const [textValue, setTextValue] = useState(anchor ? String(anchor) : '');

  useEffect(() => {
    const nextAnchor =
      (typeof field.currentValue === 'number' ? field.currentValue : null) ??
      (typeof field.suggestedValue === 'number' ? field.suggestedValue : null) ??
      (typeof field.target_value === 'number' ? field.target_value : null) ??
      0;
    setDraft(nextAnchor);
    setTextValue(nextAnchor ? String(nextAnchor) : '');
  }, [field.id, field.currentValue, field.suggestedValue, field.target_value]);

  const step = Number(field.step_size) > 0 ? Number(field.step_size) : 0.1;
  const deltas = field.quick_deltas && field.quick_deltas.length > 0 ? field.quick_deltas : [-step * 2, -step, step, step * 2];
  const isWeight = (field.unit || '').toLowerCase() === 'kg' || (field.unit || '').toLowerCase() === 'lb' || field.field_key.includes('weight');

  const sliderSpan = Math.max(step * 25, isWeight ? 2.5 : Math.abs(anchor) * 0.5 || 10);
  const sliderMin = Math.max(0, roundTo(anchor - sliderSpan, 2));
  const sliderMax = roundTo(anchor + sliderSpan, 2);

  const prevNum = typeof field.previousValue === 'number' ? field.previousValue : null;
  const liveDelta = prevNum !== null ? roundTo(draft - prevNum, 2) : null;
  const deltaIsGood =
    liveDelta !== null && liveDelta !== 0
      ? field.target_direction === 'lower'
        ? liveDelta < 0
        : field.target_direction === 'higher'
          ? liveDelta > 0
          : null
      : null;

  const applyValue = (nextVal: number) => {
    const cleaned = roundTo(Math.max(0, nextVal), 2);
    setDraft(cleaned);
    setTextValue(String(cleaned));
    onCommit(cleaned);
  };

  const handleNudge = (delta: number) => {
    const next = roundTo(Math.max(0, draft + delta), 2);
    applyValue(next);
  };

  const handleManualSubmit = () => {
    setEditingText(false);
    const parsed = Number(textValue);
    if (!Number.isFinite(parsed) || textValue.trim() === '') return;
    applyValue(parsed);
  };

  return (
    <div className="surface-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="text-[15px] font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
              {field.label}
            </h3>
            {isLogged && (
              <span
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-ink)' }}
              >
                <Check className="h-3 w-3" />
                Logged
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
            {prevNum !== null
              ? `Last: ${formatNumber(prevNum)} ${field.unit || ''}${field.previousDate ? ` (${formatShortDate(field.previousDate)})` : ''}`
              : isLogged
                ? 'First entry logged'
                : field.suggestionSource === 'profile'
                  ? 'Pre-filled from your profile'
                  : field.suggestionSource === 'default'
                    ? 'Suggested starting value'
                    : 'Tap to log your first value'}
            {field.target_value !== null && ` · Goal: ${formatNumber(field.target_value)} ${field.unit || ''}`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {liveDelta !== null && liveDelta !== 0 && (
            <span
              className="tabular-nums inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold"
              style={{
                backgroundColor:
                  deltaIsGood === true
                    ? 'var(--accent-soft)'
                    : deltaIsGood === false
                      ? 'var(--amber-soft)'
                      : 'var(--bg-subtle)',
                color:
                  deltaIsGood === true
                    ? 'var(--accent-ink)'
                    : deltaIsGood === false
                      ? 'var(--amber)'
                      : 'var(--text-secondary)'
              }}
            >
              {liveDelta < 0 ? <TrendingDown className="h-3 w-3" /> : <TrendingUp className="h-3 w-3" />}
              {formatSigned(liveDelta)} {field.unit || ''}
            </span>
          )}
          {isLogged && (
            <button
              type="button"
              onClick={() => onCommit(null)}
              disabled={saving}
              className="rounded-lg p-1.5 opacity-60 transition hover:opacity-100"
              style={{ color: 'var(--text-secondary)' }}
              title="Clear today's value"
              aria-label={`Clear ${field.label}`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-baseline gap-2">
          {editingText ? (
            <input
              type="number"
              inputMode="decimal"
              step="any"
              autoFocus
              value={textValue}
              onChange={(e) => setTextValue(e.target.value)}
              onBlur={handleManualSubmit}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleManualSubmit();
                if (e.key === 'Escape') {
                  setEditingText(false);
                  setTextValue(String(draft));
                }
              }}
              className="input-field tabular-nums w-32 text-2xl font-extrabold"
            />
          ) : (
            <button
              type="button"
              onClick={() => {
                setTextValue(String(draft));
                setEditingText(true);
              }}
              className="tabular-nums rounded-xl px-2 py-0.5 text-left text-3xl font-extrabold tracking-tight transition hover:opacity-80 sm:text-4xl"
              style={{
                color: isLogged ? 'var(--text-primary)' : 'var(--text-secondary)',
                backgroundColor: isLogged ? 'transparent' : 'var(--bg-subtle)'
              }}
              title="Tap to type exact number"
            >
              {formatNumber(draft, 2)}
            </button>
          )}
          {field.unit && (
            <span className="text-sm font-semibold" style={{ color: 'var(--text-muted)' }}>
              {field.unit}
            </span>
          )}
        </div>

        {!isLogged && (
          <button
            type="button"
            onClick={() => applyValue(draft)}
            disabled={saving}
            className="btn-primary px-4 py-2 text-sm"
          >
            <Check className="h-4 w-4" />
            Save {formatNumber(draft, 2)}
          </button>
        )}
      </div>

      <div className="mt-4">
        <input
          type="range"
          min={sliderMin}
          max={sliderMax}
          step={step}
          value={Math.min(sliderMax, Math.max(sliderMin, draft))}
          onChange={(e) => {
            const next = roundTo(Number(e.target.value), 2);
            setDraft(next);
            setTextValue(String(next));
          }}
          onPointerUp={() => applyValue(draft)}
          onKeyUp={(e) => {
            if (e.key.startsWith('Arrow')) applyValue(draft);
          }}
          className="healthy-slider"
          aria-label={`Adjust ${field.label}`}
        />
        <div className="tabular-nums mt-1.5 flex justify-between text-[11px]" style={{ color: 'var(--text-muted)' }}>
          <span>{formatNumber(sliderMin, 2)}</span>
          <span>Slide or tap nudge</span>
          <span>{formatNumber(sliderMax, 2)}</span>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 sm:flex sm:flex-wrap">
        {deltas.map((delta) => {
          const isPos = delta > 0;
          return (
            <button
              key={delta}
              type="button"
              disabled={saving}
              onClick={() => handleNudge(delta)}
              className="tabular-nums rounded-xl px-3 py-2.5 text-xs font-bold transition active:scale-95 sm:min-w-[60px]"
              style={{
                backgroundColor: isPos ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                color: isPos ? 'var(--accent-ink)' : 'var(--text-primary)',
                border: '1px solid var(--border-hairline)'
              }}
            >
              {delta > 0 ? `+${formatNumber(delta, 2)}` : formatNumber(delta, 2)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
