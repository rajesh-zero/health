import { CheckCircle2, AlertCircle, Undo2, X } from 'lucide-react';

export interface ToastMessage {
  id: number;
  kind: 'success' | 'error';
  text: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function Toast({ toast, onDismiss }: { toast: ToastMessage | null; onDismiss: () => void }) {
  if (!toast) return null;
  const isError = toast.kind === 'error';

  return (
    <div
      className="fixed left-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 lg:bottom-6 lg:left-auto lg:right-6 lg:translate-x-0"
      style={{ bottom: 'calc(5.25rem + env(safe-area-inset-bottom))' }}
    >
      <div
        className="flex items-center gap-2.5 rounded-xl px-4 py-3 text-sm font-medium shadow-lg"
        style={{
          backgroundColor: isError ? 'var(--danger-soft)' : 'var(--accent-soft)',
          color: isError ? 'var(--danger)' : 'var(--accent-ink)',
          border: `1px solid ${isError ? 'var(--danger)' : 'var(--accent)'}`
        }}
        role="status"
      >
        {isError ? <AlertCircle className="h-4 w-4 shrink-0" /> : <CheckCircle2 className="h-4 w-4 shrink-0" />}
        <span className="flex-1">{toast.text}</span>
        {toast.actionLabel && toast.onAction && (
          <button
            type="button"
            onClick={() => {
              const fn = toast.onAction;
              onDismiss();
              fn?.();
            }}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold transition hover:opacity-85"
            style={{
              backgroundColor: 'var(--bg-surface)',
              color: isError ? 'var(--danger)' : 'var(--accent-ink)',
              border: '1px solid currentColor'
            }}
          >
            <Undo2 className="h-3 w-3" />
            {toast.actionLabel}
          </button>
        )}
        <button type="button" onClick={onDismiss} className="opacity-70 hover:opacity-100" aria-label="Dismiss">
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
