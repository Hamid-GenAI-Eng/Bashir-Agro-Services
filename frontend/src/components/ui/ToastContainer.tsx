import React from 'react';
import { useToast } from '@/contexts/ToastContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useToast();

  if (!toasts.length) return null;

  return (
    <div
      aria-live="polite"
      className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] flex flex-col items-center gap-2 pointer-events-none no-print"
    >
      {toasts.map((toast) => {
        const iconName =
          toast.type === 'success' ? 'check_circle' : toast.type === 'error' ? 'error' : 'info';
        const iconColor =
          toast.type === 'success'
            ? 'text-agriculture-green'
            : toast.type === 'error'
              ? 'text-error'
              : 'text-[#58D5E5]';
        const borderClass =
          toast.type === 'success'
            ? 'border-l-4 border-l-agriculture-green'
            : toast.type === 'error'
              ? 'border-l-4 border-l-error'
              : 'border-l-4 border-l-primary-teal';

        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex items-center gap-2.5 px-4 py-2.5 rounded-[10px] bg-deep-forest-navy text-white text-[13px] font-medium border border-white/15 shadow-lg animate-toast-in ${borderClass}`}
          >
            <span className={`material-symbols-outlined text-[18px] ${iconColor}`}>{iconName}</span>
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="ml-1 text-light-sidebar-muted hover:text-white cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">close</span>
            </button>
          </div>
        );
      })}
    </div>
  );
};
