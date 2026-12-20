import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Archive, ArchiveRestore, ArrowDown, ArrowUp, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { apiRequest } from '../api/client';
import { FieldEditorModal } from '../components/FieldEditorModal';
import { Modal } from '../components/Modal';
import { SortableCardList } from '../components/SortableCardList';
import { usePlanners } from '../context/PlannerContext';
import type { Planner, PlannerField } from '../types/healthy';

interface PlannersPageProps {
  onNewPlanner: () => void;
  onToast: (kind: 'success' | 'error', text: string, action?: { label: string; onClick: () => void }) => void;
}

export function PlannersPage({ onNewPlanner, onToast }: PlannersPageProps) {
  const { activePlanner, setActivePlannerId, refreshPlanners } = usePlanners();
  const [allPlanners, setAllPlanners] = useState<Planner[]>([]);
  const [showArchivedPlanners, setShowArchivedPlanners] = useState(false);
  const [showArchivedFields, setShowArchivedFields] = useState(false);
  const [fields, setFields] = useState<PlannerField[]>([]);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingField, setEditingField] = useState<PlannerField | null>(null);

  const [editingPlanner, setEditingPlanner] = useState<Planner | null>(null);
  const [plannerName, setPlannerName] = useState('');
  const [plannerSlug, setPlannerSlug] = useState('');
  const [plannerDesc, setPlannerDesc] = useState('');
  const [savingPlanner, setSavingPlanner] = useState(false);

  const loadPlanners = useCallback(async () => {
    try {
      const res = await apiRequest<{ planners: Planner[] }>(
        `/api/planners?includeArchived=${showArchivedPlanners ? 'true' : 'false'}`
      );
      setAllPlanners(res.planners);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to load planners.');
    }
  }, [showArchivedPlanners]);

  useEffect(() => {
    loadPlanners();
  }, [loadPlanners]);

  const loadFields = useCallback(async () => {
    if (!activePlanner) {
      setFields([]);
      return;
    }
    try {
      const res = await apiRequest<{ planner: Planner; fields: PlannerField[] }>(
        `/api/planners/${activePlanner.id}?includeArchived=${showArchivedFields ? 'true' : 'false'}`
      );
      setFields(res.fields);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to load planner items.');
    }
  }, [activePlanner?.id, showArchivedFields]);

  useEffect(() => {
    loadFields();
  }, [loadFields]);

  const openEditPlanner = (planner: Planner) => {
    setEditingPlanner(planner);
    setPlannerName(planner.name);
    setPlannerSlug(planner.slug);
    setPlannerDesc(planner.description || '');
  };

  const handleSavePlanner = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingPlanner) return;
    setSavingPlanner(true);
    try {
      await apiRequest(`/api/planners/${editingPlanner.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: plannerName.trim(),
          slug: plannerSlug.trim(),
          description: plannerDesc.trim() || null
        })
      });
      await refreshPlanners(editingPlanner.id);
      await loadPlanners();
      setEditingPlanner(null);
      onToast('success', 'Planner updated');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Could not update planner.');
    } finally {
      setSavingPlanner(false);
    }
  };

  const handleSetDefault = async (planner: Planner) => {
    try {
      await apiRequest(`/api/planners/${planner.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_default: true })
      });
      await refreshPlanners(planner.id);
      await loadPlanners();
      onToast('success', `"${planner.name}" set as default planner`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Could not update planner.');
    }
  };

  const handleArchivePlanner = async (planner: Planner, archived: boolean) => {
    try {
      await apiRequest(`/api/planners/${planner.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ archived })
      });
      await refreshPlanners();
      await loadPlanners();
      onToast(
        'success',
        archived ? `Archived "${planner.name}"` : `Restored "${planner.name}"`,
        archived
          ? {
              label: 'Undo',
              onClick: () => handleArchivePlanner(planner, false)
            }
          : undefined
      );
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Could not update planner.');
    }
  };

  const handleDeletePlanner = async (planner: Planner) => {
    if (!window.confirm(`Permanently delete "${planner.name}" and ALL its logged history?`)) return;
    try {
      await apiRequest(`/api/planners/${planner.id}`, { method: 'DELETE' });
      await refreshPlanners();
      await loadPlanners();
      onToast('success', `Deleted "${planner.name}"`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Could not delete planner.');
    }
  };

  const handleReorderIds = async (orderedIds: number[]) => {
    if (!activePlanner) return;
    const byId = new Map(fields.map((f) => [f.id, f]));
    setFields(orderedIds.map((id, i) => ({ ...byId.get(id)!, sort_order: i })));
    try {
      await apiRequest(`/api/planners/${activePlanner.id}/fields/reorder`, {
        method: 'PUT',
        body: JSON.stringify({ orderedIds })
      });
      onToast('success', 'Order saved');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Could not reorder items.');
      loadFields();
    }
  };

  const handleMoveField = async (index: number, delta: number) => {
    const activeFields = fields.filter((f) => !f.archived_at);
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= activeFields.length) return;
    const reordered = [...activeFields];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(nextIdx, 0, moved);
    const archivedIds = fields.filter((f) => f.archived_at).map((f) => f.id);
    await handleReorderIds([...reordered.map((f) => f.id), ...archivedIds]);
  };

  const handleArchiveField = async (field: PlannerField, archived: boolean) => {
    if (!activePlanner) return;
    try {
      await apiRequest(`/api/planners/${activePlanner.id}/fields/${field.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ archived })
      });
      await loadFields();
      await refreshPlanners(activePlanner.id);
      onToast(
        'success',
        archived ? `Archived "${field.label}" (history kept)` : `Restored "${field.label}"`,
        archived
          ? {
              label: 'Undo',
              onClick: () => handleArchiveField(field, false)
            }
          : undefined
      );
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Could not update item.');
    }
  };

  const handleDeleteField = async (field: PlannerField) => {
    if (!activePlanner) return;
    if (!window.confirm(`Permanently delete "${field.label}" and all its logged history?`)) return;
    try {
      await apiRequest(`/api/planners/${activePlanner.id}/fields/${field.id}`, { method: 'DELETE' });
      onToast('success', `Deleted "${field.label}"`);
      await loadFields();
      await refreshPlanners(activePlanner.id);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Could not delete item.');
    }
  };

  const activeFieldsList = fields.filter((f) => !f.archived_at);
  const archivedFieldsList = fields.filter((f) => Boolean(f.archived_at));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl" style={{ color: 'var(--text-primary)' }}>
            Your Planners
          </h1>
          <p className="mt-0.5 text-sm" style={{ color: 'var(--text-secondary)' }}>
            Manage multiple planners, rename details, archive old items, and drag to reorder.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowArchivedPlanners((prev) => !prev)}
            className="btn-secondary text-xs"
          >
            <Archive className="h-3.5 w-3.5" />
            {showArchivedPlanners ? 'Hide archived' : 'Show archived'}
          </button>
          <button type="button" onClick={onNewPlanner} className="btn-primary text-sm">
            <Plus className="h-4 w-4" />
            New Planner
          </button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {allPlanners.map((planner) => {
          const isArchived = Boolean(planner.archived_at);
          const active = planner.id === activePlanner?.id && !isArchived;
          return (
            <div
              key={planner.id}
              onClick={() => {
                if (!isArchived) setActivePlannerId(planner.id);
              }}
              className={`surface-card p-4 transition ${isArchived ? 'opacity-65' : 'cursor-pointer'}`}
              style={{
                borderColor: active ? 'var(--accent)' : 'var(--border-hairline)',
                backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-surface)'
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-base font-bold" style={{ color: 'var(--text-primary)' }}>
                      {planner.name}
                    </h2>
                    {planner.is_default && !isArchived && (
                      <span
                        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold"
                        style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--accent-ink)' }}
                      >
                        <Star className="h-2.5 w-2.5" />
                        Default
                      </span>
                    )}
                    {isArchived && (
                      <span
                        className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase"
                        style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-muted)' }}
                      >
                        Archived
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                    {planner.description || `API key: ${planner.slug}`}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1" onClick={(e) => e.stopPropagation()}>
                  {!isArchived && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditPlanner(planner)}
                        className="rounded-lg p-1.5 opacity-75 hover:opacity-100"
                        style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)' }}
                        title="Edit planner"
                        aria-label={`Edit ${planner.name}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      {!planner.is_default && (
                        <button
                          type="button"
                          onClick={() => handleSetDefault(planner)}
                          className="rounded-lg p-1.5 opacity-75 hover:opacity-100"
                          style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-secondary)' }}
                          title="Make default"
                          aria-label={`Make ${planner.name} default`}
                        >
                          <Star className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleArchivePlanner(planner, true)}
                        className="rounded-lg p-1.5 opacity-75 hover:opacity-100"
                        style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-secondary)' }}
                        title="Archive planner"
                        aria-label={`Archive ${planner.name}`}
                      >
                        <Archive className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                  {isArchived && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleArchivePlanner(planner, false)}
                        className="rounded-lg p-1.5"
                        style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-ink)' }}
                        title="Restore planner"
                        aria-label={`Restore ${planner.name}`}
                      >
                        <ArchiveRestore className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePlanner(planner)}
                        className="rounded-lg p-1.5"
                        style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
                        title="Delete permanently"
                        aria-label={`Delete ${planner.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-3 text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                <span>{planner.field_count ?? 0} items</span>
                <span>{planner.total_logs ?? 0} days logged</span>
                <span>Key: {planner.slug}</span>
              </div>
            </div>
          );
        })}
      </div>

      {activePlanner && (
        <div className="surface-card p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
                Items in "{activePlanner.name}"
              </h2>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Drag by the grip handle to reorder how items appear on Today.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowArchivedFields((prev) => !prev)}
                className="btn-secondary text-xs"
              >
                {showArchivedFields ? 'Hide archived' : 'Archived items'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingField(null);
                  setEditorOpen(true);
                }}
                className="btn-primary text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Item
              </button>
            </div>
          </div>

          {activeFieldsList.length === 0 ? (
            <p className="py-6 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
              No active items yet. Tap "Add Item" to start building this planner.
            </p>
          ) : (
            <SortableCardList
              items={activeFieldsList}
              gapPx={8}
              onReorder={(orderedIds) => handleReorderIds([...orderedIds, ...archivedFieldsList.map((f) => f.id)])}
              renderItem={(field, idx) => (
                <div className="surface-subtle flex flex-wrap items-center justify-between gap-3 p-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                        {field.label}
                      </span>
                      <span
                        className="rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase"
                        style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-muted)' }}
                      >
                        {field.field_type}
                      </span>
                      {field.group_name && (
                        <span
                          className="rounded-md px-1.5 py-0.5 text-[10px] font-semibold"
                          style={{ backgroundColor: 'var(--indigo-soft)', color: 'var(--indigo)' }}
                        >
                          {field.group_name}
                        </span>
                      )}
                      {!field.show_on_today && (
                        <span
                          className="rounded-md px-1.5 py-0.5 text-[10px] font-semibold"
                          style={{ backgroundColor: 'var(--amber-soft)', color: 'var(--amber)' }}
                        >
                          Hidden on Today
                        </span>
                      )}
                      {field.unit && (
                        <span className="text-[11px] font-semibold" style={{ color: 'var(--accent-ink)' }}>
                          {field.unit}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      API key: <code>{field.field_key}</code>
                      {field.weekly_target_days ? ` · ${field.weekly_target_days}d/wk goal` : ''}
                      {field.target_value !== null ? ` · Goal: ${field.target_value}` : ''}
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMoveField(idx, -1)}
                      className="rounded-lg p-1.5 disabled:opacity-30"
                      style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-secondary)' }}
                      aria-label={`Move ${field.label} up`}
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === activeFieldsList.length - 1}
                      onClick={() => handleMoveField(idx, 1)}
                      className="rounded-lg p-1.5 disabled:opacity-30"
                      style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-secondary)' }}
                      aria-label={`Move ${field.label} down`}
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingField(field);
                        setEditorOpen(true);
                      }}
                      className="rounded-lg p-1.5"
                      style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)' }}
                      aria-label={`Edit ${field.label}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleArchiveField(field, true)}
                      className="rounded-lg p-1.5"
                      style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-secondary)' }}
                      title="Archive (keeps history)"
                      aria-label={`Archive ${field.label}`}
                    >
                      <Archive className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            />
          )}

          {showArchivedFields && archivedFieldsList.length > 0 && (
            <div className="mt-5 space-y-2 border-t pt-4" style={{ borderColor: 'var(--border-hairline)' }}>
              <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Archived Items
              </h3>
              {archivedFieldsList.map((field) => (
                <div key={field.id} className="surface-subtle flex items-center justify-between gap-2 p-3 opacity-75">
                  <div>
                    <div className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                      {field.label}
                    </div>
                    <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      API key: <code>{field.field_key}</code>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleArchiveField(field, false)}
                      className="rounded-lg p-1.5"
                      style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-ink)' }}
                      title="Restore item"
                      aria-label={`Restore ${field.label}`}
                    >
                      <ArchiveRestore className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteField(field)}
                      className="rounded-lg p-1.5"
                      style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
                      title="Delete permanently"
                      aria-label={`Delete ${field.label}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <FieldEditorModal
            open={editorOpen}
            plannerId={activePlanner.id}
            editingField={editingField}
            onClose={() => setEditorOpen(false)}
            onSaved={() => {
              onToast('success', editingField ? 'Item updated' : 'Item added');
              loadFields();
              refreshPlanners(activePlanner.id);
            }}
          />
        </div>
      )}

      <Modal
        open={Boolean(editingPlanner)}
        onClose={() => setEditingPlanner(null)}
        title="Edit Planner"
        subtitle="Update name, API slug, or description."
      >
        <form onSubmit={handleSavePlanner} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Name
            </label>
            <input
              type="text"
              required
              value={plannerName}
              onChange={(e) => setPlannerName(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              API Slug
            </label>
            <input
              type="text"
              required
              value={plannerSlug}
              onChange={(e) => setPlannerSlug(e.target.value)}
              className="input-field font-mono text-xs"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Description (optional)
            </label>
            <input
              type="text"
              value={plannerDesc}
              onChange={(e) => setPlannerDesc(e.target.value)}
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEditingPlanner(null)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={savingPlanner} className="btn-primary">
              {savingPlanner ? 'Saving...' : 'Save Planner'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
