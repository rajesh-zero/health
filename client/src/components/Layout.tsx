import type { ReactNode } from 'react';
import {
  Activity,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Code2,
  FolderKanban,
  LogOut,
  Plus,
  Settings,
  Table2
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePlanners } from '../context/PlannerContext';
import { ThemeSwitcher } from './ThemeSwitcher';

export type NavTab = 'today' | 'calendar' | 'insights' | 'history' | 'planners' | 'shortcuts' | 'settings';

const PRIMARY_NAV: { id: NavTab; label: string; icon: typeof CheckCircle2 }[] = [
  { id: 'today', label: 'Today', icon: CheckCircle2 },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'insights', label: 'Insights', icon: BarChart3 },
  { id: 'history', label: 'History', icon: Table2 },
  { id: 'planners', label: 'Planners', icon: FolderKanban }
];

const SECONDARY_NAV: { id: NavTab; label: string; icon: typeof Code2 }[] = [
  { id: 'shortcuts', label: 'API', icon: Code2 },
  { id: 'settings', label: 'Settings', icon: Settings }
];

interface LayoutProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onNewPlanner: () => void;
  children: ReactNode;
}

export function Layout({ activeTab, onSelectTab, onNewPlanner, children }: LayoutProps) {
  const { user, logout } = useAuth();
  const { planners, activePlanner, setActivePlannerId } = usePlanners();

  return (
    <div className="flex min-h-dvh w-full" style={{ backgroundColor: 'var(--bg-canvas)' }}>
      <aside
        className="hidden w-64 shrink-0 flex-col justify-between border-r p-4 lg:flex"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
      >
        <div className="space-y-6">
          <div className="flex items-center gap-2.5 px-2 pt-1">
            <div
              className="flex h-9 w-9 items-center justify-center rounded-xl text-white"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <div className="text-base font-extrabold tracking-tight" style={{ color: 'var(--text-primary)' }}>
                Healthy
              </div>
              <div className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                Daily Habit Planner
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between px-2">
              <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Planner
              </span>
              <button
                type="button"
                onClick={onNewPlanner}
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold transition hover:opacity-80"
                style={{ color: 'var(--accent-ink)' }}
              >
                <Plus className="h-3 w-3" />
                New
              </button>
            </div>
            <div>
              <select
                value={activePlanner?.id ?? ''}
                onChange={(e) => setActivePlannerId(Number(e.target.value))}
                className="input-field text-sm font-semibold"
                aria-label="Select active planner"
              >
                {planners.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <nav className="space-y-1" aria-label="Main navigation">
            {PRIMARY_NAV.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                    color: active ? 'var(--accent-ink)' : 'var(--text-secondary)'
                  }}
                >
                  <Icon className="h-4.5 w-4.5 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}

            <div className="my-3 border-t" style={{ borderColor: 'var(--border-hairline)' }} />

            {SECONDARY_NAV.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                    color: active ? 'var(--accent-ink)' : 'var(--text-secondary)'
                  }}
                >
                  <Icon className="h-4.5 w-4.5 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 border-t pt-4" style={{ borderColor: 'var(--border-hairline)' }}>
          <ThemeSwitcher />
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="min-w-0">
              <div className="truncate text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                {user?.name}
              </div>
              <div className="truncate text-xs" style={{ color: 'var(--text-muted)' }}>
                {user?.email}
              </div>
            </div>
            <button
              type="button"
              onClick={logout}
              className="rounded-lg p-2 transition hover:opacity-80"
              style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-secondary)' }}
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header
          className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b px-4 py-3 backdrop-blur-md lg:hidden"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--bg-surface) 88%, transparent)',
            borderColor: 'var(--border-hairline)'
          }}
        >
          <div className="flex min-w-0 items-center gap-2">
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Activity className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <select
                value={activePlanner?.id ?? ''}
                onChange={(e) => setActivePlannerId(Number(e.target.value))}
                className="bg-transparent text-sm font-bold outline-none"
                style={{ color: 'var(--text-primary)' }}
                aria-label="Switch planner"
              >
                {planners.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSelectTab('shortcuts')}
              className="rounded-lg p-2"
              style={{
                backgroundColor: activeTab === 'shortcuts' ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                color: activeTab === 'shortcuts' ? 'var(--accent-ink)' : 'var(--text-secondary)'
              }}
              aria-label="API"
            >
              <Code2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('settings')}
              className="rounded-lg p-2"
              style={{
                backgroundColor: activeTab === 'settings' ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                color: activeTab === 'settings' ? 'var(--accent-ink)' : 'var(--text-secondary)'
              }}
              aria-label="Settings"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-4xl flex-1 px-4 pb-24 pt-5 sm:px-6 lg:pb-12 lg:pt-8">{children}</main>

        <nav
          className="pb-safe fixed bottom-0 left-0 right-0 z-30 grid grid-cols-5 border-t px-1 pt-2 backdrop-blur-md lg:hidden"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--bg-surface) 92%, transparent)',
            borderColor: 'var(--border-hairline)'
          }}
          aria-label="Mobile navigation"
        >
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className="flex flex-col items-center gap-1 rounded-xl py-1.5 text-[10px] font-semibold transition"
                style={{ color: active ? 'var(--accent)' : 'var(--text-muted)' }}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
