import { useState, type FormEvent } from 'react';
import { Activity, BarChart3, CheckCircle2, Smartphone } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ThemeSwitcher } from '../components/ThemeSwitcher';

const STARTER_OPTIONS = [
  { key: 'health-cut', label: 'Daily Health', desc: 'Weight, workout, protein & clean eating' },
  { key: 'daily-habits', label: 'Core Habits', desc: 'Sleep, reading, mood & movement' },
  { key: 'study-focus', label: 'Study & Focus', desc: 'Deep work, pages & practice' },
  { key: 'blank', label: 'Blank Slate', desc: 'Add your own habits from scratch' }
];

export function AuthPage() {
  const { login, register, allowRegistration } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [templateKey, setTemplateKey] = useState('health-cut');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const effectiveMode = allowRegistration ? mode : 'login';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (effectiveMode === 'register') {
        await register({ name: name.trim(), email: email.trim(), password, templateKey });
      } else {
        await login(email.trim(), password);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="flex min-h-dvh flex-col px-4 py-6 sm:px-6"
      style={{ backgroundColor: 'var(--bg-canvas)' }}
    >
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div
            className="flex h-9 w-9 items-center justify-center rounded-xl text-white"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <Activity className="h-5 w-5" />
          </div>
          <span className="text-lg font-extrabold tracking-tight" style={{ color: 'var(--text-primary)' }}>
            Healthy
          </span>
        </div>
        <ThemeSwitcher compact />
      </div>

      <div className="mx-auto grid w-full max-w-5xl flex-1 items-center gap-10 py-10 lg:grid-cols-2 lg:gap-16">
        <div className="space-y-6">
          <div
            className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-ink)' }}
          >
            Simple daily habit &amp; progress tracker
          </div>
          <h1
            className="text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl"
            style={{ color: 'var(--text-primary)' }}
          >
            Log your day in seconds. Watch the charts build themselves.
          </h1>
          <p className="max-w-md text-base leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            Ditch clunky spreadsheets. Tap toggles, nudge numbers from your last entry, pause streaks on sick days, and log straight from iPhone Shortcuts.
          </p>

          <div className="grid gap-3 pt-2 sm:grid-cols-3 lg:grid-cols-1">
            {[
              { icon: CheckCircle2, title: 'Zero-effort check-ins', desc: 'Smart pre-fills, one-tap toggles, and quick nudges.' },
              { icon: BarChart3, title: 'Automatic progress charts', desc: 'Rolling averages, goal pace, heatmaps & streak protection.' },
              { icon: Smartphone, title: 'iPhone Shortcuts ready', desc: 'Personal API keys to log weight or habits in one tap.' }
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="flex items-start gap-3">
                  <div
                    className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                    style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                      {item.title}
                    </div>
                    <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                      {item.desc}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="surface-card mx-auto w-full max-w-md p-6 sm:p-8">
          <div className="mb-6">
            <h2 className="text-2xl font-extrabold tracking-tight" style={{ color: 'var(--text-primary)' }}>
              {effectiveMode === 'register' ? 'Create your account' : 'Welcome back'}
            </h2>
            <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
              {effectiveMode === 'register'
                ? 'Start with a ready-made planner and customize anything later.'
                : 'Sign in to continue tracking your habits.'}
            </p>
          </div>

          {allowRegistration && (
            <div
              className="mb-5 grid grid-cols-2 rounded-xl p-1"
              style={{ backgroundColor: 'var(--bg-subtle)' }}
            >
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className="rounded-lg py-2 text-sm font-bold transition"
                style={{
                  backgroundColor: effectiveMode === 'login' ? 'var(--bg-surface)' : 'transparent',
                  color: effectiveMode === 'login' ? 'var(--text-primary)' : 'var(--text-secondary)'
                }}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
                className="rounded-lg py-2 text-sm font-bold transition"
                style={{
                  backgroundColor: effectiveMode === 'register' ? 'var(--bg-surface)' : 'transparent',
                  color: effectiveMode === 'register' ? 'var(--text-primary)' : 'var(--text-secondary)'
                }}
              >
                Create Account
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {effectiveMode === 'register' && (
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                  Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  className="input-field"
                  autoComplete="name"
                />
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="input-field"
                autoComplete="email"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Password
              </label>
              <input
                type="password"
                required
                minLength={effectiveMode === 'register' ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={effectiveMode === 'register' ? 'At least 8 characters' : 'Your password'}
                className="input-field"
                autoComplete={effectiveMode === 'register' ? 'new-password' : 'current-password'}
              />
            </div>

            {effectiveMode === 'register' && (
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                  Starter Planner
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {STARTER_OPTIONS.map((opt) => {
                    const active = templateKey === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setTemplateKey(opt.key)}
                        className="rounded-xl p-2.5 text-left transition"
                        style={{
                          backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                          border: `1.5px solid ${active ? 'var(--accent)' : 'var(--border-hairline)'}`
                        }}
                      >
                        <div className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                          {opt.label}
                        </div>
                        <div className="mt-0.5 text-[10px] leading-snug" style={{ color: 'var(--text-muted)' }}>
                          {opt.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {error && (
              <p
                className="rounded-xl px-3 py-2.5 text-sm font-medium"
                style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
              >
                {error}
              </p>
            )}

            <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
              {submitting ? 'Please wait...' : effectiveMode === 'register' ? 'Get Started' : 'Sign In'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
