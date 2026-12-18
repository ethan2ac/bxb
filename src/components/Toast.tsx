import { createPortal } from 'react-dom';
import { X, CheckCircle, AlertCircle, Info } from 'lucide-react';
import { useUiStore } from '../store/ui';

const icons = {
  success: CheckCircle,
  error: AlertCircle,
  info: Info,
};

const iconColor = {
  success: 'text-accent',
  error: 'text-danger',
  info: 'text-muted',
};

export function ToastContainer() {
  const { toasts, removeToast } = useUiStore();

  if (toasts.length === 0) return null;

  // On document.body so it still reads out and can be dismissed over a pop-up.
  return createPortal(
    // Above the phone tab bar on mobile; bottom-right on desktop.
    <div className="fixed inset-x-4 bottom-24 z-toast flex flex-col items-center gap-2 lg:inset-x-auto lg:bottom-6 lg:right-6 lg:items-end">
      {toasts.map((toast) => {
        const Icon = icons[toast.type];
        return (
          <div
            key={toast.id}
            role={toast.type === 'error' ? 'alert' : 'status'}
            className="flex w-full max-w-sm items-center gap-3 rounded-card bg-surface py-2 pl-4 pr-2 text-ink shadow-overlay"
          >
            <Icon className={`h-5 w-5 flex-none ${iconColor[toast.type]}`} />
            <span className="min-w-0 flex-1 text-sm font-medium">{toast.message}</span>
            <button type="button" onClick={() => removeToast(toast.id)} className="btn btn-icon" aria-label="Dismiss">
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>,
    document.body,
  );
}
