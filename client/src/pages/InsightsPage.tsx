import { useCallback, useEffect, useState } from 'react';
import { CalendarCheck, Flame, PauseCircle, Sparkles, Target } from 'lucide-react';
import { apiRequest } from '../api/client';
import { CompletionBarChart } from '../components/charts/CompletionBarChart';
import { ConsistencyHeatmap } from '../components/charts/ConsistencyHeatmap';
import { TrendLineChart } from '../components/charts/TrendLineChart';
import { usePlanners } from '../context/PlannerContext';
import type { InsightsPayload } from '../types/healthy';
import { formatSigned } from '../utils/formatters';

const RANGES: { value: '7' | '30' | '90' | 'all'; label: string }[] = [
  { value: '7', label: '7D' },
  { value: '30', label: '30D' },
  { value: '90', label: '90D' },
  { value: 'all', label: 'All' }
];

export function InsightsPage({ onToast }: { onToast: (kind: 'success' | 'error', text: string) => void }) {
  const { activePlanner } = usePlanners();
  const [range, setRange] = useState<'7' | '30' | '90' | 'all'>('30');
  const [data, setData] = useState<InsightsPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!activePlanner) return;
    setLoading(true);
    try {
      const payload = await apiRequest<InsightsPayload>(`/api/planners/${activePlanner.id}/insights?days=${range}`);
      setData(payload);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to load insights.');
    } finally {
      setLoading(false);
    }
  }, [activePlanner?.id, range]);

  useEffect(() => {
    load();
  }, [load]);

  if (!activePlanner) {
    return (
      <div className="surface-card p-8 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
        Create or pick a planner to view charts.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
            {activePlanner.name}
          </p>
          <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight sm:text-3xl" style={{ color: 'var(--text-primary)' }}>
            Progress &amp; Insights
          </h1>
        </div>

        <div
          className="inline-flex rounded-xl p-1"
          style={{ backgroundColor: 'var(--bg-subtle)', border: '1px solid var(--border-hairline)' }}
        >
          {RANGES.map((opt) => {
            const active = range === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setRange(opt.value)}
                className="rounded-lg px-3 py-1.5 text-xs font-bold transition"
                style={{
                  backgroundColor: active ? 'var(--bg-surface)' : 'transparent',
                  color: active ? 'var(--text-primary)' : 'var(--text-secondary)'
                }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {loading && !data ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="surface-card h-36 animate-pulse" />
          ))}
        </div>
      ) : data ? (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              {
                label: 'Weekly Plan',
                value: data.summary.weeklyPlanScore !== null ? `${data.summary.weeklyPlanScore}%` : '—',
                sub:
                  data.summary.weeklyPlanDelta !== null && data.summary.weeklyPlanDelta !== undefined
                    ? `${data.summary.weeklyPlanDelta >= 0 ? '+' : ''}${data.summary.weeklyPlanDelta}% vs last week`
                    : data.summary.weeklyTargetSum > 0
                      ? `${data.summary.weeklyDoneSum}/${data.summary.weeklyTargetSum} targets`
                      : 'No habit goals',
                icon: Target
              },
              {
                label: 'Top Streak',
                value: `${data.summary.bestActiveStreak}d`,
                sub: 'Paused days safe',
                icon: Flame
              },
              {
                label: 'Logged Days',
                value: String(data.summary.loggedDaysCount),
                sub:
                  data.summary.loggedDaysDelta !== null && data.summary.loggedDaysDelta !== undefined && range !== 'all'
                    ? `${data.summary.loggedDaysDelta >= 0 ? '+' : ''}${data.summary.loggedDaysDelta} vs prior ${range}d`
                    : range === 'all'
                      ? 'All time'
                      : `Last ${range} days`,
                icon: CalendarCheck
              },
              {
                label: 'Paused Days',
                value: String(data.summary.pausedDaysCount),
                sub: 'Sick / Rest / Travel',
                icon: PauseCircle
              }
            ].map((stat) => {
              const Icon = stat.icon;
              return (
                <div key={stat.label} className="surface-card p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                      {stat.label}
                    </span>
                    <Icon className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                  </div>
                  <div className="tabular-nums mt-2 text-2xl font-extrabold" style={{ color: 'var(--text-primary)' }}>
                    {stat.value}
                  </div>
                  <div className="mt-0.5 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                    {stat.sub}
                  </div>
                </div>
              );
            })}
          </div>

          {data.numericInsights.map((insight) => (
            <TrendLineChart key={insight.fieldId} insight={insight} />
          ))}

          <CompletionBarChart habits={data.habitInsights} />

          <ConsistencyHeatmap cells={data.heatmap} />

          {data.selectInsights.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2">
              {data.selectInsights.map((sel) => (
                <div key={sel.fieldId} className="surface-card p-4 sm:p-5">
                  <h3 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
                    {sel.label}
                  </h3>
                  {sel.total === 0 ? (
                    <p className="mt-4 text-xs" style={{ color: 'var(--text-muted)' }}>
                      No selections logged in this window yet.
                    </p>
                  ) : (
                    <div className="mt-3 space-y-2.5">
                      {sel.breakdown.map((item) => {
                        const pct = Math.round((item.count / sel.total) * 100);
                        return (
                          <div key={item.option} className="space-y-1">
                            <div className="tabular-nums flex justify-between text-xs font-semibold">
                              <span style={{ color: 'var(--text-primary)' }}>{item.option}</span>
                              <span style={{ color: 'var(--text-secondary)' }}>
                                {item.count} ({pct}%)
                              </span>
                            </div>
                            <div className="h-2 overflow-hidden rounded-full" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                              <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: 'var(--indigo)' }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {data.correlations.length > 0 && (
            <div className="surface-card p-4 sm:p-5">
              <div className="mb-3 flex items-center gap-2">
                <Sparkles className="h-4.5 w-4.5" style={{ color: 'var(--accent)' }} />
                <div>
                  <h3 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
                    Patterns Spotted
                  </h3>
                  <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    Next-day metric changes comparing days you hit vs. missed a habit.
                  </p>
                </div>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {data.correlations.map((hint) => (
                  <div key={`${hint.habitFieldId}-${hint.metricFieldId}`} className="surface-subtle p-3.5 text-xs">
                    <div className="font-bold" style={{ color: 'var(--text-primary)' }}>
                      {hint.habitLabel} → {hint.metricLabel}
                    </div>
                    <p className="mt-1 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      After <strong style={{ color: 'var(--accent-ink)' }}>Yes</strong> days ({hint.doneSamples}): avg{' '}
                      <span className="tabular-nums font-bold">
                        {formatSigned(hint.doneAvgDelta, 2)} {hint.unit}
                      </span>
                      . After <strong style={{ color: 'var(--danger)' }}>No</strong> days ({hint.missedSamples}): avg{' '}
                      <span className="tabular-nums font-bold">
                        {formatSigned(hint.missedAvgDelta, 2)} {hint.unit}
                      </span>
                      .
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
