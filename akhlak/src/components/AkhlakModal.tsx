import { useEffect, type ReactNode } from 'react';
import { Trash2, X } from 'lucide-react';

interface AkhlakModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  size?: 'sm' | 'md';
  children: ReactNode;
}

export function AkhlakModal({
  open,
  title,
  subtitle,
  onClose,
  size = 'sm',
  children,
}: AkhlakModalProps) {
  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="ak-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`ak-modal-box ${size === 'sm' ? 'ak-modal-box-sm' : 'ak-modal-box-md'}`}>
        <div className="ak-modal-head">
          <div>
            <strong>{title}</strong>
            {subtitle && <div className="ak-muted">{subtitle}</div>}
          </div>
          <button
            type="button"
            className="ak-btn ak-btn-sm"
            aria-label="Tutup dialog"
            onClick={onClose}
          >
            <X size={16} />
            Tutup
          </button>
        </div>
        <div className="ak-modal-form-body">{children}</div>
      </div>
    </div>
  );
}

interface ConfirmDeleteModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  busy?: boolean;
  error?: string;
  onClose: () => void;
  onConfirm: () => void;
}

export function ConfirmDeleteModal({
  open,
  title,
  description,
  confirmLabel = 'Ya, hapus',
  busy = false,
  error,
  onClose,
  onConfirm,
}: ConfirmDeleteModalProps) {
  return (
    <AkhlakModal open={open} title={title} onClose={onClose} size="sm">
      <div className="ak-stack-sm">
        <p>{description}</p>
        {error && (
          <div className="ak-alert ak-alert-error" role="alert">
            {error}
          </div>
        )}
        <div className="ak-row" style={{ justifyContent: 'flex-end', marginTop: '8px' }}>
          <button type="button" className="ak-btn" onClick={onClose} disabled={busy}>
            Batal
          </button>
          <button
            type="button"
            className="ak-btn ak-btn-danger"
            onClick={onConfirm}
            disabled={busy}
          >
            <Trash2 size={16} />
            {busy ? 'Menghapus...' : confirmLabel}
          </button>
        </div>
      </div>
    </AkhlakModal>
  );
}
