import { Flame } from 'lucide-react';
import type { HabitInsight } from '../../types/healthy';

export function CompletionBarChart({ habits }: { habits: HabitInsight[] }) {
  if (habits.length === 0) return null;

  return (
    <div className="surface-card p-4 sm:p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
            Habit Completion &amp; Streaks
          </h3>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            Sick, rest, and travel days pause streaks and don't hurt your score.
          </p>
        </div>
      </div>

      <div className="space-y-4">
        {habits.map((habit) => {
          const pct = habit.completionRate ?? 0;
          return (
            <div key={habit.fieldId} className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <div className="flex items-center gap-2">
                  <span className="font-bold" style={{ color: 'var(--text-primary)' }}>
                    {habit.label}
                  </span>
                  {habit.currentStreak > 0 && (
                    <span
                      className="tabular-nums inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-bold"
                      style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-ink)' }}
                    >
                      <Flame className="h-3 w-3" />
                      {habit.currentStreak}d
                    </span>
                  )}
                </div>
                <div className="tabular-nums flex items-center gap-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
                  <span>
                    {habit.doneCount} yes / {habit.missedCount} no
                    {habit.pausedCount > 0 ? ` · ${habit.pausedCount} paused` : ''}
                  </span>
                  <span className="font-extrabold" style={{ color: 'var(--text-primary)' }}>
                    {habit.completionRate !== null ? `${habit.completionRate}%` : '—'}
                  </span>
                </div>
              </div>

              <div
                className="h-2.5 w-full overflow-hidden rounded-full"
                style={{ backgroundColor: 'var(--bg-subtle)' }}
              >
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.min(100, Math.max(0, pct))}%`,
                    backgroundColor: pct >= 75 ? 'var(--accent)' : pct >= 45 ? 'var(--amber)' : 'var(--danger)'
                  }}
                />
              </div>

              <div className="tabular-nums flex justify-between text-[11px]" style={{ color: 'var(--text-muted)' }}>
                <span>
                  This week: {habit.weekly.doneCount}/{habit.weekly.target} days
                </span>
                <span>Best streak: {habit.bestStreak}d</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
