import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Download, LogOut, Plus, Trash2, Upload, X } from 'lucide-react';
import { apiRequest } from '../api/client';
import { ThemeSwitcher } from '../components/ThemeSwitcher';
import { useAuth } from '../context/AuthContext';
import { usePlanners } from '../context/PlannerContext';

export function SettingsPage({ onToast }: { onToast: (kind: 'success' | 'error', text: string) => void }) {
  const { user, updateProfile, logout, refreshUser } = useAuth();
  const { refreshPlanners } = usePlanners();
  const [name, setName] = useState(user?.name || '');
  const [timezone, setTimezone] = useState(user?.timezone || 'UTC');
  const [defaultWeight, setDefaultWeight] = useState(user?.default_weight !== null && user?.default_weight !== undefined ? String(user.default_weight) : '');
  const [targetWeight, setTargetWeight] = useState(user?.target_weight !== null && user?.target_weight !== undefined ? String(user.target_weight) : '');
  const [weightUnit, setWeightUnit] = useState<'kg' | 'lb'>(user?.weight_unit || 'kg');
  const [heightCm, setHeightCm] = useState(user?.height_cm !== null && user?.height_cm !== undefined ? String(user.height_cm) : '');
  const [reasons, setReasons] = useState<string[]>(user?.default_reasons || []);
  const [newReason, setNewReason] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const [restoring, setRestoring] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateProfile({
        name: name.trim(),
        timezone: timezone.trim(),
        default_weight: defaultWeight ? Number(defaultWeight) : null,
        target_weight: targetWeight ? Number(targetWeight) : null,
        weight_unit: weightUnit,
        height_cm: heightCm ? Number(heightCm) : null,
        default_reasons: reasons
      });
      onToast('success', 'Profile defaults saved');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Could not save profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const addReasonChip = () => {
    const cleaned = newReason.trim();
    if (!cleaned || reasons.includes(cleaned) || reasons.length >= 12) return;
    setReasons((prev) => [...prev, cleaned]);
    setNewReason('');
  };

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSavingPassword(true);
    try {
      await apiRequest('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword })
      });
      setCurrentPassword('');
      setNewPassword('');
      onToast('success', 'Password updated');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Could not change password.');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleRestoreFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setRestoring(true);
    try {
      const parsed = JSON.parse(await file.text());
      const res = await apiRequest<{ plannersImported: number; logsImported: number }>('/api/backup/import', {
        method: 'POST',
        body: JSON.stringify(parsed)
      });
      await refreshPlanners();
      onToast('success', `Restored ${res.plannersImported} planner(s) and ${res.logsImported} day log(s)`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Could not restore backup file.');
    } finally {
      setRestoring(false);
    }
  };

  const handleDeleteAccount = async (e: FormEvent) => {
    e.preventDefault();
    if (!window.confirm('Permanently delete your account and ALL planners, habits, and logs? This cannot be undone.')) return;
    setDeletingAccount(true);
    try {
      await apiRequest('/api/auth/account', {
        method: 'DELETE',
        body: JSON.stringify({ password: deletePassword })
      });
      await refreshUser();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Could not delete account.');
      setDeletingAccount(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl" style={{ color: 'var(--text-primary)' }}>
            Settings &amp; Profile
          </h1>
          <p className="mt-0.5 text-sm" style={{ color: 'var(--text-secondary)' }}>
            Set defaults once so Healthy pre-fills values and quick notes automatically.
          </p>
        </div>
        <button type="button" onClick={logout} className="btn-secondary text-xs lg:hidden">
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>

      <div className="surface-card flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
        <div>
          <h2 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
            Appearance
          </h2>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            Follow system preference or pick light/dark mode.
          </p>
        </div>
        <ThemeSwitcher />
      </div>

      <form onSubmit={handleSaveProfile} className="surface-card space-y-4 p-4 sm:p-5">
        <h2 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
          Profile &amp; Smart Defaults
        </h2>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Name
            </label>
            <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Timezone
            </label>
            <input
              type="text"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              placeholder="Asia/Kolkata"
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Baseline Weight
            </label>
            <input
              type="number"
              step="0.1"
              value={defaultWeight}
              onChange={(e) => setDefaultWeight(e.target.value)}
              placeholder="e.g. 68.5"
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Goal Weight
            </label>
            <input
              type="number"
              step="0.1"
              value={targetWeight}
              onChange={(e) => setTargetWeight(e.target.value)}
              placeholder="e.g. 64.0"
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Weight Unit
            </label>
            <select value={weightUnit} onChange={(e) => setWeightUnit(e.target.value as 'kg' | 'lb')} className="input-field">
              <option value="kg">Kilograms (kg)</option>
              <option value="lb">Pounds (lb)</option>
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Height (cm, optional)
            </label>
            <input
              type="number"
              step="0.5"
              value={heightCm}
              onChange={(e) => setHeightCm(e.target.value)}
              placeholder="e.g. 175"
              className="input-field"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Quick Note Chips
          </label>
          <div className="mb-2 flex flex-wrap gap-1.5">
            {reasons.map((chip) => (
              <span
                key={chip}
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold"
                style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-primary)' }}
              >
                {chip}
                <button
                  type="button"
                  onClick={() => setReasons((prev) => prev.filter((item) => item !== chip))}
                  className="opacity-60 hover:opacity-100"
                  aria-label={`Remove ${chip}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={newReason}
              onChange={(e) => setNewReason(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addReasonChip();
                }
              }}
              placeholder="Add chip (e.g. Slept late)"
              className="input-field py-2 text-sm"
            />
            <button type="button" onClick={addReasonChip} className="btn-secondary shrink-0 px-3 py-2 text-sm">
              <Plus className="h-4 w-4" />
              Add
            </button>
          </div>
        </div>

        <button type="submit" disabled={savingProfile} className="btn-primary">
          {savingProfile ? 'Saving...' : 'Save Defaults'}
        </button>
      </form>

      <form onSubmit={handlePasswordSubmit} className="surface-card space-y-4 p-4 sm:p-5">
        <h2 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
          Change Password
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Current Password
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="input-field"
              autoComplete="current-password"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              New Password
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="input-field"
              autoComplete="new-password"
            />
          </div>
        </div>
        <button type="submit" disabled={savingPassword} className="btn-secondary">
          {savingPassword ? 'Updating...' : 'Update Password'}
        </button>
      </form>

      <div className="surface-card space-y-4 p-4 sm:p-5">
        <div>
          <h2 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
            Backup &amp; Restore
          </h2>
          <p className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
            Download all planners, fields, and daily logs as a single JSON backup, or restore from a previous export.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href="/api/backup/export" className="btn-secondary no-underline text-sm">
            <Download className="h-4 w-4" />
            Export JSON Backup
          </a>
          <label className="btn-secondary cursor-pointer text-sm">
            <Upload className="h-4 w-4" />
            <span>{restoring ? 'Restoring...' : 'Restore Backup'}</span>
            <input type="file" accept="application/json,.json" disabled={restoring} onChange={handleRestoreFile} className="hidden" />
          </label>
        </div>
      </div>

      <form
        onSubmit={handleDeleteAccount}
        className="surface-card space-y-3 p-4 sm:p-5"
        style={{ borderColor: 'var(--danger)' }}
      >
        <div>
          <h2 className="text-base font-bold" style={{ color: 'var(--danger)' }}>
            Delete Account
          </h2>
          <p className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
            Permanently remove your account, planners, API keys, and logged history. Export a backup first if you want to keep your data.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="password"
            required
            value={deletePassword}
            onChange={(e) => setDeletePassword(e.target.value)}
            placeholder="Confirm with your password"
            className="input-field flex-1"
            autoComplete="current-password"
          />
          <button
            type="submit"
            disabled={deletingAccount || !deletePassword}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white transition disabled:opacity-55"
            style={{ backgroundColor: 'var(--danger)' }}
          >
            <Trash2 className="h-4 w-4" />
            {deletingAccount ? 'Deleting...' : 'Delete Account'}
          </button>
        </div>
      </form>
    </div>
  );
}
