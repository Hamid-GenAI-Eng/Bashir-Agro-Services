import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Modal } from '@/components/ui/Modal';

interface PrintPreviewModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  pageFormat: 'thermal' | 'a4';
  children: React.ReactNode;
}

export const PrintPreviewModal: React.FC<PrintPreviewModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  pageFormat,
  children,
}) => {
  useEffect(() => {
    if (!open) return;
    document.body.classList.add('has-print-portal');
    return () => {
      document.body.classList.remove('has-print-portal');
    };
  }, [open]);

  const handlePrint = () => {
    window.print();
  };

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title={title}
        subtitle={subtitle}
        maxWidthClass={pageFormat === 'thermal' ? 'max-w-[440px]' : 'max-w-[860px]'}
        footer={
          <>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant font-label text-label-lg cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 font-label text-label-lg cursor-pointer inline-flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[16px]">print</span>
              <span>{pageFormat === 'thermal' ? 'Print 80mm Receipt' : 'Print A4 Statement'}</span>
            </button>
          </>
        }
      >
        <div className="flex justify-center overflow-x-auto py-1">{children}</div>
      </Modal>

      {open &&
        createPortal(
          <div id="print-sheet-portal" className="hidden">
            <style>{
              pageFormat === 'thermal'
                ? '@page { size: 80mm auto; margin: 3mm; }'
                : '@page { size: A4 portrait; margin: 8mm; }'
            }</style>
            {children}
          </div>,
          document.body,
        )}
    </>
  );
};
