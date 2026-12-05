import React, { useEffect } from 'react';

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  titleId?: string;
  widthClass?: string;
  header: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

export const Drawer: React.FC<DrawerProps> = ({
  open,
  onClose,
  titleId = 'drawer-title',
  widthClass = 'sm:w-[600px]',
  header,
  footer,
  children,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <>
      <div
        aria-label="Close drawer"
        onClick={onClose}
        className="fixed inset-0 bg-deep-forest-navy/40 z-40 no-print"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`fixed inset-y-0 right-0 z-50 w-full ${widthClass} h-screen max-h-screen overflow-hidden bg-light-surface border-l border-light-outline shadow-lg flex flex-col print-only-root`}
      >
        <header className="px-6 py-4 border-b border-light-outline bg-light-surface-variant flex flex-col gap-3 shrink-0">
          {header}
        </header>
        <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-6">{children}</div>
        {footer && (
          <footer className="px-6 py-3.5 border-t border-light-outline bg-light-surface-variant flex items-center justify-between gap-3 shrink-0 no-print">
            {footer}
          </footer>
        )}
      </aside>
    </>
  );
};
