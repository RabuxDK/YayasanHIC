import { useEffect, useState } from 'react';

const stages = [
  { until: 22, detail: 'Membaca identitas materi, kelas, dan alokasi waktu...' },
  { until: 50, detail: 'Menyusun tujuan pembelajaran, manfaat, dan pertanyaan pemantik...' },
  { until: 78, detail: 'Merancang langkah kegiatan inti sesuai durasi pertemuan...' },
  { until: 99, detail: 'Melengkapi rubrik penilaian, refleksi, dan bahan ajar...' },
];

function computeProgress(elapsedSec: number): number {
  // Smooth asymptotic curve: reaches ~55% at 10s, ~78% at 20s, caps at 92% until API resolves.
  const raw = 92 * (1 - Math.exp(-elapsedSec / 11));
  return Math.min(92, Math.max(4, Math.round(raw)));
}

export function GenerateProgress({ done = false }: { done?: boolean }) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      setElapsed((Date.now() - startedAt) / 1000);
    }, 250);
    return () => window.clearInterval(timer);
  }, []);

  const percent = done ? 100 : computeProgress(elapsed);
  const stage = done
    ? 'Selesai. Menyiapkan pratinjau PDF...'
    : (stages.find(item => percent <= item.until) ?? stages[stages.length - 1]).detail;
  const seconds = Math.floor(elapsed);

  return (
    <div className="dp-progress-card dp-status" role="status" aria-live="polite">
      <div className="dp-progress-head">
        <div className="dp-progress-copy">
          <strong>AI sedang menyusun kegiatan dan rubrik.</strong>
          <p>{stage}</p>
        </div>
        <div className="dp-progress-nums">
          <strong>{percent}%</strong>
          <span>{seconds} dtk</span>
        </div>
      </div>
      <div
        className="dp-progress-track"
        role="progressbar"
        aria-label="Proses penyusunan Daily Plan oleh AI"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <div
          className="dp-progress-fill"
          data-done={done ? 'true' : undefined}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
