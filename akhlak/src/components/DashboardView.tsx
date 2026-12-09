import { ArrowRight, BookOpen, CheckCircle2, ClipboardCheck, Printer, Users } from 'lucide-react';
import type {
  AcademicYear,
  AkhlakBootstrap,
  PeriodMode,
} from '../types/akhlak';
import {
  calculateStudentSummary,
  getPeriodLabel,
} from '../services/akhlakLogic';

interface DashboardViewProps {
  data: AkhlakBootstrap;
  activeYear: AcademicYear | undefined;
  period: PeriodMode;
  onNavigate: (tab: string) => void;
}

export function DashboardView({
  data,
  activeYear,
  period,
  onNavigate,
}: DashboardViewProps) {
  const activeStudents = data.students.filter((s) => s.status === 'active');
  const classesById = new Map(data.classes.map((c) => [c.id, c]));
  const activeValues = data.nobleValues
    .filter((nv) => nv.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const activeAspects = data.aspects.filter((a) => a.isActive);

  const summaries = activeStudents
    .map((student) => {
      const cls = classesById.get(student.classId);
      if (!cls || !activeYear) return null;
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

  const totalFilled = summaries.reduce((acc, s) => acc + s.totalFilled, 0);
  const totalSlots = summaries.reduce((acc, s) => acc + s.totalSlots, 0);
  const overallCompletion = totalSlots > 0 ? Math.round((totalFilled / totalSlots) * 100) : 0;

  const valueAggregates = activeValues.map((nv) => {
    let pctSum = 0;
    let pctCount = 0;
    for (const s of summaries) {
      const found = s.items.find((it) => it.nobleValue.id === nv.id);
      if (found && found.percent !== null) {
        pctSum += found.percent;
        pctCount += 1;
      }
    }
    const aspectCount = activeAspects.filter((a) => a.nobleValueId === nv.id).length;
    return {
      nobleValue: nv,
      aspectCount,
      avgPercent: pctCount > 0 ? Math.round(pctSum / pctCount) : null,
      assessedStudents: pctCount,
    };
  });

  return (
    <div className="ak-stack">
      <div className="ak-grid-4">
        <div className="ak-kpi">
          <div className="ak-kpi-label">
            <span>Siswa aktif</span>
            <Users size={16} />
          </div>
          <div className="ak-kpi-value">{activeStudents.length}</div>
          <span className="ak-muted">Dalam {data.classes.length} kelas terpantau</span>
        </div>

        <div className="ak-kpi">
          <div className="ak-kpi-label">
            <span>Nilai mulia</span>
            <BookOpen size={16} />
          </div>
          <div className="ak-kpi-value">{activeValues.length}</div>
          <span className="ak-muted">{activeAspects.length} aspek indikator aktif</span>
        </div>

        <div className="ak-kpi">
          <div className="ak-kpi-label">
            <span>Kelengkapan input</span>
            <CheckCircle2 size={16} />
          </div>
          <div className="ak-kpi-value">{overallCompletion}%</div>
          <span className="ak-muted">
            {totalFilled} dari {totalSlots} sel bulan terisi
          </span>
        </div>

        <div className="ak-kpi">
          <div className="ak-kpi-label">
            <span>Periode aktif</span>
            <ClipboardCheck size={16} />
          </div>
          <div className="ak-kpi-value">{activeYear?.name ?? '-'}</div>
          <span className="ak-muted">{getPeriodLabel(period)}</span>
        </div>
      </div>

      <section className="ak-surface ak-stack-sm">
        <div className="ak-row-between">
          <div>
            <h2>Progres Pengisian Rapor Akhlak</h2>
            <p className="ak-muted">
              Ringkasan progres penilaian bulanan seluruh siswa pada {getPeriodLabel(period)}.
            </p>
          </div>
          <div className="ak-row">
            <button
              type="button"
              className="ak-btn ak-btn-primary"
              onClick={() => onNavigate('grading')}
            >
              <ClipboardCheck size={16} />
              Input nilai bulanan
            </button>
            <button
              type="button"
              className="ak-btn"
              onClick={() => onNavigate('print')}
            >
              <Printer size={16} />
              Cetak rapor & grafik
            </button>
          </div>
        </div>

        <div className="ak-progress-track" aria-label={`Kelengkapan ${overallCompletion}%`}>
          <div className="ak-progress-fill" style={{ width: `${overallCompletion}%` }} />
        </div>
      </section>

      <section className="ak-surface ak-stack-sm">
        <div className="ak-row-between">
          <div>
            <h2>Rekap 13 Nilai Mulia</h2>
            <p className="ak-muted">
              Rata-rata persentase capaian siswa berdasarkan skor bulanan skala 1 sampai 3.
            </p>
          </div>
          {data.user.role === 'admin' && (
            <button
              type="button"
              className="ak-btn"
              onClick={() => onNavigate('values')}
            >
              Kelola aspek
              <ArrowRight size={16} />
            </button>
          )}
        </div>

        <div className="ak-table-wrap">
          <table className="ak-table">
            <thead>
              <tr>
                <th style={{ width: '56px' }}>No</th>
                <th>Nilai Mulia</th>
                <th style={{ width: '120px' }}>Jumlah Aspek</th>
                <th style={{ width: '140px' }}>Siswa Dinilai</th>
                <th style={{ width: '180px' }}>Rata-rata Capaian</th>
              </tr>
            </thead>
            <tbody>
              {valueAggregates.length === 0 ? (
                <tr>
                  <td colSpan={5} className="ak-muted">
                    Belum ada Nilai Mulia yang aktif.
                  </td>
                </tr>
              ) : (
                valueAggregates.map((row, idx) => (
                  <tr key={row.nobleValue.id}>
                    <td>{idx + 1}</td>
                    <td>
                      <strong>{row.nobleValue.title}</strong>
                    </td>
                    <td>{row.aspectCount} aspek</td>
                    <td>
                      {row.assessedStudents} / {activeStudents.length}
                    </td>
                    <td>
                      {row.avgPercent !== null ? (
                        <div className="ak-row">
                          <span className="ak-badge ak-badge-success">{row.avgPercent}%</span>
                          <div className="ak-progress-track" style={{ width: '80px' }}>
                            <div
                              className="ak-progress-fill"
                              style={{ width: `${row.avgPercent}%` }}
                            />
                          </div>
                        </div>
                      ) : (
                        <span className="ak-badge ak-badge-muted">Belum dinilai</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
