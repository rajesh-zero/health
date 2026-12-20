import { useEffect, useState, type FormEvent } from 'react';
import { apiRequest } from '../api/client';
import type { FieldType, PlannerField, TargetDirection } from '../types/healthy';
import { Modal } from './Modal';

const TYPE_OPTIONS: { type: FieldType; label: string; hint: string }[] = [
  { type: 'boolean', label: 'Yes / No', hint: 'Quick habit toggle with streaks' },
  { type: 'number', label: 'Number', hint: 'Weight, water, steps with nudges' },
  { type: 'duration', label: 'Duration', hint: 'Minutes with quick presets' },
  { type: 'scale', label: 'Rating 1–5', hint: 'Mood, energy, focus score' },
  { type: 'select', label: 'Dropdown / Chips', hint: 'Pick one option' },
  { type: 'text', label: 'Short Note', hint: 'Free-text daily detail' }
];

const GROUP_SUGGESTIONS = ['Morning', 'Midday', 'Workout', 'Evening', 'Night'];

export function FieldEditorModal({
  open,
  plannerId,
  editingField,
  onClose,
  onSaved
}: {
  open: boolean;
  plannerId: number;
  editingField: PlannerField | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [label, setLabel] = useState('');
  const [fieldKey, setFieldKey] = useState('');
  const [fieldType, setFieldType] = useState<FieldType>('boolean');
  const [unit, setUnit] = useState('');
  const [defaultValue, setDefaultValue] = useState('');
  const [stepSize, setStepSize] = useState('');
  const [quickDeltasText, setQuickDeltasText] = useState('');
  const [targetValue, setTargetValue] = useState('');
  const [targetDirection, setTargetDirection] = useState<TargetDirection>('none');
  const [targetBandMin, setTargetBandMin] = useState('');
  const [targetBandMax, setTargetBandMax] = useState('');
  const [weeklyTargetDays, setWeeklyTargetDays] = useState('6');
  const [groupName, setGroupName] = useState('');
  const [useProfileWeight, setUseProfileWeight] = useState(false);
  const [useLastValue, setUseLastValue] = useState(true);
  const [optionsText, setOptionsText] = useState('');
  const [showOnToday, setShowOnToday] = useState(true);
  const [chartEnabled, setChartEnabled] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingField) {
      setLabel(editingField.label);
      setFieldKey(editingField.field_key);
      setFieldType(editingField.field_type);
      setUnit(editingField.unit || '');
      setDefaultValue(editingField.default_value || '');
      setStepSize(editingField.step_size !== null ? String(editingField.step_size) : '');
      setQuickDeltasText(Array.isArray(editingField.quick_deltas) ? editingField.quick_deltas.join(', ') : '');
      setTargetValue(editingField.target_value !== null ? String(editingField.target_value) : '');
      setTargetDirection(editingField.target_direction || 'none');
      setTargetBandMin(editingField.target_band_min !== null && editingField.target_band_min !== undefined ? String(editingField.target_band_min) : '');
      setTargetBandMax(editingField.target_band_max !== null && editingField.target_band_max !== undefined ? String(editingField.target_band_max) : '');
      setWeeklyTargetDays(editingField.weekly_target_days !== null ? String(editingField.weekly_target_days) : '');
      setGroupName(editingField.group_name || '');
      setUseProfileWeight(editingField.use_profile_default === 'weight');
      setUseLastValue(editingField.use_last_value);
      setOptionsText(Array.isArray(editingField.options_json) ? editingField.options_json.join(', ') : '');
      setShowOnToday(editingField.show_on_today);
      setChartEnabled(editingField.chart_enabled);
    } else {
      setLabel('');
      setFieldKey('');
      setFieldType('boolean');
      setUnit('');
      setDefaultValue('');
      setStepSize('');
      setQuickDeltasText('');
      setTargetValue('');
      setTargetDirection('none');
      setTargetBandMin('');
      setTargetBandMax('');
      setWeeklyTargetDays('6');
      setGroupName('');
      setUseProfileWeight(false);
      setUseLastValue(true);
      setOptionsText('');
      setShowOnToday(true);
      setChartEnabled(true);
    }
    setError('');
  }, [open, editingField]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const parsedDeltas = quickDeltasText
        .split(',')
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isFinite(n) && n !== 0);

      const payload: Record<string, unknown> = {
        label: label.trim(),
        field_type: fieldType,
        unit: unit.trim() || null,
        default_value: defaultValue.trim() || null,
        step_size: stepSize ? Number(stepSize) : null,
        target_value: targetValue ? Number(targetValue) : null,
        target_direction: fieldType === 'number' || fieldType === 'duration' || fieldType === 'scale' ? targetDirection : 'none',
        target_band_min: targetBandMin !== '' ? Number(targetBandMin) : null,
        target_band_max: targetBandMax !== '' ? Number(targetBandMax) : null,
        weekly_target_days: fieldType === 'boolean' && weeklyTargetDays ? Number(weeklyTargetDays) : null,
        group_name: groupName.trim() || null,
        use_profile_default: fieldType === 'number' && useProfileWeight ? 'weight' : null,
        use_last_value: useLastValue,
        options_json: fieldType === 'select' ? optionsText : undefined,
        show_on_today: showOnToday,
        chart_enabled: chartEnabled
      };
      if (fieldKey.trim()) payload.field_key = fieldKey.trim();
      if (isNumeric) payload.quick_deltas = parsedDeltas.length > 0 ? parsedDeltas : null;

      if (editingField) {
        await apiRequest(`/api/planners/${plannerId}/fields/${editingField.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload)
        });
      } else {
        await apiRequest(`/api/planners/${plannerId}/fields`, {
          method: 'POST',
          body: JSON.stringify(payload)
        });
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save item.');
    } finally {
      setSaving(false);
    }
  };

  const isNumeric = fieldType === 'number' || fieldType === 'duration';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingField ? 'Edit Tracked Item' : 'Add Tracked Item'}
      subtitle="Configure smart defaults, grouping, and goals so daily logging stays effortless."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Name
            </label>
            <input
              type="text"
              required
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Morning Walk, Water, Protein"
              className="input-field"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              API Key (optional)
            </label>
            <input
              type="text"
              value={fieldKey}
              onChange={(e) => setFieldKey(e.target.value)}
              placeholder="auto-generated"
              className="input-field font-mono text-xs"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Section / Group (optional)
            </label>
            <input
              type="text"
              list="healthy-group-options"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="e.g. Morning, Evening"
              className="input-field"
            />
            <datalist id="healthy-group-options">
              {GROUP_SUGGESTIONS.map((g) => (
                <option key={g} value={g} />
              ))}
            </datalist>
          </div>
        </div>

        {!editingField && (
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Input Type
            </label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {TYPE_OPTIONS.map((opt) => {
                const active = fieldType === opt.type;
                return (
                  <button
                    key={opt.type}
                    type="button"
                    onClick={() => {
                      setFieldType(opt.type);
                      setChartEnabled(opt.type !== 'text');
                    }}
                    className="rounded-xl p-2.5 text-left transition"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                      border: `1.5px solid ${active ? 'var(--accent)' : 'var(--border-hairline)'}`
                    }}
                  >
                    <div className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                      {opt.label}
                    </div>
                    <div className="mt-0.5 text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      {opt.hint}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {fieldType === 'boolean' && (
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Weekly Goal (days / week)
            </label>
            <select
              value={weeklyTargetDays}
              onChange={(e) => setWeeklyTargetDays(e.target.value)}
              className="input-field"
            >
              {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? 'day' : 'days'} per week
                </option>
              ))}
            </select>
          </div>
        )}

        {isNumeric && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Unit
              </label>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder={fieldType === 'duration' ? 'min' : 'kg, L, steps'}
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Slider Step
              </label>
              <input
                type="number"
                step="any"
                value={stepSize}
                onChange={(e) => setStepSize(e.target.value)}
                placeholder={fieldType === 'duration' ? '5' : '0.1'}
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Default / Start Value
              </label>
              <input
                type="number"
                step="any"
                value={defaultValue}
                onChange={(e) => setDefaultValue(e.target.value)}
                placeholder="e.g. 68"
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Goal Value
              </label>
              <input
                type="number"
                step="any"
                value={targetValue}
                onChange={(e) => setTargetValue(e.target.value)}
                placeholder="e.g. 64"
                className="input-field"
              />
            </div>
            <div className="col-span-2">
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Quick Nudge Buttons (comma-separated)
              </label>
              <input
                type="text"
                value={quickDeltasText}
                onChange={(e) => setQuickDeltasText(e.target.value)}
                placeholder="-0.5, -0.2, -0.1, 0.1, 0.2, 0.5"
                className="input-field text-xs"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Target Band Min (optional)
              </label>
              <input
                type="number"
                step="any"
                value={targetBandMin}
                onChange={(e) => setTargetBandMin(e.target.value)}
                placeholder="e.g. 7"
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Target Band Max (optional)
              </label>
              <input
                type="number"
                step="any"
                value={targetBandMax}
                onChange={(e) => setTargetBandMax(e.target.value)}
                placeholder="e.g. 8.5"
                className="input-field"
              />
            </div>
            <div className="col-span-2">
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Goal Direction
              </label>
              <select
                value={targetDirection}
                onChange={(e) => setTargetDirection(e.target.value as TargetDirection)}
                className="input-field"
              >
                <option value="none">Just track trend</option>
                <option value="lower">Lower is better (e.g. weight cut)</option>
                <option value="higher">Higher is better (e.g. water, steps)</option>
                <option value="exact">Hit exact target</option>
              </select>
            </div>
          </div>
        )}

        {fieldType === 'select' && (
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Options (comma-separated)
            </label>
            <input
              type="text"
              required
              value={optionsText}
              onChange={(e) => setOptionsText(e.target.value)}
              placeholder="Push, Pull, Legs, Cardio, Rest"
              className="input-field"
            />
          </div>
        )}

        <div className="space-y-2 pt-1">
          {fieldType === 'number' && (
            <label className="flex cursor-pointer items-center gap-2.5 text-sm" style={{ color: 'var(--text-primary)' }}>
              <input
                type="checkbox"
                checked={useProfileWeight}
                onChange={(e) => setUseProfileWeight(e.target.checked)}
                className="h-4 w-4 accent-[#0e8f64]"
              />
              Link to my profile weight &amp; goal weight
            </label>
          )}
          {isNumeric && (
            <label className="flex cursor-pointer items-center gap-2.5 text-sm" style={{ color: 'var(--text-primary)' }}>
              <input
                type="checkbox"
                checked={useLastValue}
                onChange={(e) => setUseLastValue(e.target.checked)}
                className="h-4 w-4 accent-[#0e8f64]"
              />
              Pre-fill from last entered value
            </label>
          )}
          <label className="flex cursor-pointer items-center gap-2.5 text-sm" style={{ color: 'var(--text-primary)' }}>
            <input
              type="checkbox"
              checked={showOnToday}
              onChange={(e) => setShowOnToday(e.target.checked)}
              className="h-4 w-4 accent-[#0e8f64]"
            />
            Show on Today screen
          </label>
          <label className="flex cursor-pointer items-center gap-2.5 text-sm" style={{ color: 'var(--text-primary)' }}>
            <input
              type="checkbox"
              checked={chartEnabled}
              onChange={(e) => setChartEnabled(e.target.checked)}
              className="h-4 w-4 accent-[#0e8f64]"
            />
            Show on Insights charts
          </label>
        </div>

        {error && (
          <p className="rounded-xl px-3 py-2 text-sm font-medium" style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}>
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="btn-primary">
            {saving ? 'Saving...' : editingField ? 'Save Changes' : 'Add Item'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
