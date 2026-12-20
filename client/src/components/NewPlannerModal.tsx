import { useState, type FormEvent } from 'react';
import { apiRequest } from '../api/client';
import { usePlanners } from '../context/PlannerContext';
import type { Planner } from '../types/healthy';
import { Modal } from './Modal';

export function NewPlannerModal({
  open,
  onClose,
  onCreated
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (planner: Planner) => void;
}) {
  const { templates, refreshPlanners } = usePlanners();
  const [selectedKey, setSelectedKey] = useState('health-cut');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const tpl = templates.find((t) => t.key === selectedKey);
      const data = await apiRequest<{ planner: Planner }>('/api/planners', {
        method: 'POST',
        body: JSON.stringify({
          templateKey: selectedKey,
          name: name.trim() || tpl?.name || 'New Planner'
        })
      });
      await refreshPlanners(data.planner.id);
      setName('');
      onCreated(data.planner);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create planner.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Create a Planner" subtitle="Pick a starter template or begin with a blank slate.">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Choose Template
          </label>
          <div className="grid gap-2">
            {templates.map((tpl) => {
              const active = selectedKey === tpl.key;
              return (
                <button
                  key={tpl.key}
                  type="button"
                  onClick={() => setSelectedKey(tpl.key)}
                  className="rounded-xl p-3 text-left transition"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                    border: `1.5px solid ${active ? 'var(--accent)' : 'var(--border-hairline)'}`
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                      {tpl.name}
                    </span>
                    <span className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                      {tpl.fields.length === 0 ? 'Empty' : `${tpl.fields.length} items`}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                    {tpl.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Planner Name (optional)
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={templates.find((t) => t.key === selectedKey)?.name || 'e.g. Morning Routine'}
            className="input-field"
          />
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
            {saving ? 'Creating...' : 'Create Planner'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
