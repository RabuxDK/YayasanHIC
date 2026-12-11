import { useEffect, useMemo, useState } from 'react';
import { Eye, FileSpreadsheet, Printer, X } from 'lucide-react';
import {
  GRADE_BAND_LABELS,
  calculateStudentSummary,
  getPeriodLabel,
} from '../services/akhlakLogic';
import { exportAkhlakRecapXlsx } from '../services/akhlakSpreadsheets';
import type {
  AcademicYear,
  AkhlakBootstrap,
  PeriodMode,
} from '../types/akhlak';
import { AkhlakDetailSheet } from './print/AkhlakDetailSheet';
import { AkhlakSummaryChartSheet } from './print/AkhlakSummaryChartSheet';

export type PrintDocumentMode = 'both' | 'chart' | 'detail';

interface PrintCenterViewProps {
  data: AkhlakBootstrap;
  activeYear: AcademicYear | undefined;
  period: PeriodMode;
  onChangePeriod: (p: PeriodMode) => void;
  onTriggerPrint: (studentIds: string[], docMode: PrintDocumentMode) => void;
}

export function PrintCenterView({
  data,
  activeYear,
  period,
  onChangePeriod,
  onTriggerPrint,
}: PrintCenterViewProps) {
  const [classFilter, setClassFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [docMode, setDocMode] = useState<PrintDocumentMode>('both');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [previewStudentId, setPreviewStudentId] = useState<string | null>(null);

  const classesById = useMemo(() => new Map(data.classes.map((c) => [c.id, c])), [data.classes]);
  const usersById = useMemo(() => new Map(data.users.map((u) => [u.id, u])), [data.users]);

  const summaries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return data.students
      .filter((stu) => {
        if (stu.status !== 'active') return false;
        if (classFilter && stu.classId !== classFilter) return false;
        if (q && !stu.fullName.toLowerCase().includes(q) && !stu.nis.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .map((stu) => {
        const cls = classesById.get(stu.classId);
        if (!cls || !activeYear) return null;
        return calculateStudentSummary({
          student: stu,
          classItem: cls,
          academicYearId: activeYear.id,
          nobleValues: data.nobleValues,
          aspects: data.aspects,
          scores: data.scores,
          period,
        });
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  }, [data, activeYear, period, classFilter, searchQuery, classesById]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && previewStudentId) {
        setPreviewStudentId(null);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [previewStudentId]);

  const allVisibleSelected =
    summaries.length > 0 && summaries.every((s) => selectedIds.has(s.student.id));

  function toggleSelectAll() {
    if (allVisibleSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(summaries.map((s) => s.student.id)));
    }
  }

  function toggleOne(studentId: string) {
    setSelectedIds((prev) => {
      const copy = new Set(prev);
      if (copy.has(studentId)) copy.delete(studentId);
      else copy.add(studentId);
      return copy;
    });
  }

  function handleExportExcel() {
    const targetSummaries =
      selectedIds.size > 0
        ? summaries.filter((s) => selectedIds.has(s.student.id))
        : summaries;
    const classLabel = classFilter
      ? (classesById.get(classFilter)?.name ?? 'Kelas')
      : 'Semua Kelas';
    exportAkhlakRecapXlsx({
      settings: data.settings,
      academicYear: activeYear,
      period,
      classFilterLabel: classLabel,
      summaries: targetSummaries,
      classesById,
    });
  }

  const previewSummary = summaries.find((s) => s.student.id === previewStudentId) ?? null;
  const previewFac1 = previewSummary
    ? (usersById.get(previewSummary.classItem.facilitator1Id)?.fullName ?? '-')
    : '';
  const previewFac2 = previewSummary?.classItem.facilitator2Id
    ? (usersById.get(previewSummary.classItem.facilitator2Id)?.fullName ?? null)
    : null;

  const selectedVisibleIds = summaries
    .filter((s) => selectedIds.has(s.student.id))
    .map((s) => s.student.id);

  return (
    <div className="ak-stack">
      <section className="ak-surface ak-stack-sm">
        <div className="ak-row-between">
          <div>
            <h2>Cetak Rapor Akhlak & Grafik Pencapaian</h2>
            <p className="ak-muted">
              Pilih siswa, periode penilaian, dan jenis lembar cetak. Format A4 Portrait presisi siap simpan ke PDF.
            </p>
          </div>
          <div className="ak-row">
            <button
              type="button"
              className="ak-btn"
              disabled={summaries.length === 0}
              onClick={handleExportExcel}
            >
              <FileSpreadsheet size={16} />
              Unduh rekap Excel
            </button>
            <button
              type="button"
              className="ak-btn ak-btn-primary"
              disabled={selectedVisibleIds.length === 0}
              onClick={() => onTriggerPrint(selectedVisibleIds, docMode)}
            >
              <Printer size={16} />
              Cetak terpilih ({selectedVisibleIds.length})
            </button>
          </div>
        </div>

        <div className="ak-grid-4">
          <label className="ak-label">
            Periode rapor
            <select
              className="ak-select"
              value={period}
              onChange={(e) => onChangePeriod(e.target.value as PeriodMode)}
            >
              <option value="sem1">Semester 1 (Juli s.d. Desember)</option>
              <option value="sem2">Semester 2 (Januari s.d. Juni)</option>
              <option value="year">1 Tahun Ajaran (Juli s.d. Juni)</option>
            </select>
          </label>
          <label className="ak-label">
            Jenis lembar cetak
            <select
              className="ak-select"
              value={docMode}
              onChange={(e) => setDocMode(e.target.value as PrintDocumentMode)}
            >
              <option value="both">Lengkap (Rapor Akhlak + Grafik 13 Batang)</option>
              <option value="chart">Grafik Pencapaian Saja (1 Halaman A4)</option>
              <option value="detail">Detail Rapor Akhlak Saja (Dot-plot Bulanan)</option>
            </select>
          </label>
          <label className="ak-label">
            Filter kelas
            <select
              className="ak-select"
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
            >
              <option value="">Semua kelas ({data.classes.length})</option>
              {data.classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name} ({GRADE_BAND_LABELS[cls.gradeBand]})
                </option>
              ))}
            </select>
          </label>
          <label className="ak-label">
            Cari nama atau NIS
            <input
              className="ak-input"
              placeholder="Ketik nama siswa..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </label>
        </div>
      </section>

      <section className="ak-surface ak-stack-sm">
        <div className="ak-table-wrap">
          <table className="ak-table">
            <thead>
              <tr>
                <th style={{ width: '48px', textAlign: 'center' }}>
                  <input
                    type="checkbox"
                    aria-label="Pilih semua siswa"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAll}
                    style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                  />
                </th>
                <th>NIS</th>
                <th>Nama Siswa</th>
                <th>Kelas</th>
                <th>Kelengkapan Input</th>
                <th>Rata-rata 13 Nilai</th>
                <th>Tindakan</th>
              </tr>
            </thead>
            <tbody>
              {summaries.length === 0 ? (
                <tr>
                  <td colSpan={7} className="ak-muted">
                    Tidak ada siswa yang sesuai dengan filter.
                  </td>
                </tr>
              ) : (
                summaries.map((sum) => (
                  <tr key={sum.student.id}>
                    <td style={{ textAlign: 'center' }}>
                      <input
                        type="checkbox"
                        aria-label={`Pilih ${sum.student.fullName}`}
                        checked={selectedIds.has(sum.student.id)}
                        onChange={() => toggleOne(sum.student.id)}
                        style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                      />
                    </td>
                    <td>{sum.student.nis}</td>
                    <td>
                      <strong>{sum.student.fullName}</strong>
                    </td>
                    <td>
                      {sum.classItem.name}{' '}
                      <span className="ak-muted">({GRADE_BAND_LABELS[sum.classItem.gradeBand]})</span>
                    </td>
                    <td>
                      <span
                        className={`ak-badge ${
                          sum.completionPercent >= 80
                            ? 'ak-badge-success'
                            : sum.completionPercent > 0
                              ? 'ak-badge-warning'
                              : 'ak-badge-muted'
                        }`}
                      >
                        {sum.completionPercent}% ({sum.totalFilled}/{sum.totalSlots})
                      </span>
                    </td>
                    <td>
                      {sum.averagePercent !== null ? (
                        <strong>{sum.averagePercent}%</strong>
                      ) : (
                        <span className="ak-muted">Belum dinilai</span>
                      )}
                    </td>
                    <td>
                      <div className="ak-row">
                        <button
                          type="button"
                          className="ak-btn ak-btn-sm"
                          onClick={() => setPreviewStudentId(sum.student.id)}
                        >
                          <Eye size={15} />
                          Pratinjau
                        </button>
                        <button
                          type="button"
                          className="ak-btn ak-btn-sm ak-btn-primary"
                          onClick={() => onTriggerPrint([sum.student.id], docMode)}
                        >
                          <Printer size={15} />
                          Cetak PDF
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal Pratinjau A4 */}
      {previewSummary && (
        <div
          className="ak-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={`Pratinjau Rapor Akhlak ${previewSummary.student.fullName}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewStudentId(null);
          }}
        >
          <div className="ak-modal-box">
            <div className="ak-modal-head">
              <div>
                <strong>Pratinjau Cetak A4: {previewSummary.student.fullName}</strong>
                <div className="ak-muted">
                  {previewSummary.classItem.name} | {getPeriodLabel(period)}
                </div>
              </div>
              <div className="ak-row">
                <button
                  type="button"
                  className="ak-btn ak-btn-primary"
                  onClick={() => onTriggerPrint([previewSummary.student.id], docMode)}
                >
                  <Printer size={16} />
                  Cetak / Simpan PDF
                </button>
                <button
                  type="button"
                  className="ak-btn"
                  onClick={() => setPreviewStudentId(null)}
                >
                  <X size={16} />
                  Tutup
                </button>
              </div>
            </div>
            <div className="ak-modal-body">
              {(docMode === 'both' || docMode === 'chart') && (
                <div className="ak-preview-scale">
                  <AkhlakSummaryChartSheet
                    summary={previewSummary}
                    settings={data.settings}
                    academicYear={activeYear}
                    period={period}
                    facilitator1Name={previewFac1}
                    facilitator2Name={previewFac2}
                  />
                </div>
              )}
              {(docMode === 'both' || docMode === 'detail') && (
                <div className="ak-preview-scale ak-stack">
                  <AkhlakDetailSheet
                    student={previewSummary.student}
                    classItem={previewSummary.classItem}
                    settings={data.settings}
                    academicYear={activeYear}
                    nobleValues={data.nobleValues}
                    aspects={data.aspects}
                    scores={data.scores}
                    period={period}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
