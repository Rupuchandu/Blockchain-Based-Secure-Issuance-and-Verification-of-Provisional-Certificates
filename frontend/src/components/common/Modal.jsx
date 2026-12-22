import React from 'react';
import { createPortal } from 'react-dom';

export function Modal({ open, onClose, title, children, maxWidth = 'max-w-lg' }) {
  if (!open) return null;
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div
        className={`animate-toast pointer-events-auto w-full ${maxWidth} bg-white rounded-[22px] border border-[#D6E5E0] shadow-elevated overflow-hidden`}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#D6E5E0]">
          <h3 id="modal-title" className="font-display text-[17px] font-bold text-[#0D2B2C]">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="text-[#5F7A78] hover:text-[#0D2B2C] hover:bg-[#EEF5F2] rounded-xl p-1.5 transition"
          >
            ✕
          </button>
        </div>
        <div className="p-6 max-h-[80vh] overflow-y-auto">{children}</div>
      </div>
    </div>,
    document.body
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  danger = false,
  loading = false,
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-md">
      <div className="text-sm text-[#5F7A78] mb-6">{message}</div>
      <div className="flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={onClose}
          disabled={loading}
          className="pc-btn pc-btn-secondary px-4 py-2 text-sm"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={loading}
          className={`pc-btn px-4 py-2 text-sm disabled:opacity-60 ${
            danger
              ? 'bg-[#FFE6DF] text-[#C2401F] border border-[#FF6B4A]/40 hover:bg-[#FFD4C8]'
              : 'pc-btn-coral'
          }`}
        >
          {loading ? 'Processing...' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
