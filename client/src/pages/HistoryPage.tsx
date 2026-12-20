import { useCallback, useEffect, useState } from 'react';
import { Download, Pencil, Search, Trash2, Upload } from 'lucide-react';
import { apiRequest } from '../api/client';
import { CsvImportModal } from '../components/CsvImportModal';
import { usePlanners } from '../context/PlannerContext';
import type { HistoryPayload } from '../types/healthy';
import { formatNumber, formatShortDate, statusLabel } from '../utils/formatters';

interface HistoryPageProps {
  onEditDate: (date: string) => void;
  onToast: (kind: 'success' | 'error', text: string, action?: { label: string; onClick: () => void }) => void;
}

export function HistoryPage({ onEditDate, onToast }: HistoryPageProps) {
  const { activePlanner } = usePlanners();
  const [data, setData] = useState<HistoryPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [importOpen, setImportOpen] = useState(false);

  const load = useCallback(async () => {
    if (!activePlanner) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: '150' });
      if (search.trim()) params.set('q', search.trim());
      if (statusFilter) params.set('status', statusFilter);
      const res = await apiRequest<HistoryPayload>(`/api/planners/${activePlanner.id}/logs?${params.toString()}`);
      setData(res);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to load history.');
    } finally {
      setLoading(false);
    }
  }, [activePlanner?.id, search, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(load, 150);
    return () => clearTimeout(timer);
  }, [load]);

  const handleDelete = async (date: string) => {
    if (!activePlanner || !data) return;
    const removedRow = data.rows.find((r) => r.log_date === date);
    const plannerId = activePlanner.id;
    try {
      await apiRequest(`/api/planners/${plannerId}/logs/${date}`, { method: 'DELETE' });
      load();
      onToast(
        'success',
        `Deleted ${formatShortDate(date)}`,
        removedRow
          ? {
              label: 'Undo',
              onClick: async () => {
                try {
                  await apiRequest(`/api/planners/${plannerId}/logs/${date}`, {
                    method: 'PUT',
                    body: JSON.stringify({
                      status: removedRow.day_status,
                      reason: removedRow.reason,
                      values: removedRow.values
                    })
                  });
                  load();
                } catch {
                  onToast('error', 'Could not restore row.');
                }
              }
            }
          : undefined
      );
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Could not delete log.');
    }
  };

  const handleToggleCell = async (date: string, fieldKey: string, current: boolean | number | string | null) => {
    if (!activePlanner) return;
    const nextVal = current === true ? false : current === false ? null : true;
    setData((prev) =>
      prev
        ? {
            ...prev,
            rows: prev.rows.map((r) =>
              r.log_date === date ? { ...r, values: { ...r.values, [fieldKey]: nextVal } } : r
            )
          }
        : prev
    );
    try {
      await apiRequest(`/api/planners/${activePlanner.id}/logs/${date}`, {
        method: 'PUT',
        body: JSON.stringify({ values: { [fieldKey]: nextVal } })
      });
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Could not update cell.');
      load();
    }
  };

  if (!activePlanner) {
    return (
      <div className="surface-card p-8 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
        Create or pick a planner to view history.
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
            History &amp; Sheet View
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setImportOpen(true)} className="btn-secondary text-xs">
            <Upload className="h-3.5 w-3.5" />
            Import CSV
          </button>
          <a
            href={`/api/planners/${activePlanner.id}/export.csv`}
            className="btn-secondary text-xs no-underline"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </a>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
            style={{ color: 'var(--text-muted)' }}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search notes, dates, values..."
            className="input-field py-2 pl-9 text-sm"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="input-field w-auto py-2 text-sm"
        >
          <option value="">All Days</option>
          <option value="normal">Normal</option>
          <option value="sick">Sick</option>
          <option value="rest">Rest</option>
          <option value="travel">Travel</option>
        </select>
      </div>

      <div className="surface-card overflow-hidden">
        {loading && !data ? (
          <div className="h-40 animate-pulse" />
        ) : !data || data.rows.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
              No logs yet
            </p>
            <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
              Start checking in on Today or import an existing CSV spreadsheet.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr
                  className="border-b text-[11px] font-bold uppercase tracking-wider"
                  style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-hairline)', color: 'var(--text-muted)' }}
                >
                  <th className="sticky left-0 z-10 px-3.5 py-3" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                    Date
                  </th>
                  <th className="px-3 py-3">Status</th>
                  {data.fields.map((field) => (
                    <th key={field.id} className="whitespace-nowrap px-3 py-3">
                      {field.label}
                    </th>
                  ))}
                  <th className="min-w-[160px] px-3 py-3">Reason / Note</th>
                  <th className="px-3 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((row) => (
                  <tr
                    key={row.id}
                    className="border-b transition last:border-b-0"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <td
                      className="sticky left-0 z-10 whitespace-nowrap px-3.5 py-2.5 text-xs font-bold tabular-nums"
                      style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)' }}
                    >
                      {formatShortDate(row.log_date)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <span
                        className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase"
                        style={{
                          backgroundColor:
                            row.day_status === 'sick'
                              ? 'var(--amber-soft)'
                              : row.day_status === 'rest'
                                ? 'var(--indigo-soft)'
                                : row.day_status === 'travel'
                                  ? 'var(--sky-soft)'
                                  : 'var(--bg-subtle)',
                          color:
                            row.day_status === 'sick'
                              ? 'var(--amber)'
                              : row.day_status === 'rest'
                                ? 'var(--indigo)'
                                : row.day_status === 'travel'
                                  ? 'var(--sky)'
                                  : 'var(--text-muted)'
                        }}
                      >
                        {statusLabel(row.day_status)}
                      </span>
                    </td>
                    {data.fields.map((field) => {
                      const val = row.values[field.field_key];
                      if (field.field_type === 'boolean') {
                        return (
                          <td key={field.id} className="whitespace-nowrap px-2 py-2 text-xs font-bold">
                            <button
                              type="button"
                              onClick={() => handleToggleCell(row.log_date, field.field_key, val ?? null)}
                              className="rounded-lg px-2 py-1 transition hover:opacity-80 active:scale-95"
                              style={{
                                backgroundColor:
                                  val === true
                                    ? 'var(--accent-soft)'
                                    : val === false
                                      ? 'var(--danger-soft)'
                                      : 'var(--bg-subtle)',
                                color:
                                  val === true
                                    ? 'var(--accent-ink)'
                                    : val === false
                                      ? 'var(--danger)'
                                      : 'var(--text-muted)'
                              }}
                              title="Click to cycle Yes / No / Clear"
                            >
                              {val === true ? 'Yes' : val === false ? 'No' : '—'}
                            </button>
                          </td>
                        );
                      }
                      if (typeof val === 'number') {
                        return (
                          <td key={field.id} className="tabular-nums whitespace-nowrap px-3 py-2.5 text-xs font-semibold">
                            {formatNumber(val, 2)}
                          </td>
                        );
                      }
                      return (
                        <td
                          key={field.id}
                          className="max-w-[160px] truncate px-3 py-2.5 text-xs"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {val ? String(val) : '—'}
                        </td>
                      );
                    })}
                    <td
                      className="max-w-[220px] truncate px-3 py-2.5 text-xs"
                      style={{ color: 'var(--text-secondary)' }}
                      title={row.reason || ''}
                    >
                      {row.reason || '—'}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEditDate(row.log_date)}
                          className="rounded-lg p-1.5 opacity-75 hover:opacity-100"
                          style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-primary)' }}
                          title="Edit this day"
                          aria-label={`Edit ${row.log_date}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(row.log_date)}
                          className="rounded-lg p-1.5 opacity-75 hover:opacity-100"
                          style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
                          title="Delete this day"
                          aria-label={`Delete ${row.log_date}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <CsvImportModal
        open={importOpen}
        plannerId={activePlanner.id}
        fields={data?.fields || []}
        onClose={() => setImportOpen(false)}
        onImported={(msg) => {
          onToast('success', msg);
          load();
        }}
      />
    </div>
  );
}
