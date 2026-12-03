import { useMemo } from 'react';
import type {
  AcademicTerm,
  ClassRoom,
  InstitutionSettings,
  RapotUser,
  ReportCardData,
  StudentRecord,
  SubjectMaster,
} from '../../../types/rapot';
import { getReportDisplayStatus, getReportStatusLabel } from '../../../services/rapotLogic';
import type { BatchPrintPreset } from './PrintBatchModal';

interface Props {
  user: RapotUser;
  settings: InstitutionSettings;
  term: AcademicTerm;
  users: RapotUser[];
  classes: ClassRoom[];
  students: StudentRecord[];
  subjects: SubjectMaster[];
  reports: ReportCardData[];
  onOpenWorkbench: (opts?: { studentId?: string; classId?: string }) => void;
  onOpenStudents: () => void;
  onOpenSettings: () => void;
  onOpenBatchPrint: (preset?: BatchPrintPreset) => void;
}

export function RapotDashboard({
  user,
  settings,
  term,
  users,
  classes,
  students,
  subjects,
  reports,
  onOpenWorkbench,
  onOpenStudents,
  onOpenSettings,
  onOpenBatchPrint,
}: Props) {
  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  const classMap = useMemo(() => new Map(classes.map((c) => [c.id, c])), [classes]);

  const visibleClasses = useMemo(() => {
    const termClasses = classes.filter((c) => c.termId === term.id);
    const source = termClasses.length > 0 ? termClasses : classes;
    return user.role === 'admin' ? source : source.filter((c) => c.teacherId === user.id);
  }, [classes, term.id, user]);

  const visibleClassIds = useMemo(() => new Set(visibleClasses.map((c) => c.id)), [visibleClasses]);

  const accessibleStudents = useMemo(() => {
    return students
      .filter((s) => s.status === 'active')
      .filter((s) => (user.role === 'admin' ? true : visibleClassIds.has(s.classId)))
      .sort((a, b) => a.nis.localeCompare(b.nis));
  }, [students, user.role, visibleClassIds]);

  const reportByStudent = useMemo(() => {
    const map = new Map<string, ReportCardData>();
    for (const rep of reports) {
      if (rep.termId === term.id) map.set(rep.studentId, rep);
    }
    return map;
  }, [reports, term.id]);

  const finalStudents = useMemo(
    () =>
      accessibleStudents.filter(
        (s) => getReportDisplayStatus(reportByStudent.get(s.id)) === 'final',
      ),
    [accessibleStudents, reportByStudent],
  );

  const ungradedStudents = useMemo(
    () =>
      accessibleStudents.filter(
        (s) => getReportDisplayStatus(reportByStudent.get(s.id)) === 'ungraded',
      ),
    [accessibleStudents, reportByStudent],
  );

  const draftStudents = useMemo(
    () =>
      accessibleStudents.filter(
        (s) => getReportDisplayStatus(reportByStudent.get(s.id)) === 'draft',
      ),
    [accessibleStudents, reportByStudent],
  );

  const pendingStudents = useMemo(
    () => [...ungradedStudents, ...draftStudents],
    [ungradedStudents, draftStudents],
  );

  const classProgress = useMemo(() => {
    return visibleClasses.map((cls) => {
      const list = accessibleStudents.filter((s) => s.classId === cls.id);
      let ready = 0;
      let draft = 0;
      let ungraded = 0;
      for (const s of list) {
        const st = getReportDisplayStatus(reportByStudent.get(s.id));
        if (st === 'final') ready += 1;
        else if (st === 'draft') draft += 1;
        else ungraded += 1;
      }
      return {
        cls,
        teacherName: userMap.get(cls.teacherId)?.fullName || '-',
        total: list.length,
        ready,
        draft,
        ungraded,
      };
    });
  }, [accessibleStudents, reportByStudent, userMap, visibleClasses]);

  return (
    <div className="dash-stack rapot-no-print">
      <div className="wb-toolbar">
        <div className="wb-heading">
          <h1>Dashboard rapot</h1>
          <p>
            Semester {term.semester}, Tahun Ajaran {term.academicYear}. Tanggal cetak rapot:{' '}
            {term.reportDate}.
          </p>
        </div>

        <div className="wb-toolbar-actions">
          {accessibleStudents.length > 0 && (
            <button
              type="button"
              className="btn btn-quiet rapot-btn-sm"
              onClick={() => onOpenBatchPrint()}
            >
              Pilih &amp; cetak rapot
            </button>
          )}
          <button
            type="button"
            className="btn btn-solid rapot-btn-sm"
            onClick={() => onOpenWorkbench()}
          >
            Buka penilaian rapot
          </button>
        </div>
      </div>

      {/* Ringkasan progres riil semester aktif */}
      <section className="dash-strip" aria-label="Ringkasan progres rapot semester aktif">
        <div className="dash-metric">
          <span className="dash-metric-label">Santri aktif</span>
          <strong className="dash-metric-value num">{accessibleStudents.length}</strong>
          <span className="dash-metric-note">Terdaftar pada akses akun ini</span>
        </div>
        <div className="dash-metric">
          <span className="dash-metric-label">Siap cetak</span>
          <strong className="dash-metric-value num">{finalStudents.length}</strong>
          <span className="dash-metric-note">
            Dari {accessibleStudents.length} santri semester ini
          </span>
        </div>
        <div className="dash-metric">
          <span className="dash-metric-label">Belum dinilai</span>
          <strong className="dash-metric-value num">{ungradedStudents.length}</strong>
          <span className="dash-metric-note">
            {draftStudents.length > 0
              ? `${draftStudents.length} santri masih draft`
              : 'Tidak ada rapot berstatus draft'}
          </span>
        </div>
        <div className="dash-metric">
          <span className="dash-metric-label">Kelas aktif</span>
          <strong className="dash-metric-value num">{visibleClasses.length}</strong>
          <span className="dash-metric-note">{subjects.length} muatan pelajaran aktif</span>
        </div>
      </section>

      <div className="dash-columns">
        {/* Antrean kerja santri yang belum siap cetak */}
        <section className="wb-panel" aria-labelledby="dash-queue-title">
          <div className="wb-section-head">
            <div>
              <h2 id="dash-queue-title">Antrean penilaian santri</h2>
              <p>Santri yang belum dinilai atau masih berstatus draft pada semester ini.</p>
            </div>
            <button
              type="button"
              className="wb-inline-btn"
              onClick={onOpenStudents}
            >
              Kelola santri
            </button>
          </div>

          {accessibleStudents.length === 0 ? (
            <div className="state-box">
              <h3>Belum ada data santri</h3>
              <p>Tambahkan data santri terlebih dahulu atau impor dari CSV / Excel.</p>
              <button
                type="button"
                className="btn rapot-btn-primary rapot-btn-sm"
                onClick={onOpenStudents}
              >
                Tambah data santri
              </button>
            </div>
          ) : pendingStudents.length === 0 ? (
            <div className="state-box">
              <h3>Semua rapot santri sudah siap cetak</h3>
              <p>
                Seluruh {accessibleStudents.length} santri aktif pada semester ini sudah ditandai
                siap cetak.
              </p>
              <button
                type="button"
                className="btn btn-solid rapot-btn-sm"
                onClick={() => onOpenBatchPrint()}
              >
                Pilih &amp; cetak rapot A4
              </button>
            </div>
          ) : (
            <div className="mgr-table-wrap">
              <table className="mgr-table">
                <thead>
                  <tr>
                    <th>Nomor Induk</th>
                    <th>Nama santri</th>
                    <th>Kelas</th>
                    <th>Status</th>
                    <th>Mapel terisi</th>
                    <th>Tindakan</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingStudents.slice(0, 10).map((student) => {
                    const rep = reportByStudent.get(student.id);
                    const st = getReportDisplayStatus(rep);
                    const filled = rep
                      ? rep.scores.filter((item) => item.score !== null).length
                      : 0;
                    const clsName = classMap.get(student.classId)?.name || '-';
                    return (
                      <tr key={student.id}>
                        <td className="num">{student.nis}</td>
                        <td>
                          <strong>{student.fullName}</strong>
                        </td>
                        <td>{clsName}</td>
                        <td>
                          <span className="status-tag" data-status={st}>
                            {getReportStatusLabel(st)}
                          </span>
                        </td>
                        <td className="num">
                          {filled} / {subjects.length}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn rapot-btn-primary rapot-btn-sm"
                            onClick={() => onOpenWorkbench({ studentId: student.id })}
                          >
                            {st === 'ungraded' ? 'Isi nilai' : 'Lanjutkan'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Kolom kanan: Progres kelas + Identitas kop aktif */}
        <div className="mgr-grid">
          <section className="wb-panel" aria-labelledby="dash-classes-title">
            <div className="wb-section-head">
              <div>
                <h2 id="dash-classes-title">Progres per kelas</h2>
                <p>Pilih kelas untuk langsung menyaring daftar penilaian.</p>
              </div>
            </div>

            {classProgress.length === 0 ? (
              <p className="field-hint">Belum ada kelas terdaftar untuk semester ini.</p>
            ) : (
              <ul className="dash-class-list">
                {classProgress.map(({ cls, teacherName, total, ready, draft, ungraded }) => (
                  <li key={cls.id} className="dash-class-item">
                    <div className="dash-class-info">
                      <strong>Kelas {cls.name}</strong>
                      <span>{teacherName}</span>
                      <span className="num">
                        {total} santri ({ready} siap cetak, {draft} draft, {ungraded} belum dinilai)
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-quiet rapot-btn-sm"
                      onClick={() => onOpenWorkbench({ classId: cls.id })}
                    >
                      Buka
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="wb-panel" aria-labelledby="dash-kop-title">
            <div className="wb-section-head">
              <div>
                <h2 id="dash-kop-title">Identitas cetak aktif</h2>
                <p>Data yang akan tampil pada kop dan blok tanda tangan A4.</p>
              </div>
              {user.role === 'admin' && (
                <button
                  type="button"
                  className="wb-inline-btn"
                  onClick={onOpenSettings}
                >
                  Ubah kop
                </button>
              )}
            </div>

            <dl className="summary">
              <div className="summary-row">
                <dt>Lembaga</dt>
                <dd>{settings.name}</dd>
              </div>
              <div className="summary-row">
                <dt>Kepala</dt>
                <dd>{settings.headName}</dd>
              </div>
              <div className="summary-row">
                <dt>Kota &amp; tanggal</dt>
                <dd>
                  {settings.city}, {term.reportDate}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}
