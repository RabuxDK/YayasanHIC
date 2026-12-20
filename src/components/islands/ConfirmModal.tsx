import { useEffect, useRef } from 'react';
import { AlertTriangle, X } from 'lucide-react';

export interface ConfirmDialogOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'default' | 'danger';
}

interface ConfirmModalProps extends ConfirmDialogOptions {
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  title,
  message,
  confirmLabel = 'Lanjutkan',
  cancelLabel = 'Batal',
  tone = 'default',
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    cancelBtnRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCancel();
      }
    };
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus?.();
    };
  }, [onCancel]);

  return (
    <div
      className="modal-backdrop dp-confirm-backdrop"
      role="presentation"
      onClick={event => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <div
        className="dp-confirm-modal"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="dp-confirm-title"
        aria-describedby="dp-confirm-desc"
      >
        <div className="dp-confirm-head">
          <div className="dp-confirm-icon" data-tone={tone} aria-hidden="true">
            <AlertTriangle size={20} />
          </div>
          <div className="dp-confirm-copy">
            <h2 id="dp-confirm-title">{title}</h2>
            <p id="dp-confirm-desc">{message}</p>
          </div>
          <button
            type="button"
            className="dp-confirm-close"
            onClick={onCancel}
            aria-label="Tutup dialog konfirmasi"
          >
            <X size={18} aria-hidden />
          </button>
        </div>

        <div className="dp-confirm-actions">
          <button
            ref={cancelBtnRef}
            type="button"
            className="btn btn-quiet"
            onClick={onCancel}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={tone === 'danger' ? 'btn dp-btn-danger' : 'btn btn-solid'}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
