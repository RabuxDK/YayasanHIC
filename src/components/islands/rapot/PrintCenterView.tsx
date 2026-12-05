import { useEffect, useMemo, useState } from 'react';
import {
  Eye,
  FileSpreadsheet,
  FileText,
  FolderClock,
  Printer,
  Table2,
  X,
} from 'lucide-react';
import type {
  AcademicTerm,
  ClassRoom,
  InstitutionSettings,
  RapotUser,
  ReportCardData,
  ReportDisplayStatus,
  StudentRecord,
  SubjectMaster,
} from '../../../types/rapot';
import {
  calculateTotals,
  createEmptyReportCard,
  getReportDisplayStatus,
  getReportStatusLabel,
} from '../../../services/rapotLogic';
import {
  buildLegerXlsxBuffer,
  type LegerRowExport,
} from '../../../services/rapotSpreadsheets';
import { RapotPrintSheet, type PrintableReportEntry } from './RapotPrintSheet';
import { LegerPrintSheet, type LegerPrintJob, type LegerRowItem } from './LegerPrintSheet';
import type { BatchPrintPreset } from './PrintBatchModal';

interface Props {
  user: RapotUser;
  settings: InstitutionSettings;
  term: AcademicTerm;
  terms: AcademicTerm[];
  users: RapotUser[];
  classes: ClassRoom[];
  students: StudentRecord[];
  subjects: SubjectMaster[];
  reports: ReportCardData[];
  onPrintRapot: (entries: PrintableReportEntry[], targetTerm: AcademicTerm) => void;
  onPrintLeger: (job: LegerPrintJob, targetTerm: AcademicTerm) => void;
  onOpenBatchPrint?: (preset?: BatchPrintPreset) => void;
}

type PrintTab = 'rapot' | 'archive' | 'leger';

interface PreviewState {
  entry: PrintableReportEntry;
  targetTerm: AcademicTerm;
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function PrintCenterView({
  user,
  settings,
  term,
  terms,
  users,
  classes,
  students,
  subjects,
  reports,
  onPrintRapot,
  onPrintLeger,
}: Props) {
  const [activeTab, setActiveTab] = useState<PrintTab>('rapot');
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ReportDisplayStatus>('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());

  // Tab Arsip
  const [archiveSearch, setArchiveSearch] = useState('');
  const [archiveTermFilter, setArchiveTermFilter] = useState('all');
  const [archiveClassFilter, setArchiveClassFilter] = useState('all');

  // Tab Leger
  const [legerClassId, setLegerClassId] = useState('all');
  const [legerView, setLegerView] = useState<'table' | 'sheet'>('table');
  const [exportingLeger, setExportingLeger] = useState(false);

  // Modal Pratinjau A4
  const [previewState, setPreviewState] = useState<PreviewState | null>(null);

  useEffect(() => {
    if (!previewState) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewState(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [previewState]);

  const classMap = useMemo(() => new Map(classes.map((c) => [c.id, c])), [classes]);
  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  const termMap = useMemo(() => new Map(terms.map((t) => [t.id, t])), [terms]);
  const sortedSubjects = useMemo(
    () => [...subjects].sort((a, b) => a.sortOrder - b.sortOrder),
    [subjects],
  );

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

  const studentMap = useMemo(
    () => new Map(accessibleStudents.map((s) => [s.id, s])),
    [accessibleStudents],
  );

  const reportByStudentActiveTerm = useMemo(() => {
    const map = new Map<string, ReportCardData>();
    for (const rep of reports) {
      if (rep.termId === term.id) map.set(rep.studentId, rep);
    }
    return map;
  }, [reports, term.id]);

  // Bersihkan pilihan jika daftar santri atau semester berubah
  useEffect(() => {
    setSelectedIds(new Set());
  }, [term.id]);

  const statusCounts = useMemo(() => {
    let finalCount = 0;
    let draftCount = 0;
    let ungradedCount = 0;
    for (const s of accessibleStudents) {
      const st = getReportDisplayStatus(reportByStudentActiveTerm.get(s.id));
      if (st === 'final') finalCount += 1;
      else if (st === 'draft') draftCount += 1;
      else ungradedCount += 1;
    }
    return { finalCount, draftCount, ungradedCount };
  }, [accessibleStudents, reportByStudentActiveTerm]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return accessibleStudents.filter((s) => {
      if (classFilter !== 'all' && s.classId !== classFilter) return false;
      const st = getReportDisplayStatus(reportByStudentActiveTerm.get(s.id));
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (!q) return true;
      return s.fullName.toLowerCase().includes(q) || s.nis.toLowerCase().includes(q);
    });
  }, [accessibleStudents, classFilter, reportByStudentActiveTerm, search, statusFilter]);

  const buildEntryFor = (
    student: StudentRecord,
    targetTerm: AcademicTerm,
    rep?: ReportCardData,
  ): PrintableReportEntry => {
    const cls = classMap.get(student.classId);
    const teacherName =
      rep?.teacherNameSnapshot ||
      (cls && userMap.get(cls.teacherId)?.fullName) ||
      user.fullName;
    const report =
      rep ??
      createEmptyReportCard({
        student,
        termId: targetTerm.id,
        subjects,
        teacherName,
        settings,
      });
    return { student, report, teacherName };
  };

  function toggleOne(studentId: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(studentId)) next.delete(studentId);
      else next.add(studentId);
      return next;
    });
  }

  const allFilteredSelected =
    filteredStudents.length > 0 && filteredStudents.every((s) => selectedIds.has(s.id));

  function toggleAllFiltered() {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) {
        for (const s of filteredStudents) next.delete(s.id);
      } else {
        for (const s of filteredStudents) next.add(s.id);
      }
      return next;
    });
  }

  function selectAllReady() {
    const ready = filteredStudents.filter(
      (s) => getReportDisplayStatus(reportByStudentActiveTerm.get(s.id)) === 'final',
    );
    setSelectedIds(new Set(ready.map((s) => s.id)));
  }

  function handlePrintSelected() {
    const chosen = accessibleStudents.filter((s) => selectedIds.has(s.id));
    if (chosen.length === 0) return;
    const entries = chosen.map((s) =>
      buildEntryFor(s, term, reportByStudentActiveTerm.get(s.id)),
    );
    onPrintRapot(entries, term);
  }

  // Daftar arsip lintas semester (semua santri pada akses user)
  const archiveRows = useMemo(() => {
    const q = archiveSearch.trim().toLowerCase();
    return reports
      .filter((r) => studentMap.has(r.studentId))
      .filter((r) => (archiveTermFilter === 'all' ? true : r.termId === archiveTermFilter))
      .filter((r) => {
        const st = studentMap.get(r.studentId);
        if (!st) return false;
        if (archiveClassFilter !== 'all' && st.classId !== archiveClassFilter) return false;
        if (!q) return true;
        return st.fullName.toLowerCase().includes(q) || st.nis.toLowerCase().includes(q);
      })
      .sort((a, b) => {
        const ta = termMap.get(a.termId);
        const tb = termMap.get(b.termId);
        const ya = ta?.academicYear ?? '';
        const yb = tb?.academicYear ?? '';
        if (yb !== ya) return yb.localeCompare(ya);
        if ((tb?.semester ?? 0) !== (ta?.semester ?? 0)) {
          return (tb?.semester ?? 0) - (ta?.semester ?? 0);
        }
        const sa = studentMap.get(a.studentId);
        const sb = studentMap.get(b.studentId);
        return (sa?.nis ?? '').localeCompare(sb?.nis ?? '');
      });
  }, [archiveClassFilter, archiveSearch, archiveTermFilter, reports, studentMap, termMap]);

  // Leger nilai kelas
  const legerJob = useMemo<LegerPrintJob>(() => {
    const targetStudents = accessibleStudents.filter((s) =>
      legerClassId === 'all' ? true : s.classId === legerClassId,
    );

    const rawRows = targetStudents.map((student) => {
      const rep = reportByStudentActiveTerm.get(student.id);
      const scoresBySubject: Record<string, number | null> = {};
      for (const sub of sortedSubjects) {
        const found = rep?.scores.find((item) => item.subjectId === sub.id);
        scoresBySubject[sub.id] = found?.score ?? null;
      }
      const totals = rep
        ? calculateTotals(rep.scores)
        : { total: 0, average: 0, formattedAverage: '-', filledCount: 0 };
      return {
        studentId: student.id,
        nis: student.nis,
        fullName: student.fullName,
        className: classMap.get(student.classId)?.name || '-',
        scoresBySubject,
        total: totals.total,
        average: totals.average,
        formattedAverage: totals.filledCount > 0 ? totals.formattedAverage : '-',
      };
    });

    const sortedTotals = rawRows
      .filter((r) => r.total > 0)
      .map((r) => r.total)
      .sort((a, b) => b - a);

    const rows: LegerRowItem[] = rawRows.map((row) => ({
      ...row,
      rank: row.total > 0 ? sortedTotals.indexOf(row.total) + 1 : 0,
    }));

    const selectedClass = legerClassId !== 'all' ? classMap.get(legerClassId) : undefined;
    const className = selectedClass ? selectedClass.name : 'Semua Kelas';
    const teacherName =
      (selectedClass && userMap.get(selectedClass.teacherId)?.fullName) || user.fullName;

    return {
      className,
      teacherName,
      rows,
      subjects: sortedSubjects,
    };
  }, [
    accessibleStudents,
    classMap,
    legerClassId,
    reportByStudentActiveTerm,
    sortedSubjects,
    user.fullName,
    userMap,
  ]);

  async function handleExportLegerExcel() {
    if (legerJob.rows.length === 0) return;
    setExportingLeger(true);
    try {
      const exportRows: LegerRowExport[] = legerJob.rows.map((row) => {
        const st = getReportDisplayStatus(reportByStudentActiveTerm.get(row.studentId));
        return {
          nis: row.nis,
          fullName: row.fullName,
          className: row.className,
          subjectScores: sortedSubjects.map((s) => row.scoresBySubject[s.id] ?? null),
          total: row.total,
          formattedAverage: row.formattedAverage,
          rank: row.rank,
          statusLabel: getReportStatusLabel(st),
        };
      });
      const buffer = await buildLegerXlsxBuffer({
        institutionName: settings.name,
        termLabel: `Semester ${term.semester} (${term.academicYear})`,
        classLabel: legerJob.className,
        subjectNames: sortedSubjects.map((s) => s.name),
        rows: exportRows,
      });
      const blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const safeClass = legerJob.className.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      triggerDownload(blob, `leger-nilai-sem${term.semester}-${safeClass}.xlsx`);
    } finally {
      setExportingLeger(false);
    }
  }

  return (
    <div className="er-stack rapot-no-print">
      <div className="er-page-head">
        <div className="wb-heading">
          <h1 className="er-title-with-icon">
            <Printer size={24} aria-hidden="true" />
            <span>Cetak rapot &amp; leger</span>
          </h1>
          <p>
            Pilih satu atau banyak santri dari tabel untuk pratinjau dan cetak resmi 2 halaman A4,
            buka arsip lintas semester, atau cetak leger nilai kelas A4 mendatar.
          </p>
        </div>

        <div className="wb-toolbar-actions">
          <div className="wb-view-switch" role="tablist" aria-label="Jenis dokumen cetak">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'rapot'}
              aria-pressed={activeTab === 'rapot'}
              className="wb-view-btn"
              onClick={() => setActiveTab('rapot')}
            >
              <FileText size={15} aria-hidden="true" />
              <span>Cetak rapot ({accessibleStudents.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'archive'}
              aria-pressed={activeTab === 'archive'}
              className="wb-view-btn"
              onClick={() => setActiveTab('archive')}
            >
              <FolderClock size={15} aria-hidden="true" />
              <span>Arsip semester ({archiveRows.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'leger'}
              aria-pressed={activeTab === 'leger'}
              className="wb-view-btn"
              onClick={() => setActiveTab('leger')}
            >
              <Table2 size={15} aria-hidden="true" />
              <span>Leger kelas</span>
            </button>
          </div>
        </div>
      </div>

      {/* TAB 1: TABEL CETAK RAPOT SANTRI (SATUAN & BATCH LANGSUNG) */}
      {activeTab === 'rapot' && (
        <section className="wb-panel" aria-label="Tabel cetak rapot santri">
          <div className="er-summary-strip" role="status">
            <span>
              Semester aktif: <strong>Sem {term.semester} ({term.academicYear})</strong>
            </span>
            <span>
              Siap cetak: <strong className="num">{statusCounts.finalCount}</strong>
            </span>
            <span>
              Draft: <strong className="num">{statusCounts.draftCount}</strong>
            </span>
            <span>
              Belum dinilai: <strong className="num">{statusCounts.ungradedCount}</strong>
            </span>
          </div>

          <div className="mgr-filter-row">
            <div className="field">
              <label htmlFor="pc-search">Cari nama santri atau NIS</label>
              <input
                id="pc-search"
                type="search"
                className="input"
                placeholder="Ketik nama atau nomor induk"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="pc-class">Filter kelas</label>
              <select
                id="pc-class"
                className="input"
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
              >
                <option value="all">Semua kelas ({accessibleStudents.length})</option>
                {visibleClasses.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    Kelas {cls.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="pc-status">Filter status</label>
              <select
                id="pc-status"
                className="input"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as 'all' | ReportDisplayStatus)
                }
              >
                <option value="all">Semua status</option>
                <option value="final">Siap cetak ({statusCounts.finalCount})</option>
                <option value="draft">Draft ({statusCounts.draftCount})</option>
                <option value="ungraded">Belum dinilai ({statusCounts.ungradedCount})</option>
              </select>
            </div>
          </div>

          <div className="print-select-bar">
            <div className="print-select-summary">
              Dipilih untuk cetak batch:{' '}
              <strong className="num">{selectedIds.size} santri</strong>
              {selectedIds.size > 0 && (
                <span> ({selectedIds.size * 2} halaman A4)</span>
              )}
            </div>

            <div className="wb-toolbar-actions">
              <button
                type="button"
                className="btn btn-quiet rapot-btn-sm"
                disabled={filteredStudents.length === 0}
                onClick={selectAllReady}
              >
                Pilih siap cetak
              </button>
              <button
                type="button"
                className="btn btn-quiet rapot-btn-sm"
                disabled={filteredStudents.length === 0}
                onClick={toggleAllFiltered}
              >
                {allFilteredSelected ? 'Batal pilih semua' : 'Pilih semua di tabel'}
              </button>
              {selectedIds.size > 0 && (
                <button
                  type="button"
                  className="btn btn-quiet rapot-btn-sm"
                  onClick={() => setSelectedIds(new Set())}
                >
                  Reset pilihan
                </button>
              )}
              <button
                type="button"
                className="btn btn-solid rapot-btn-sm"
                disabled={selectedIds.size === 0}
                onClick={handlePrintSelected}
              >
                <Printer size={16} aria-hidden="true" />
                <span>Cetak PDF terpilih ({selectedIds.size})</span>
              </button>
            </div>
          </div>

          {accessibleStudents.length === 0 ? (
            <div className="state-box">
              <h3>Belum ada santri untuk dicetak</h3>
              <p>Tambahkan santri di menu Kelas &amp; Santri terlebih dahulu.</p>
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="state-box">
              <h3>Tidak ada santri yang cocok dengan filter</h3>
              <p>Ubah kata kunci pencarian, kelas, atau status untuk menampilkan daftar santri.</p>
            </div>
          ) : (
            <div className="mgr-table-wrap">
              <table className="mgr-table">
                <thead>
                  <tr>
                    <th className="print-check-col">
                      <label className="print-check-label" title="Pilih semua di tabel">
                        <input
                          type="checkbox"
                          className="print-checkbox"
                          aria-label="Pilih semua santri di tabel"
                          checked={allFilteredSelected}
                          onChange={toggleAllFiltered}
                        />
                      </label>
                    </th>
                    <th style={{ width: '48px' }}>No</th>
                    <th style={{ width: '115px' }}>NIS</th>
                    <th style={{ minWidth: '185px' }}>Nama santri</th>
                    <th style={{ width: '115px' }}>Kelas</th>
                    <th style={{ width: '105px' }}>Terisi</th>
                    <th style={{ width: '92px' }}>Rata-rata</th>
                    <th style={{ width: '115px' }}>Status</th>
                    <th style={{ width: '250px' }}>Tindakan</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.map((student, idx) => {
                    const rep = reportByStudentActiveTerm.get(student.id);
                    const st = getReportDisplayStatus(rep);
                    const clsName = classMap.get(student.classId)?.name || '-';
                    const totals = rep
                      ? calculateTotals(rep.scores)
                      : { filledCount: 0, total: 0, average: 0, formattedAverage: '-' };
                    const isChecked = selectedIds.has(student.id);

                    return (
                      <tr
                        key={student.id}
                        className="print-select-row"
                        data-selected={isChecked ? 'true' : undefined}
                        onClick={() => toggleOne(student.id)}
                      >
                        <td
                          className="print-check-col"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <label className="print-check-label">
                            <input
                              type="checkbox"
                              className="print-checkbox"
                              aria-label={`Pilih ${student.fullName} untuk cetak`}
                              checked={isChecked}
                              onChange={() => toggleOne(student.id)}
                            />
                          </label>
                        </td>
                        <td className="num">{idx + 1}</td>
                        <td className="num">{student.nis}</td>
                        <td>
                          <strong>{student.fullName}</strong>
                        </td>
                        <td>{clsName}</td>
                        <td className="num">
                          {totals.filledCount} / {subjects.length}
                        </td>
                        <td className="num">
                          <strong>
                            {totals.filledCount > 0 ? totals.formattedAverage : '-'}
                          </strong>
                        </td>
                        <td>
                          <span className="status-tag" data-status={st}>
                            {getReportStatusLabel(st)}
                          </span>
                        </td>
                        <td onClick={(e) => e.stopPropagation()}>
                          <div className="mgr-row-actions er-row-actions-inline">
                            <button
                              type="button"
                              className="btn btn-quiet rapot-btn-sm"
                              onClick={() =>
                                setPreviewState({
                                  entry: buildEntryFor(student, term, rep),
                                  targetTerm: term,
                                })
                              }
                            >
                              <Eye size={15} aria-hidden="true" />
                              <span>Pratinjau</span>
                            </button>
                            <button
                              type="button"
                              className="btn rapot-btn-primary rapot-btn-sm"
                              onClick={() =>
                                onPrintRapot([buildEntryFor(student, term, rep)], term)
                              }
                            >
                              <Printer size={15} aria-hidden="true" />
                              <span>Cetak PDF</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* TAB 2: TABEL ARSIP DOKUMEN LINTAS SEMESTER */}
      {activeTab === 'archive' && (
        <section className="wb-panel" aria-label="Tabel arsip dokumen rapot lintas semester">
          <div className="mgr-filter-row">
            <div className="field">
              <label htmlFor="pc-arch-search">Cari nama santri atau NIS</label>
              <input
                id="pc-arch-search"
                type="search"
                className="input"
                placeholder="Ketik nama atau nomor induk"
                value={archiveSearch}
                onChange={(e) => setArchiveSearch(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="pc-arch-term">Filter semester</label>
              <select
                id="pc-arch-term"
                className="input"
                value={archiveTermFilter}
                onChange={(e) => setArchiveTermFilter(e.target.value)}
              >
                <option value="all">Semua semester ({terms.length})</option>
                {terms.map((t) => (
                  <option key={t.id} value={t.id}>
                    Semester {t.semester} ({t.academicYear})
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="pc-arch-class">Filter kelas</label>
              <select
                id="pc-arch-class"
                className="input"
                value={archiveClassFilter}
                onChange={(e) => setArchiveClassFilter(e.target.value)}
              >
                <option value="all">Semua kelas</option>
                {visibleClasses.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    Kelas {cls.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {archiveRows.length === 0 ? (
            <div className="state-box">
              <h3>Belum ada arsip rapot yang cocok</h3>
              <p>
                Arsip otomatis tercatat setelah guru menyimpan nilai atau menandai rapot siap
                cetak.
              </p>
            </div>
          ) : (
            <div className="mgr-table-wrap">
              <table className="mgr-table">
                <thead>
                  <tr>
                    <th style={{ width: '48px' }}>No</th>
                    <th style={{ minWidth: '185px' }}>Nama santri</th>
                    <th style={{ width: '165px' }}>Semester &amp; T.A</th>
                    <th style={{ width: '115px' }}>Kelas</th>
                    <th style={{ width: '92px' }}>Rata-rata</th>
                    <th style={{ width: '115px' }}>Status</th>
                    <th style={{ width: '250px' }}>Tindakan</th>
                  </tr>
                </thead>
                <tbody>
                  {archiveRows.map((doc, idx) => {
                    const student = studentMap.get(doc.studentId);
                    if (!student) return null;
                    const docTerm = termMap.get(doc.termId) ?? term;
                    const clsName = classMap.get(student.classId)?.name || '-';
                    const totals = calculateTotals(doc.scores);
                    const st = getReportDisplayStatus(doc);
                    const entry = buildEntryFor(student, docTerm, doc);

                    return (
                      <tr key={doc.id}>
                        <td className="num">{idx + 1}</td>
                        <td>
                          <strong>{student.fullName}</strong>
                          <div className="er-cell-sub num">{student.nis}</div>
                        </td>
                        <td>
                          <strong>Sem {docTerm.semester}</strong> ({docTerm.academicYear})
                        </td>
                        <td>{clsName}</td>
                        <td className="num">
                          <strong>
                            {totals.filledCount > 0 ? totals.formattedAverage : '-'}
                          </strong>
                        </td>
                        <td>
                          <span className="status-tag" data-status={st}>
                            {getReportStatusLabel(st)}
                          </span>
                        </td>
                        <td>
                          <div className="mgr-row-actions er-row-actions-inline">
                            <button
                              type="button"
                              className="btn btn-quiet rapot-btn-sm"
                              onClick={() =>
                                setPreviewState({ entry, targetTerm: docTerm })
                              }
                            >
                              <Eye size={15} aria-hidden="true" />
                              <span>Pratinjau</span>
                            </button>
                            <button
                              type="button"
                              className="btn rapot-btn-primary rapot-btn-sm"
                              onClick={() => onPrintRapot([entry], docTerm)}
                            >
                              <Printer size={15} aria-hidden="true" />
                              <span>Unduh PDF</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* TAB 3: LEGER NILAI KELAS (TABEL RINGKAS + PRATINJAU A4 LANDSCAPE) */}
      {activeTab === 'leger' && (
        <section className="wb-panel" aria-label="Leger nilai kelas">
          <div className="wb-section-head">
            <div className="field" style={{ minWidth: '240px', flex: '1 1 240px' }}>
              <label htmlFor="pc-leger-class">Pilih kelas leger (Semester {term.semester})</label>
              <select
                id="pc-leger-class"
                className="input"
                value={legerClassId}
                onChange={(e) => setLegerClassId(e.target.value)}
              >
                <option value="all">Semua kelas ({accessibleStudents.length} santri)</option>
                {visibleClasses.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    Kelas {cls.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="wb-toolbar-actions">
              <div className="wb-view-switch" role="group" aria-label="Tampilan leger">
                <button
                  type="button"
                  className="wb-view-btn"
                  aria-pressed={legerView === 'table'}
                  onClick={() => setLegerView('table')}
                >
                  <Table2 size={15} aria-hidden="true" />
                  <span>Tabel leger</span>
                </button>
                <button
                  type="button"
                  className="wb-view-btn"
                  aria-pressed={legerView === 'sheet'}
                  onClick={() => setLegerView('sheet')}
                >
                  <Eye size={15} aria-hidden="true" />
                  <span>Pratinjau cetak A4</span>
                </button>
              </div>

              <button
                type="button"
                className="btn btn-quiet rapot-btn-sm"
                disabled={legerJob.rows.length === 0 || exportingLeger}
                aria-busy={exportingLeger}
                onClick={() => void handleExportLegerExcel()}
              >
                <FileSpreadsheet size={16} aria-hidden="true" />
                <span>{exportingLeger ? 'Menyiapkan...' : 'Unduh Excel (.xlsx)'}</span>
              </button>

              <button
                type="button"
                className="btn btn-solid rapot-btn-sm"
                disabled={legerJob.rows.length === 0}
                onClick={() => onPrintLeger(legerJob, term)}
              >
                <Printer size={16} aria-hidden="true" />
                <span>Cetak leger A4 mendatar</span>
              </button>
            </div>
          </div>

          {legerJob.rows.length === 0 ? (
            <div className="state-box">
              <h3>Belum ada data santri di kelas ini</h3>
              <p>Pilih kelas lain atau tambahkan santri terlebih dahulu.</p>
            </div>
          ) : legerView === 'table' ? (
            <div className="mgr-table-wrap">
              <table className="mgr-table">
                <thead>
                  <tr>
                    <th style={{ width: '48px' }}>No</th>
                    <th style={{ width: '110px' }}>NIS</th>
                    <th style={{ minWidth: '180px' }}>Nama santri</th>
                    {sortedSubjects.map((sub) => (
                      <th key={sub.id} style={{ minWidth: '88px' }}>
                        {sub.name}
                      </th>
                    ))}
                    <th style={{ width: '80px' }}>Jumlah</th>
                    <th style={{ width: '80px' }}>Rata</th>
                    <th style={{ width: '72px' }}>Rank</th>
                  </tr>
                </thead>
                <tbody>
                  {legerJob.rows.map((row, idx) => (
                    <tr key={row.studentId}>
                      <td className="num">{idx + 1}</td>
                      <td className="num">{row.nis}</td>
                      <td>
                        <strong>{row.fullName}</strong>
                        <div className="er-cell-sub">{row.className}</div>
                      </td>
                      {sortedSubjects.map((sub) => {
                        const val = row.scoresBySubject[sub.id];
                        return (
                          <td key={sub.id} className="num">
                            {val === null || val === undefined ? '-' : val}
                          </td>
                        );
                      })}
                      <td className="num">
                        <strong>{row.total > 0 ? row.total : '-'}</strong>
                      </td>
                      <td className="num">
                        <strong>{row.total > 0 ? row.formattedAverage : '-'}</strong>
                      </td>
                      <td className="num">
                        <strong>{row.rank > 0 ? row.rank : '-'}</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="preview-stage">
              <div className="preview-stage-head">
                <span>
                  Pratinjau leger nilai ({legerJob.rows.length} santri, kelas {legerJob.className})
                </span>
                <span>Orientasi cetak: A4 Landscape</span>
              </div>
              <div className="preview-scroll">
                <LegerPrintSheet job={legerJob} settings={settings} term={term} />
              </div>
            </div>
          )}
        </section>
      )}

      {/* Modal Pratinjau A4 Penuh (2 Halaman) */}
      {previewState && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewState(null);
          }}
        >
          <div
            className="modal-card modal-card--wide"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pc-preview-title"
          >
            <div className="modal-head">
              <div>
                <h2 id="pc-preview-title">
                  Pratinjau A4: {previewState.entry.student.fullName}
                </h2>
                <p className="field-hint">
                  Semester {previewState.targetTerm.semester} (
                  {previewState.targetTerm.academicYear}) | Format resmi tepat 2 halaman A4
                </p>
              </div>
              <div className="wb-toolbar-actions">
                <button
                  type="button"
                  className="btn btn-solid rapot-btn-sm"
                  onClick={() =>
                    onPrintRapot([previewState.entry], previewState.targetTerm)
                  }
                >
                  <Printer size={16} aria-hidden="true" />
                  <span>Cetak PDF A4 (2 halaman)</span>
                </button>
                <button
                  type="button"
                  className="rapot-icon-btn"
                  aria-label="Tutup pratinjau"
                  onClick={() => setPreviewState(null)}
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="preview-stage">
              <div className="preview-scroll">
                <RapotPrintSheet
                  entries={[previewState.entry]}
                  settings={settings}
                  term={previewState.targetTerm}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
