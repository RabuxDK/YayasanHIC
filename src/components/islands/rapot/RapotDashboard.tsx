import { useMemo } from 'react';
import {
  BookOpen,
  Calendar,
  ClipboardEdit,
  Layers,
  Printer,
  School,
  Users,
  Zap,
} from 'lucide-react';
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
  onOpenScores: (opts?: { studentId?: string; classId?: string; mode?: 'matrix' | 'student' }) => void;
  onOpenStudents: () => void;
  onOpenInstitution: () => void;
  onOpenSubjects: () => void;
  onOpenPrintCenter: () => void;
  onOpenBatchPrint: (preset?: BatchPrintPreset) => void;
}

export function RapotDashboard({
  user,
  term,
  users,
  classes,
  students,
  subjects,
  reports,
  onOpenScores,
  onOpenStudents,
  onOpenInstitution,
  onOpenSubjects,
  onOpenPrintCenter,
  onOpenBatchPrint,
}: Props) {
  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  const classMap = useMemo(() => new Map(classes.map((c) => [c.id, c])), [classes]);

  const visibleClasses = useMemo(() => {
    const termClasses = classes.filter((c) => c.termId === term.id);
    const source = termClasses.length > 0 ? termClasses : classes;
    return user.role === 'admin' ? source : source.filter((c) => c.teacherId === user.id);
  }, [classes, term.id, user]);

  const visibleClassIds = useMemo(
    () => new Set(visibleClasses.map((c) => c.id)),
    [visibleClasses],
  );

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

  const completionPercent = useMemo(() => {
    const totalTarget = accessibleStudents.length * subjects.length;
    if (totalTarget <= 0) return 0;
    let filled = 0;
    for (const s of accessibleStudents) {
      const rep = reportByStudent.get(s.id);
      if (!rep) continue;
      filled += rep.scores.filter((item) => item.score !== null).length;
    }
    return Math.min(100, Math.round((filled / totalTarget) * 100));
  }, [accessibleStudents, reportByStudent, subjects.length]);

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
    <div className="er-stack rapot-no-print">
      {/* Header Dashboard ala E-Rapor HTML */}
      <div className="er-page-head">
        <div className="wb-heading">
          <h1>Dashboard akademik</h1>
          <p>
            Semester {term.semester}, Tahun Ajaran {term.academicYear}. Tanggal cetak rapot:{' '}
            {term.reportDate}.
          </p>
        </div>

        <div className="wb-toolbar-actions">
          <button
            type="button"
            className="btn btn-quiet rapot-btn-sm"
            onClick={() => onOpenScores({ mode: 'matrix' })}
          >
            <ClipboardEdit size={16} aria-hidden="true" />
            <span>Input nilai rapot</span>
          </button>
          <button
            type="button"
            className="btn btn-solid rapot-btn-sm"
            onClick={onOpenPrintCenter}
          >
            <Printer size={16} aria-hidden="true" />
            <span>Cetak rapot</span>
          </button>
        </div>
      </div>

      {/* 2 Kartu Hero Utama berdampingan (50/50) */}
      <section className="er-hero-grid" aria-label="Ringkasan capaian rapot semester aktif">
        <div className="er-hero-stat">
          <div className="er-total-ring">
            <strong className="num">{accessibleStudents.length}</strong>
            <span>Total santri</span>
          </div>

          <dl className="er-hero-rows">
            <div className="er-hero-row">
              <dt>
                <BookOpen size={16} aria-hidden="true" />
                <span>Muatan pelajaran</span>
              </dt>
              <dd className="num">{subjects.length}</dd>
            </div>
            <div className="er-hero-row">
              <dt>
                <Layers size={16} aria-hidden="true" />
                <span>Kelas aktif</span>
              </dt>
              <dd className="num">{visibleClasses.length}</dd>
            </div>
            <div className="er-hero-row">
              <dt>
                <Calendar size={16} aria-hidden="true" />
                <span>Semester aktif</span>
              </dt>
              <dd>
                Sem {term.semester} ({term.academicYear})
              </dd>
            </div>
          </dl>
        </div>

        <div className="er-hero-progress">
          <div className="er-hero-progress-head">
            <span className="er-hero-tag">Progres pengisian nilai</span>
            <h2>Pantau capaian penilaian santri</h2>
            <p>
              {finalStudents.length} siap cetak, {draftStudents.length} draft, dan{' '}
              {ungradedStudents.length} belum dinilai pada semester ini.
            </p>
          </div>

          <div className="er-progress-block">
            <div className="er-progress-meta">
              <span>Progres nilai keseluruhan</span>
              <strong className="num">{completionPercent}%</strong>
            </div>
            <div
              className="er-progress-track"
              role="progressbar"
              aria-valuenow={completionPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Persentase pengisian nilai santri"
            >
              <div
                className="er-progress-fill"
                style={{ transform: `scaleX(${completionPercent / 100})` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Langkah Cepat Persiapan Rapot (3 Pintasan Horizontal) */}
      <section className="wb-panel" aria-labelledby="quick-steps-title">
        <div className="wb-section-head">
          <h2 id="quick-steps-title" className="er-title-with-icon">
            <Zap size={18} aria-hidden="true" />
            <span>Langkah cepat persiapan rapot</span>
          </h2>
        </div>

        <div className="er-quick-grid">
          <button
            type="button"
            className="er-quick-btn"
            onClick={user.role === 'admin' ? onOpenInstitution : onOpenSubjects}
          >
            <span className="er-quick-icon">
              <School size={20} aria-hidden="true" />
            </span>
            <span className="er-quick-text">
              <strong>
                {user.role === 'admin'
                  ? 'Identitas lembaga & predikat'
                  : 'Mata pelajaran & template'}
              </strong>
              <span>
                {user.role === 'admin'
                  ? 'Atur kop, logo, kepala & batas A-D'
                  : 'Lihat KKM & template deskripsi {nama}'}
              </span>
            </span>
          </button>

          <button type="button" className="er-quick-btn" onClick={onOpenStudents}>
            <span className="er-quick-icon er-quick-icon--accent">
              <Users size={20} aria-hidden="true" />
            </span>
            <span className="er-quick-text">
              <strong>Database santri &amp; arsip</strong>
              <span>Impor Excel/CSV &amp; riwayat lintas semester</span>
            </span>
          </button>

          <button type="button" className="er-quick-btn" onClick={onOpenPrintCenter}>
            <span className="er-quick-icon er-quick-icon--success">
              <Printer size={20} aria-hidden="true" />
            </span>
            <span className="er-quick-text">
              <strong>Cetak rapot &amp; leger kelas</strong>
              <span>Pilih santri batch atau cetak leger A4</span>
            </span>
          </button>
        </div>
      </section>

      {/* Antrean Penilaian & Progres per Kelas */}
      <div className="dash-columns">
        <section className="wb-panel" aria-labelledby="dash-queue-title">
          <div className="wb-section-head">
            <div>
              <h2 id="dash-queue-title">Antrean penilaian santri</h2>
              <p>Santri yang belum dinilai atau masih berstatus draft pada semester ini.</p>
            </div>
            <button type="button" className="wb-inline-btn" onClick={onOpenStudents}>
              Kelola santri
            </button>
          </div>

          {accessibleStudents.length === 0 ? (
            <div className="state-box">
              <h3>Belum ada data santri</h3>
              <p>Tambahkan santri terlebih dahulu atau impor dari template Excel / CSV.</p>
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
                  {pendingStudents.slice(0, 8).map((student) => {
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
                            onClick={() =>
                              onOpenScores({ studentId: student.id, mode: 'student' })
                            }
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

        <section className="wb-panel" aria-labelledby="dash-classes-title">
          <div className="wb-section-head">
            <div>
              <h2 id="dash-classes-title">Progres per kelas</h2>
              <p>Klik Buka untuk langsung mengisi nilai kelas tersebut.</p>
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
                    onClick={() => onOpenScores({ classId: cls.id, mode: 'matrix' })}
                  >
                    Buka
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
