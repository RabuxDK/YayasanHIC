import { useState } from 'react';
import { Database, Download, FileSpreadsheet } from 'lucide-react';
import { akhlakApi } from '../services/akhlakApi';
import { calculateStudentSummary } from '../services/akhlakLogic';
import { exportAkhlakRecapXlsx } from '../services/akhlakSpreadsheets';
import type { AcademicYear, AkhlakBootstrap, PeriodMode } from '../types/akhlak';

interface BackupViewProps {
  data: AkhlakBootstrap;
  activeYear: AcademicYear | undefined;
  period: PeriodMode;
}

export function BackupView({ data, activeYear, period }: BackupViewProps) {
  const [downloadingJson, setDownloadingJson] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function handleDownloadJson() {
    setError('');
    setMessage('');
    setDownloadingJson(true);
    try {
      const snapshot = await akhlakApi.fetchBackup();
      const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
        type: 'application/json;charset=utf-8;',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const stamp = new Date().toISOString().slice(0, 10);
      link.href = url;
      link.download = `backup-rapor-akhlak-${stamp}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage('Berkas cadangan penuh JSON berhasil diunduh.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengunduh cadangan.');
    } finally {
      setDownloadingJson(false);
    }
  }

  function handleExportAllExcel() {
    setError('');
    setMessage('');
    if (!activeYear) {
      setError('Belum ada tahun ajaran aktif.');
      return;
    }
    const classesById = new Map(data.classes.map((c) => [c.id, c]));
    const summaries = data.students
      .filter((s) => s.status === 'active')
      .map((student) => {
        const cls = classesById.get(student.classId);
        if (!cls) return null;
        return calculateStudentSummary({
          student,
          classItem: cls,
          academicYearId: activeYear.id,
          nobleValues: data.nobleValues,
          aspects: data.aspects,
          scores: data.scores,
          period,
        });
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    if (summaries.length === 0) {
      setError('Belum ada data siswa aktif untuk diekspor.');
      return;
    }

    exportAkhlakRecapXlsx({
      settings: data.settings,
      academicYear: activeYear,
      period,
      classFilterLabel: 'Semua Kelas',
      summaries,
      classesById,
    });
    setMessage('Rekap capaian 13 Nilai Mulia berhasil diekspor ke Excel.');
  }

  return (
    <div className="ak-stack">
      {message && (
        <div className="ak-alert ak-alert-success" role="status">
          {message}
        </div>
      )}
      {error && (
        <div className="ak-alert ak-alert-error" role="alert">
          {error}
        </div>
      )}

      <div className="ak-grid-2">
        <section className="ak-surface ak-stack-sm">
          <div className="ak-row">
            <Database size={20} />
            <h2>Cadangan Penuh (JSON)</h2>
          </div>
          <p className="ak-muted">
            Mengunduh seluruh data lembaga, tahun ajaran, kelas, siswa, 13 Nilai Mulia, aspek indikator, dan seluruh riwayat penilaian bulanan dalam 1 berkas arsip JSON.
          </p>
          <div className="ak-row">
            <button
              type="button"
              className="ak-btn ak-btn-primary"
              disabled={downloadingJson}
              onClick={handleDownloadJson}
            >
              <Download size={16} />
              {downloadingJson ? 'Menyiapkan cadangan...' : 'Unduh backup JSON'}
            </button>
          </div>
        </section>

        <section className="ak-surface ak-stack-sm">
          <div className="ak-row">
            <FileSpreadsheet size={20} />
            <h2>Rekap Seluruh Kelas (Excel)</h2>
          </div>
          <p className="ak-muted">
            Mengekspor tabel persentase 13 Nilai Mulia untuk seluruh siswa aktif pada tahun ajaran dan periode yang sedang dipilih.
          </p>
          <div className="ak-row">
            <button
              type="button"
              className="ak-btn ak-btn-primary"
              onClick={handleExportAllExcel}
            >
              <FileSpreadsheet size={16} />
              Unduh rekap Excel (.xlsx)
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
