import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Check, Code2, Copy, KeyRound, Play, Trash2 } from 'lucide-react';
import { apiRequest } from '../api/client';
import { usePlanners } from '../context/PlannerContext';
import type { ApiKeyRecord, PlannerField } from '../types/healthy';

type Recipe = 'weight' | 'delta' | 'habit' | 'batch' | 'sick';

export function ShortcutsPage({ onToast }: { onToast: (kind: 'success' | 'error', text: string) => void }) {
  const { activePlanner } = usePlanners();
  const [keys, setKeys] = useState<ApiKeyRecord[]>([]);
  const [fields, setFields] = useState<PlannerField[]>([]);
  const [keyName, setKeyName] = useState('iPhone Shortcuts');
  const [newRawToken, setNewRawToken] = useState<string | null>(null);
  const [recipe, setRecipe] = useState<Recipe>('weight');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [testOutput, setTestOutput] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const loadKeys = useCallback(async () => {
    try {
      const data = await apiRequest<{ keys: ApiKeyRecord[] }>('/api/api-keys');
      setKeys(data.keys);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to load API keys.');
    }
  }, []);

  useEffect(() => {
    loadKeys();
  }, [loadKeys]);

  useEffect(() => {
    if (!activePlanner) return;
    apiRequest<{ fields: PlannerField[] }>(`/api/planners/${activePlanner.id}`)
      .then((res) => setFields(res.fields))
      .catch(() => {});
  }, [activePlanner?.id]);

  const handleCreateKey = async (e: FormEvent) => {
    e.preventDefault();
    if (!keyName.trim()) return;
    setCreating(true);
    try {
      const data = await apiRequest<{ key: ApiKeyRecord; token: string }>('/api/api-keys', {
        method: 'POST',
        body: JSON.stringify({ name: keyName.trim() })
      });
      setNewRawToken(data.token);
      setKeyName('');
      await loadKeys();
      onToast('success', 'API key created — copy it now!');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Could not create API key.');
    } finally {
      setCreating(false);
    }
  };

  const handleRevoke = async (id: number) => {
    if (!window.confirm('Revoke this API key? Any iPhone Shortcut using it will stop working.')) return;
    try {
      await apiRequest(`/api/api-keys/${id}`, { method: 'DELETE' });
      await loadKeys();
      onToast('success', 'API key revoked');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Could not revoke key.');
    }
  };

  const copyText = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const origin = window.location.origin;
  const endpointUrl = `${origin}/api/v1/log`;
  const plannerSlug = activePlanner?.slug || 'daily-health';
  const numField = fields.find((f) => f.field_type === 'number') || { field_key: 'weight', label: 'Weight' };
  const boolField = fields.find((f) => f.field_type === 'boolean') || { field_key: 'workout', label: 'Workout' };

  const samplePayload = (() => {
    if (recipe === 'weight') {
      return { planner: plannerSlug, field: numField.field_key, value: 66.25 };
    }
    if (recipe === 'delta') {
      return { planner: plannerSlug, field: numField.field_key, delta: -0.2 };
    }
    if (recipe === 'habit') {
      return { planner: plannerSlug, field: boolField.field_key, value: 'yes' };
    }
    if (recipe === 'sick') {
      return { planner: plannerSlug, status: 'sick', reason: 'Feeling unwell today' };
    }
    return {
      planner: plannerSlug,
      values: {
        [numField.field_key]: 66.25,
        [boolField.field_key]: true
      },
      reason: 'Logged via iPhone'
    };
  })();

  const payloadJson = JSON.stringify(samplePayload, null, 2);
  const tokenPreview = newRawToken || 'hlth_YOUR_API_KEY';
  const curlCommand = `curl -X POST "${endpointUrl}" \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: ${tokenPreview}" \\
  -d '${JSON.stringify(samplePayload)}'`;

  const runLiveTest = async () => {
    setTestOutput('Sending...');
    try {
      const res = await apiRequest<{ message: string; date: string; planner: string }>('/api/v1/log', {
        method: 'POST',
        body: JSON.stringify(samplePayload)
      });
      setTestOutput(JSON.stringify(res, null, 2));
      onToast('success', res.message || 'Test logged successfully!');
    } catch (err) {
      setTestOutput(err instanceof Error ? err.message : 'Test failed');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <Code2 className="h-5 w-5" style={{ color: 'var(--accent)' }} />
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl" style={{ color: 'var(--text-primary)' }}>
            API
          </h1>
        </div>
        <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
          Manage personal API keys and log entries from iPhone Shortcuts, scripts, or any HTTP client.
        </p>
      </div>

      <div className="surface-card p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4.5 w-4.5" style={{ color: 'var(--accent)' }} />
          <h2 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
            Personal API Keys
          </h2>
        </div>

        <form onSubmit={handleCreateKey} className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={keyName}
            onChange={(e) => setKeyName(e.target.value)}
            placeholder="e.g. iPhone Morning Shortcut"
            className="input-field flex-1"
          />
          <button type="submit" disabled={creating || !keyName.trim()} className="btn-primary shrink-0">
            {creating ? 'Creating...' : 'Create API Key'}
          </button>
        </form>

        {newRawToken && (
          <div
            className="rounded-xl p-3.5 text-xs"
            style={{ backgroundColor: 'var(--accent-soft)', border: '1px solid var(--accent)' }}
          >
            <div className="font-bold" style={{ color: 'var(--accent-ink)' }}>
              Copy this key now — it won't be shown again:
            </div>
            <div className="mt-2 flex items-center gap-2">
              <code
                className="flex-1 overflow-x-auto rounded-lg px-2.5 py-2 font-mono text-[11px]"
                style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)' }}
              >
                {newRawToken}
              </code>
              <button type="button" onClick={() => copyText('raw-key', newRawToken)} className="btn-primary px-3 py-2 text-xs">
                {copiedId === 'raw-key' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                Copy
              </button>
            </div>
          </div>
        )}

        <div className="space-y-2">
          {keys.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              No API keys yet. Create one above to connect Apple Shortcuts.
            </p>
          ) : (
            keys.map((k) => (
              <div key={k.id} className="surface-subtle flex items-center justify-between gap-3 p-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                      {k.name}
                    </span>
                    {k.revoked_at && (
                      <span
                        className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase"
                        style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
                      >
                        Revoked
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    <code>{k.token_prefix}...</code>
                    {k.last_used_at ? ` · Last used ${k.last_used_at}` : ' · Never used'}
                  </div>
                </div>
                {!k.revoked_at && (
                  <button
                    type="button"
                    onClick={() => handleRevoke(k.id)}
                    className="rounded-lg p-2"
                    style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
                    aria-label={`Revoke ${k.name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      <div className="surface-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
            Request Builder
          </h2>
          <button type="button" onClick={runLiveTest} className="btn-secondary text-xs">
            <Play className="h-3.5 w-3.5" />
            Test payload now
          </button>
        </div>

        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
          {[
            { id: 'weight', label: 'Set Weight' },
            { id: 'delta', label: 'Quick Nudge (-0.2)' },
            { id: 'habit', label: 'Mark Habit Yes' },
            { id: 'batch', label: 'Log Multiple' },
            { id: 'sick', label: 'Mark Sick Day' }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setRecipe(tab.id as Recipe)}
              className="shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold transition"
              style={{
                backgroundColor: recipe === tab.id ? 'var(--accent)' : 'var(--bg-subtle)',
                color: recipe === tab.id ? '#ffffff' : 'var(--text-secondary)'
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="space-y-3">
          <div>
            <div className="mb-1 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              <span>Endpoint URL (POST)</span>
              <button type="button" onClick={() => copyText('url', endpointUrl)} className="inline-flex items-center gap-1" style={{ color: 'var(--accent-ink)' }}>
                {copiedId === 'url' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                Copy
              </button>
            </div>
            <code className="surface-subtle block overflow-x-auto px-3 py-2 text-xs">{endpointUrl}</code>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              <span>JSON Request Body</span>
              <button type="button" onClick={() => copyText('json', payloadJson)} className="inline-flex items-center gap-1" style={{ color: 'var(--accent-ink)' }}>
                {copiedId === 'json' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                Copy
              </button>
            </div>
            <pre className="surface-subtle overflow-x-auto p-3 text-xs">{payloadJson}</pre>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              <span>cURL Test Command</span>
              <button type="button" onClick={() => copyText('curl', curlCommand)} className="inline-flex items-center gap-1" style={{ color: 'var(--accent-ink)' }}>
                {copiedId === 'curl' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                Copy
              </button>
            </div>
            <pre className="surface-subtle overflow-x-auto p-3 text-[11px] leading-relaxed">{curlCommand}</pre>
          </div>

          {testOutput && (
            <div>
              <div className="mb-1 text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--accent-ink)' }}>
                Live Test Response
              </div>
              <pre className="surface-subtle overflow-x-auto p-3 text-[11px]">{testOutput}</pre>
            </div>
          )}
        </div>
      </div>

      <div className="surface-card p-4 sm:p-5 space-y-4">
        <h2 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
          Read Endpoints (GET)
        </h2>
        <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
          Use the same <code>X-API-Key</code> header (or <code>Authorization: Bearer ...</code>) to fetch planners, latest entries, or a one-line widget summary.
        </p>

        <div className="space-y-3">
          {[
            {
              id: 'get-planners',
              method: 'GET',
              url: `${origin}/api/v1/planners`,
              desc: 'List all active planners with their slugs and field keys.'
            },
            {
              id: 'get-latest',
              method: 'GET',
              url: `${origin}/api/v1/planners/${plannerSlug}/latest`,
              desc: 'Get today’s values, last values, suggested defaults, and streaks as JSON.'
            },
            {
              id: 'get-text',
              method: 'GET',
              url: `${origin}/api/v1/planners/${plannerSlug}/latest?format=text`,
              desc: 'One-line plain-text status summary (great for Lock Screen / Apple Watch shortcuts).'
            }
          ].map((ep) => (
            <div key={ep.id} className="surface-subtle p-3 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className="rounded-md px-1.5 py-0.5 text-[10px] font-bold"
                    style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-ink)' }}
                  >
                    {ep.method}
                  </span>
                  <code className="break-all text-xs">{ep.url}</code>
                </div>
                <div className="flex items-center gap-2">
                  {ep.id === 'get-text' && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const text = await apiRequest<string>(`/api/v1/planners/${plannerSlug}/latest?format=text`);
                          setTestOutput(text);
                          onToast('success', text);
                        } catch (err) {
                          setTestOutput(err instanceof Error ? err.message : 'Test failed');
                        }
                      }}
                      className="text-xs font-bold"
                      style={{ color: 'var(--accent-ink)' }}
                    >
                      Try it
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => copyText(ep.id, ep.url)}
                    className="inline-flex items-center gap-1 text-xs font-semibold"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {copiedId === ep.id ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    Copy
                  </button>
                </div>
              </div>
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {ep.desc}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="surface-card p-4 sm:p-5 space-y-3">
        <h2 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
          4-Step iPhone Shortcuts Setup
        </h2>
        <ol className="list-decimal space-y-2 pl-5 text-sm" style={{ color: 'var(--text-secondary)' }}>
          <li>
            Open <strong style={{ color: 'var(--text-primary)' }}>Shortcuts</strong> on your iPhone and tap <strong style={{ color: 'var(--text-primary)' }}>+</strong>.
          </li>
          <li>
            Optional: add <strong style={{ color: 'var(--text-primary)' }}>Ask for Input (Number)</strong> or <strong style={{ color: 'var(--text-primary)' }}>Find Health Samples (Weight)</strong>.
          </li>
          <li>
            Add <strong style={{ color: 'var(--text-primary)' }}>Get Contents of URL</strong>, set Method to <strong style={{ color: 'var(--text-primary)' }}>POST</strong>, add header <code>X-API-Key</code> with your key, and paste the JSON fields above.
          </li>
          <li>
            Add <strong style={{ color: 'var(--text-primary)' }}>Get Dictionary Value → message</strong> then <strong style={{ color: 'var(--text-primary)' }}>Show Notification</strong> so you see your updated delta and streak instantly.
          </li>
        </ol>
        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
          Tip: If you omit <code>date</code>, Healthy logs automatically to today in your timezone. Running the same shortcut twice updates today's value instead of creating duplicates.
        </p>
      </div>
    </div>
  );
}
