import { useEffect, useRef, useState } from 'react';
import { Download, ExternalLink, X } from 'lucide-react';
import type { Plan, Settings } from '../../../../server/src/daily/model';

interface PdfPreviewModalProps {
  plan: Plan;
  settings: Settings;
  subtitle?: string;
  onClose: () => void;
}

interface PreviewState {
  url: string;
  filename: string;
  pageCount: number;
}

export function PdfPreviewModal({ plan, settings, subtitle, onClose }: PdfPreviewModalProps) {
  const [pdf, setPdf] = useState<PreviewState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeBtnRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus?.();
    };
  }, [onClose]);

  useEffect(() => {
    let active = true;
    let objectUrl = '';

    setLoading(true);
    setError('');
    setPdf(null);

    void import('../../../services/dailyPdf')
      .then(({ createPlanPdf }) => createPlanPdf(plan, settings))
      .then(({ blob, filename, pageCount }) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setPdf({ url: objectUrl, filename, pageCount });
        setLoading(false);
      })
      .catch(err => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Gagal menyiapkan pratinjau PDF.');
        setLoading(false);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [plan, settings, attempt]);

  async function handleDownload() {
    if (!pdf) return;
    const { triggerPdfDownload } = await import('../../../services/dailyPdf');
    triggerPdfDownload(pdf.url, pdf.filename);
  }

  const meta = [
    plan.header.topic.trim() || 'Daily Plan',
    plan.header.subject.trim(),
    pdf ? `${pdf.pageCount} halaman` : '',
  ].filter(Boolean).join(' · ');

  return (
    <div
      className="modal-backdrop dp-pdf-backdrop"
      role="presentation"
      onClick={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="dp-pdf-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dp-pdf-preview-title"
      >
        <div className="dp-pdf-head">
          <div className="dp-pdf-title">
            <h2 id="dp-pdf-preview-title">Pratinjau PDF</h2>
            <p>{subtitle || meta}</p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            className="btn btn-quiet dp-pdf-close"
            onClick={onClose}
            aria-label="Tutup pratinjau PDF"
          >
            <X size={18} aria-hidden />
            <span>Tutup</span>
          </button>
        </div>

        <div className="dp-pdf-body">
          {loading && (
            <div className="dp-pdf-state" role="status">
              <p>Menyiapkan pratinjau PDF...</p>
            </div>
          )}
          {!loading && error && (
            <div className="dp-pdf-state" role="alert">
              <p className="field-error">{error}</p>
              <button
                type="button"
                className="btn btn-quiet"
                onClick={() => setAttempt(prev => prev + 1)}
              >
                Coba lagi
              </button>
            </div>
          )}
          {!loading && !error && pdf && (
            <iframe
              className="dp-pdf-frame"
              src={pdf.url}
              title={`Pratinjau PDF ${pdf.filename}`}
            />
          )}
        </div>

        <div className="dp-pdf-footer">
          <div className="dp-pdf-meta">
            {pdf && <span className="dp-pdf-filename">{pdf.filename}</span>}
          </div>
          <div className="dp-actions">
            {pdf && (
              <a
                className="btn btn-quiet"
                href={pdf.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink size={17} aria-hidden />
                Buka di tab baru
              </a>
            )}
            <button
              type="button"
              className="btn btn-solid"
              disabled={!pdf || loading}
              onClick={() => void handleDownload()}
            >
              <Download size={18} aria-hidden />
              Unduh PDF
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
