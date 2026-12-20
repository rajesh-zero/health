import { useCallback, useEffect, useState } from 'react';
import { CheckCheck, ChevronLeft, ChevronRight, Plus, Scale } from 'lucide-react';
import { apiRequest } from '../api/client';
import { DayStatusBar } from '../components/DayStatusBar';
import { FieldEditorModal } from '../components/FieldEditorModal';
import { HabitToggleCard } from '../components/HabitToggleCard';
import { DurationInput, ScaleInput, SelectChipsInput } from '../components/QuickInputs';
import { SmartNumberInput } from '../components/SmartNumberInput';
import { useAuth } from '../context/AuthContext';
import { usePlanners } from '../context/PlannerContext';
import type { DayStatus, EntryValue, TodayField, TodayPayload } from '../types/healthy';
import {
  formatDayNumber,
  formatRelativeDateLabel,
  formatWeekdayTiny,
  shiftIsoDate
} from '../utils/formatters';

interface TodayPageProps {
  selectedDate: string | null;
  onChangeDate: (date: string) => void;
  onToast: (kind: 'success' | 'error', text: string, action?: { label: string; onClick: () => void }) => void;
  onNavigateTab: (tab: 'insights' | 'planners') => void;
}

export function TodayPage({ selectedDate, onChangeDate, onToast, onNavigateTab }: TodayPageProps) {
  const { user, updateProfile } = useAuth();
  const { activePlanner } = usePlanners();
  const [data, setData] = useState<TodayPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingKeys, setSavingKeys] = useState<Set<string>>(new Set());
  const [addFieldOpen, setAddFieldOpen] = useState(false);

  const [weightInput, setWeightInput] = useState('');
  const [goalWeightInput, setGoalWeightInput] = useState('');
  const [weightUnit, setWeightUnit] = useState<'kg' | 'lb'>(user?.weight_unit || 'kg');
  const [hideWeightSetup, setHideWeightSetup] = useState(false);

  const loadToday = useCallback(async () => {
    if (!activePlanner) {
      setData(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const qs = selectedDate ? `?date=${selectedDate}` : '';
      const payload = await apiRequest<TodayPayload>(`/api/planners/${activePlanner.id}/today${qs}`);
      setData(payload);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to load daily planner.');
    } finally {
      setLoading(false);
    }
  }, [activePlanner?.id, selectedDate]);

  useEffect(() => {
    loadToday();
  }, [loadToday]);

  const saveValue = async (field: TodayField, value: EntryValue, skipUndo = false) => {
    if (!activePlanner || !data) return;
    const prevValue = field.currentValue;
    setSavingKeys((prev) => new Set(prev).add(field.field_key));
    try {
      const updated = await apiRequest<TodayPayload>(`/api/planners/${activePlanner.id}/logs/${data.date}`, {
        method: 'PUT',
        body: JSON.stringify({ values: { [field.field_key]: value } })
      });
      setData(updated);
      if (value === null && prevValue !== null && !skipUndo) {
        onToast('success', `Cleared ${field.label}`, {
          label: 'Undo',
          onClick: () => saveValue(field, prevValue, true)
        });
      }
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Could not save entry.');
    } finally {
      setSavingKeys((prev) => {
        const next = new Set(prev);
        next.delete(field.field_key);
        return next;
      });
    }
  };

  const markRemainingYes = async () => {
    if (!activePlanner || !data) return;
    const unlogged = data.fields.filter(
      (f) => f.field_type === 'boolean' && f.show_on_today && (f.currentValue === null || f.currentValue === undefined)
    );
    if (unlogged.length === 0) return;
    const patchValues = Object.fromEntries(unlogged.map((f) => [f.field_key, true]));
    const undoValues = Object.fromEntries(unlogged.map((f) => [f.field_key, null]));
    const plannerId = activePlanner.id;
    const date = data.date;

    try {
      const updated = await apiRequest<TodayPayload>(`/api/planners/${plannerId}/logs/${date}`, {
        method: 'PUT',
        body: JSON.stringify({ values: patchValues })
      });
      setData(updated);
      onToast('success', `Marked ${unlogged.length} remaining habit${unlogged.length === 1 ? '' : 's'} Yes`, {
        label: 'Undo',
        onClick: async () => {
          try {
            const reverted = await apiRequest<TodayPayload>(`/api/planners/${plannerId}/logs/${date}`, {
              method: 'PUT',
              body: JSON.stringify({ values: undoValues })
            });
            setData(reverted);
          } catch {
            onToast('error', 'Could not undo.');
          }
        }
      });
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Could not mark habits.');
    }
  };

  const saveDayMeta = async (patch: { status?: DayStatus; reason?: string }) => {
    if (!activePlanner || !data) return;
    try {
      const updated = await apiRequest<TodayPayload>(`/api/planners/${activePlanner.id}/logs/${data.date}`, {
        method: 'PUT',
        body: JSON.stringify(patch)
      });
      setData(updated);
      if (patch.status !== undefined) {
        onToast('success', patch.status === 'normal' ? 'Day marked Normal' : `Marked ${patch.status} (streaks paused)`);
      } else {
        onToast('success', 'Note saved');
      }
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Could not update day.');
    }
  };

  const saveProfileWeights = async () => {
    if (!weightInput) return;
    try {
      await updateProfile({
        default_weight: Number(weightInput),
        target_weight: goalWeightInput ? Number(goalWeightInput) : null,
        weight_unit: weightUnit
      });
      setHideWeightSetup(true);
      onToast('success', 'Baseline weight saved — now pre-filled for one-tap logging!');
      await loadToday();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Could not save weight baseline.');
    }
  };

  if (!activePlanner) {
    return (
      <div className="surface-card p-8 text-center">
        <p className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
          No planner selected yet
        </p>
        <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
          Create your first planner to start logging habits effortlessly.
        </p>
        <button type="button" onClick={() => onNavigateTab('planners')} className="btn-primary mt-4">
          Go to Planners
        </button>
      </div>
    );
  }

  if (loading && !data) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="surface-card h-28 animate-pulse" />
        ))}
      </div>
    );
  }

  if (!data) return null;

  const hasLinkedWeight = data.fields.some((f) => f.use_profile_default === 'weight');
  const showWeightSetup =
    hasLinkedWeight &&
    !hideWeightSetup &&
    user?.default_weight === null &&
    !data.fields.find((f) => f.use_profile_default === 'weight')?.previousValue;

  const habitFields = data.fields.filter((f) => f.field_type === 'boolean' && f.show_on_today);
  const doneHabits = habitFields.filter((f) => f.currentValue === true).length;
  const pct = habitFields.length > 0 ? Math.round((doneHabits / habitFields.length) * 100) : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
            {data.planner.name}
          </p>
          <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight sm:text-3xl" style={{ color: 'var(--text-primary)' }}>
            {formatRelativeDateLabel(data.date, data.today)}
          </h1>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onChangeDate(shiftIsoDate(data.date, -1))}
            className="btn-secondary p-2"
            aria-label="Previous day"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          {data.date !== data.today && (
            <button
              type="button"
              onClick={() => onChangeDate(data.today)}
              className="btn-secondary px-3 py-2 text-xs"
            >
              Today
            </button>
          )}
          <button
            type="button"
            disabled={data.date >= data.today}
            onClick={() => onChangeDate(shiftIsoDate(data.date, 1))}
            className="btn-secondary p-2"
            aria-label="Next day"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="no-scrollbar grid grid-cols-7 gap-1.5 sm:gap-2">
        {data.dayStrip.map((day) => {
          const isSelected = day.date === data.date;
          const isPaused = day.dayStatus !== 'normal';
          const allDone = day.habitsTotal > 0 && day.habitsDone === day.habitsTotal;
          return (
            <button
              key={day.date}
              type="button"
              onClick={() => onChangeDate(day.date)}
              className="flex flex-col items-center gap-1 rounded-2xl py-2.5 transition active:scale-95"
              style={{
                backgroundColor: isSelected ? 'var(--accent)' : 'var(--bg-surface)',
                color: isSelected ? '#ffffff' : 'var(--text-primary)',
                border: `1px solid ${isSelected ? 'var(--accent)' : 'var(--border-hairline)'}`
              }}
            >
              <span className="text-[10px] font-bold uppercase opacity-75">{formatWeekdayTiny(day.date)}</span>
              <span className="tabular-nums text-sm font-extrabold">{formatDayNumber(day.date)}</span>
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{
                  backgroundColor: isSelected
                    ? '#ffffff'
                    : isPaused
                      ? 'var(--amber)'
                      : allDone
                        ? 'var(--accent)'
                        : day.hasEntries
                          ? 'var(--border-strong)'
                          : 'transparent'
                }}
              />
            </button>
          );
        })}
      </div>

      {showWeightSetup && (
        <div
          className="surface-card flex flex-col gap-3 p-4 sm:p-5"
          style={{ borderColor: 'var(--accent)', backgroundColor: 'var(--accent-soft)' }}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <Scale className="h-4.5 w-4.5 shrink-0" style={{ color: 'var(--accent-ink)' }} />
              <div>
                <h2 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                  Quick Setup: Never type your full weight again
                </h2>
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Add your current &amp; goal weight once — Healthy pre-fills it daily with one-tap nudges.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setHideWeightSetup(true)}
              className="text-xs font-semibold opacity-70 hover:opacity-100"
              style={{ color: 'var(--text-secondary)' }}
            >
              Skip
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
            <input
              type="number"
              inputMode="decimal"
              step="0.1"
              value={weightInput}
              onChange={(e) => setWeightInput(e.target.value)}
              placeholder="Current (e.g. 68.5)"
              className="input-field bg-white/90 py-2 text-sm dark:bg-black/20"
            />
            <input
              type="number"
              inputMode="decimal"
              step="0.1"
              value={goalWeightInput}
              onChange={(e) => setGoalWeightInput(e.target.value)}
              placeholder="Goal (optional)"
              className="input-field bg-white/90 py-2 text-sm dark:bg-black/20"
            />
            <select
              value={weightUnit}
              onChange={(e) => setWeightUnit(e.target.value as 'kg' | 'lb')}
              className="input-field w-full py-2 text-sm sm:w-20"
            >
              <option value="kg">kg</option>
              <option value="lb">lb</option>
            </select>
            <button type="button" onClick={saveProfileWeights} disabled={!weightInput} className="btn-primary shrink-0 px-4 py-2 text-sm">
              Save
            </button>
          </div>
        </div>
      )}

      {habitFields.length > 0 && (
        <div className="surface-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
            <span style={{ color: 'var(--text-secondary)' }}>
              {data.dayLog.day_status !== 'normal'
                ? `Paused (${data.dayLog.day_status}) · ${doneHabits}/${habitFields.length} logged`
                : `${doneHabits} of ${habitFields.length} habits complete`}
            </span>
            <div className="flex items-center gap-2.5">
              {habitFields.some((f) => f.currentValue === null || f.currentValue === undefined) && (
                <button
                  type="button"
                  onClick={markRemainingYes}
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition hover:opacity-85 active:scale-95"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-ink)' }}
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Mark remaining Yes
                </button>
              )}
              <span className="tabular-nums" style={{ color: pct === 100 ? 'var(--accent-ink)' : 'var(--text-primary)' }}>
                {pct}%
              </span>
            </div>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full" style={{ backgroundColor: 'var(--bg-subtle)' }}>
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${pct}%`, backgroundColor: 'var(--accent)' }}
            />
          </div>
        </div>
      )}

      {data.fields.length === 0 ? (
        <div className="surface-card p-8 text-center">
          <h2 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
            This planner is empty
          </h2>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
            Add your first habit toggle, number metric, rating, or duration.
          </p>
          <button type="button" onClick={() => setAddFieldOpen(true)} className="btn-primary mt-4">
            <Plus className="h-4 w-4" />
            Add First Item
          </button>
        </div>
      ) : (
        (() => {
          const visibleFields = data.fields.filter((f) => f.show_on_today);
          const hasGroups = visibleFields.some((f) => f.group_name && f.group_name.trim());
          const renderField = (field: TodayField) => {
            const saving = savingKeys.has(field.field_key);
            if (field.field_type === 'number') {
              return <SmartNumberInput key={field.id} field={field} saving={saving} onCommit={(val) => saveValue(field, val)} />;
            }
            if (field.field_type === 'boolean') {
              return <HabitToggleCard key={field.id} field={field} saving={saving} onCommit={(val) => saveValue(field, val)} />;
            }
            if (field.field_type === 'duration') {
              return <DurationInput key={field.id} field={field} saving={saving} onCommit={(val) => saveValue(field, val)} />;
            }
            if (field.field_type === 'scale') {
              return <ScaleInput key={field.id} field={field} saving={saving} onCommit={(val) => saveValue(field, val)} />;
            }
            if (field.field_type === 'select') {
              return <SelectChipsInput key={field.id} field={field} saving={saving} onCommit={(val) => saveValue(field, val)} />;
            }
            return <TextFieldCard key={field.id} field={field} saving={saving} onCommit={(val) => saveValue(field, val)} />;
          };

          if (!hasGroups) {
            return <div className="space-y-3">{visibleFields.map(renderField)}</div>;
          }

          const sections: { name: string; items: TodayField[] }[] = [];
          for (const field of visibleFields) {
            const name = field.group_name?.trim() || 'Other';
            let bucket = sections.find((s) => s.name === name);
            if (!bucket) {
              bucket = { name, items: [] };
              sections.push(bucket);
            }
            bucket.items.push(field);
          }

          return (
            <div className="space-y-5">
              {sections.map((section) => (
                <div key={section.name} className="space-y-2.5">
                  <h2
                    className="px-1 text-[11px] font-bold uppercase tracking-wider"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {section.name}
                  </h2>
                  <div className="space-y-3">{section.items.map(renderField)}</div>
                </div>
              ))}
            </div>
          );
        })()
      )}

      <DayStatusBar
        status={data.dayLog.day_status}
        reason={data.dayLog.reason}
        quickReasons={data.defaultReasons}
        onSaveStatus={(status) => saveDayMeta({ status })}
        onSaveReason={(reason) => saveDayMeta({ reason })}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <button type="button" onClick={() => setAddFieldOpen(true)} className="btn-secondary text-xs">
          <Plus className="h-3.5 w-3.5" />
          Add habit or metric
        </button>
        <button type="button" onClick={() => onNavigateTab('insights')} className="btn-secondary text-xs">
          View progress charts
        </button>
      </div>

      <FieldEditorModal
        open={addFieldOpen}
        plannerId={activePlanner.id}
        editingField={null}
        onClose={() => setAddFieldOpen(false)}
        onSaved={() => {
          onToast('success', 'Item added to planner');
          loadToday();
        }}
      />
    </div>
  );
}

function TextFieldCard({
  field,
  onCommit,
  saving
}: {
  field: TodayField;
  onCommit: (value: string | null) => void;
  saving: boolean;
}) {
  const [text, setText] = useState(typeof field.currentValue === 'string' ? field.currentValue : '');
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    setText(typeof field.currentValue === 'string' ? field.currentValue : '');
    setDirty(false);
  }, [field.currentValue]);

  return (
    <div className="surface-card p-4">
      <h3 className="text-[15px] font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
        {field.label}
      </h3>
      <div className="mt-2.5 flex gap-2">
        <input
          type="text"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setDirty(true);
          }}
          onBlur={() => {
            if (dirty) {
              setDirty(false);
              onCommit(text.trim() || null);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && dirty) {
              setDirty(false);
              onCommit(text.trim() || null);
            }
          }}
          placeholder={`Write ${field.label.toLowerCase()}...`}
          className="input-field py-2 text-sm"
        />
        {dirty && (
          <button
            type="button"
            disabled={saving}
            onClick={() => {
              setDirty(false);
              onCommit(text.trim() || null);
            }}
            className="btn-primary shrink-0 px-3 py-2 text-sm"
          >
            Save
          </button>
        )}
      </div>
    </div>
  );
}
