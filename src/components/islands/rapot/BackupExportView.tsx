import { useMemo, useState } from 'react';
import { Archive, Download, FileSpreadsheet, ShieldCheck } from 'lucide-react';
import type {
  AcademicTerm,
  ClassRoom,
  InstitutionSettings,
  RapotUser,
  ReportCardData,
  StudentRecord,
  SubjectMaster,
} from '../../../types/rapot';
import {
  calculateTotals,
  getReportDisplayStatus,
  getReportStatusLabel,
} from '../../../services/rapotLogic';
import {
  buildLegerXlsxBuffer,
  triggerFileDownload,
  type LegerRowExport,
} from '../../../services/rapotSpreadsheets';

interface Props {
  user: RapotUser;
  settings: InstitutionSettings;
  term: AcademicTerm;
  terms: AcademicTerm[];
  classes: ClassRoom[];
  students: StudentRecord[];
  subjects: SubjectMaster[];
  reports: ReportCardData[];
}

export function BackupExportView({
  user,
  settings,
  term,
  terms,
  classes,
  students,
  subjects,
  reports,
}: Props) {
  const [classFilter, setClassFilter] = useState('all');
  const [exportingExcel, setExportingExcel] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const sortedSubjects = useMemo(
    () => [...subjects].sort((a, b) => a.sortOrder - b.sortOrder),
    [subjects],
  );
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

  const reportByStudent = useMemo(() => {
    const map = new Map<string, ReportCardData>();
    for (const rep of reports) {
      if (rep.termId === term.id) map.set(rep.studentId, rep);
    }
    return map;
  }, [reports, term.id]);

  function handleDownloadJsonBackup() {
    const now = new Date();
    const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
      now.getDate(),
    ).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(
      now.getMinutes(),
    ).padStart(2, '0')}`;

    const payload = {
      format: 'HIC-RAPOT-SNAPSHOT',
      version: 1,
      exportedAt: now.toISOString(),
      exportedBy: user.username,
      activeTerm: term,
      settings,
      terms,
      classes: visibleClasses,
      subjects: sortedSubjects,
      students: students.filter((s) =>
        user.role === 'admin' ? true : visibleClassIds.has(s.classId),
      ),
      reports: reports.filter((r) =>
        user.role === 'admin'
          ? true
          : students.some((s) => s.id === r.studentId && visibleClassIds.has(s.classId)),
      ),
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    triggerFileDownload(blob, `backup-rapot-hic-${stamp}.json`);
    setStatusMsg('File arsip JSON berhasil diunduh.');
  }

  async function handleDownloadLegerExcel() {
    setExportingExcel(true);
    setStatusMsg('');
    try {
      const targetStudents = students
        .filter((s) => s.status === 'active')
        .filter((s) => (user.role === 'admin' ? true : visibleClassIds.has(s.classId)))
        .filter((s) => (classFilter === 'all' ? true : s.classId === classFilter))
        .sort((a, b) => a.nis.localeCompare(b.nis));

      const rawRows = targetStudents.map((student) => {
        const rep = reportByStudent.get(student.id);
        const scores = sortedSubjects.map((sub) => {
          const found = rep?.scores.find((item) => item.subjectId === sub.id);
          return found?.score ?? null;
        });
        const totals = rep
          ? calculateTotals(rep.scores)
          : { total: 0, average: 0, formattedAverage: '-', filledCount: 0 };
        const st = getReportDisplayStatus(rep);
        return {
          nis: student.nis,
          fullName: student.fullName,
          className: classMap.get(student.classId)?.name || '-',
          subjectScores: scores,
          total: totals.total,
          formattedAverage: totals.filledCount > 0 ? totals.formattedAverage : '-',
          statusLabel: getReportStatusLabel(st),
        };
      });

      const totalsSorted = [...rawRows]
        .filter((r) => r.total > 0)
        .map((r) => r.total)
        .sort((a, b) => b - a);

      const exportRows: LegerRowExport[] = rawRows.map((row) => ({
        ...row,
        rank: row.total > 0 ? totalsSorted.indexOf(row.total) + 1 : 0,
      }));

      const classLabel =
        classFilter === 'all'
          ? 'Semua Kelas'
          : classMap.get(classFilter)?.name || 'Semua Kelas';

      const buffer = await buildLegerXlsxBuffer({
        institutionName: settings.name,
        termLabel: `Semester ${term.semester} (${term.academicYear})`,
        classLabel,
        subjectNames: sortedSubjects.map((s) => s.name),
        rows: exportRows,
      });

      const blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const safeClass = classLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      triggerFileDownload(
        blob,
        `leger-nilai-sem${term.semester}-${safeClass}.xlsx`,
      );
      setStatusMsg(`Leger nilai Excel untuk ${exportRows.length} santri berhasil diunduh.`);
    } finally {
      setExportingExcel(false);
    }
  }

  return (
    <div className="er-stack rapot-no-print">
      <div className="er-page-head">
        <div className="wb-heading">
          <h1 className="er-title-with-icon">
            <Archive size={24} aria-hidden="true" />
            <span>Backup &amp; ekspor data</span>
          </h1>
          <p>
            Simpan salinan cadangan data rapot dan unduh rekapitulasi leger nilai Excel untuk
            arsip lembaga.
          </p>
        </div>
      </div>

      {statusMsg && (
        <div className="form-status" data-tone="ok" role="status">
          {statusMsg}
        </div>
      )}

      <div className="settings-split">
        <section className="wb-panel" aria-labelledby="bk-json-title">
          <div className="er-card-icon">
            <Download size={22} aria-hidden="true" />
          </div>
          <div className="wb-heading">
            <h2 id="bk-json-title">Unduh backup data (.json)</h2>
            <p>
              Mengunduh salinan lengkap data lembaga, daftar semester, kelas, santri, muatan
              pelajaran, dan seluruh arsip rapot sesuai hak akses akun ini.
            </p>
          </div>
          <button
            type="button"
            className="btn rapot-btn-primary rapot-btn-sm"
            onClick={handleDownloadJsonBackup}
          >
            <Download size={16} aria-hidden="true" />
            <span>Download backup (.json)</span>
          </button>
          <p className="field-hint">
            Data utama juga tersimpan permanen pada database SQLite server di VPS secara otomatis.
          </p>
        </section>

        <section className="wb-panel" aria-labelledby="bk-leger-title">
          <div className="er-card-icon er-card-icon--accent">
            <FileSpreadsheet size={22} aria-hidden="true" />
          </div>
          <div className="wb-heading">
            <h2 id="bk-leger-title">Ekspor leger nilai (.xlsx)</h2>
            <p>
              Unduh tabel rekapitulasi nilai semua muatan pelajaran, jumlah nilai, rata-rata, dan
              peringkat santri pada Semester {term.semester} ({term.academicYear}) dalam format
              Excel.
            </p>
          </div>

          <div className="field">
            <label htmlFor="bk-class">Pilih cakupan kelas</label>
            <select
              id="bk-class"
              className="input"
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
            >
              <option value="all">Semua kelas yang dapat diakses</option>
              {visibleClasses.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  Kelas {cls.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            className="btn btn-solid rapot-btn-sm"
            disabled={exportingExcel}
            aria-busy={exportingExcel}
            onClick={() => void handleDownloadLegerExcel()}
          >
            <FileSpreadsheet size={16} aria-hidden="true" />
            <span>{exportingExcel ? 'Menyiapkan Excel...' : 'Download leger Excel (.xlsx)'}</span>
          </button>
        </section>
      </div>

      <section className="wb-panel" aria-labelledby="bk-info-title">
        <div className="wb-section-head">
          <h2 id="bk-info-title" className="er-title-with-icon">
            <ShieldCheck size={20} aria-hidden="true" />
            <span>Ringkasan penyimpanan server</span>
          </h2>
        </div>
        <dl className="summary">
          <div className="summary-row">
            <dt>Semester aktif</dt>
            <dd>
              Semester {term.semester} ({term.academicYear})
            </dd>
          </div>
          <div className="summary-row">
            <dt>Total santri terdaftar</dt>
            <dd className="num">{students.length} santri</dd>
          </div>
          <div className="summary-row">
            <dt>Total arsip rapot lintas semester</dt>
            <dd className="num">{reports.length} dokumen rapot</dd>
          </div>
          <div className="summary-row">
            <dt>Muatan pelajaran aktif</dt>
            <dd className="num">{subjects.length} mapel</dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
