import { useState, type ChangeEvent } from 'react';
import { Upload } from 'lucide-react';
import { apiRequest } from '../api/client';
import type { CsvPreviewPayload, PlannerField } from '../types/healthy';
import { Modal } from './Modal';

interface ColumnMapping {
  header: string;
  action: 'date' | 'status' | 'reason' | 'map' | 'create' | 'skip';
  fieldId: number | null;
  fieldType: 'boolean' | 'number' | 'text';
}

export function CsvImportModal({
  open,
  plannerId,
  fields,
  onClose,
  onImported
}: {
  open: boolean;
  plannerId: number;
  fields: PlannerField[];
  onClose: () => void;
  onImported: (message: string) => void;
}) {
  const [csvText, setCsvText] = useState('');
  const [datePreference, setDatePreference] = useState<'dmy' | 'mdy'>('dmy');
  const [inferStatus, setInferStatus] = useState(true);
  const [preview, setPreview] = useState<CsvPreviewPayload | null>(null);
  const [mappings, setMappings] = useState<ColumnMapping[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const runPreview = async (text: string, pref: 'dmy' | 'mdy') => {
    setError('');
    setBusy(true);
    try {
      const data = await apiRequest<CsvPreviewPayload>(`/api/planners/${plannerId}/import/preview`, {
        method: 'POST',
        body: JSON.stringify({ csvText: text, datePreference: pref })
      });
      setPreview(data);
      setMappings(
        data.columns.map((col) => ({
          header: col.header,
          action: col.action,
          fieldId: col.matchedFieldId,
          fieldType: col.detectedType === 'boolean' || col.detectedType === 'number' ? col.detectedType : 'text'
        }))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read CSV.');
    } finally {
      setBusy(false);
    }
  };

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setCsvText(text);
    await runPreview(text, datePreference);
  };

  const updateMapping = (idx: number, patch: Partial<ColumnMapping>) => {
    setMappings((prev) => prev.map((m, i) => (i === idx ? { ...m, ...patch } : m)));
  };

  const handleImport = async () => {
    setBusy(true);
    setError('');
    try {
      const result = await apiRequest<{ importedDays: number; skippedRows: number }>(
        `/api/planners/${plannerId}/import/commit`,
        {
          method: 'POST',
          body: JSON.stringify({ csvText, columnMappings: mappings, datePreference, inferStatus })
        }
      );
      onImported(`Imported ${result.importedDays} days${result.skippedRows ? ` (${result.skippedRows} skipped)` : ''}.`);
      setPreview(null);
      setCsvText('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Import Spreadsheet (CSV)"
      subtitle="Upload an existing CSV (supports DD/M/YY, YYYY-MM-DD, Yes/No, numbers, and notes)."
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <label className="btn-secondary cursor-pointer">
            <Upload className="h-4 w-4" />
            <span>Choose CSV file</span>
            <input type="file" accept=".csv,text/csv" onChange={handleFile} className="hidden" />
          </label>
          <select
            value={datePreference}
            onChange={(e) => {
              const pref = e.target.value as 'dmy' | 'mdy';
              setDatePreference(pref);
              if (csvText) runPreview(csvText, pref);
            }}
            className="input-field w-auto py-2 text-xs"
          >
            <option value="dmy">Date format: DD/MM/YY</option>
            <option value="mdy">Date format: MM/DD/YY</option>
          </select>
        </div>

        <textarea
          value={csvText}
          onChange={(e) => setCsvText(e.target.value)}
          placeholder="Or paste CSV rows here..."
          rows={4}
          className="input-field text-xs"
        />

        {csvText && !preview && (
          <button type="button" onClick={() => runPreview(csvText, datePreference)} disabled={busy} className="btn-secondary">
            Preview Columns
          </button>
        )}

        {preview && (
          <div className="space-y-3">
            <div className="surface-subtle flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs">
              <span>
                Found <strong>{preview.totalRows}</strong> rows (<strong>{preview.validDateRows}</strong> valid dates)
              </span>
              <label className="flex cursor-pointer items-center gap-1.5 font-medium">
                <input
                  type="checkbox"
                  checked={inferStatus}
                  onChange={(e) => setInferStatus(e.target.checked)}
                  className="accent-[#0e8f64]"
                />
                Auto-tag "sick / travel / rest" from notes
              </label>
            </div>

            <div className="space-y-2">
              {mappings.map((m, idx) => (
                <div
                  key={m.header}
                  className="surface-subtle grid grid-cols-1 items-center gap-2 p-2.5 sm:grid-cols-3"
                >
                  <div className="truncate text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {m.header}
                  </div>
                  <select
                    value={m.action === 'map' && m.fieldId ? `map:${m.fieldId}` : m.action}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val.startsWith('map:')) {
                        updateMapping(idx, { action: 'map', fieldId: Number(val.slice(4)) });
                      } else {
                        updateMapping(idx, { action: val as ColumnMapping['action'], fieldId: null });
                      }
                    }}
                    className="input-field py-1.5 text-xs"
                  >
                    <option value="date">Use as Date</option>
                    <option value="status">Use as Day Status</option>
                    <option value="reason">Use as Note / Reason</option>
                    <option value="create">Create New Item</option>
                    <option value="skip">Skip Column</option>
                    {fields.map((f) => (
                      <option key={f.id} value={`map:${f.id}`}>
                        Map to: {f.label}
                      </option>
                    ))}
                  </select>
                  {m.action === 'create' ? (
                    <select
                      value={m.fieldType}
                      onChange={(e) => updateMapping(idx, { fieldType: e.target.value as ColumnMapping['fieldType'] })}
                      className="input-field py-1.5 text-xs"
                    >
                      <option value="boolean">Yes / No Habit</option>
                      <option value="number">Number Metric</option>
                      <option value="text">Short Text</option>
                    </select>
                  ) : (
                    <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {m.action === 'skip' ? 'Ignored' : m.action === 'date' ? 'Row date' : 'Mapped'}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {error && (
          <p className="rounded-xl px-3 py-2 text-sm font-medium" style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}>
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancel
          </button>
          <button type="button" disabled={busy || !preview} onClick={handleImport} className="btn-primary">
            {busy ? 'Importing...' : 'Import Data'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
