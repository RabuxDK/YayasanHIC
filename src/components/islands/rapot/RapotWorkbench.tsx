import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Eye,
  PencilLine,
  Printer,
  X,
} from 'lucide-react';
import type {
  AcademicTerm,
  ClassRoom,
  InstitutionSettings,
  RapotUser,
  ReportCardData,
  ReportDisplayStatus,
  ReportStatus,
  StudentRecord,
  SubjectMaster,
} from '../../../types/rapot';
import {
  calculateTotals,
  createEmptyReportCard,
  getReportDisplayStatus,
  getReportStatusLabel,
} from '../../../services/rapotLogic';
import { RapotEditorForm } from './RapotEditorForm';
import { RapotPrintSheet, type PrintableReportEntry } from './RapotPrintSheet';

interface Props {
  user: RapotUser;
  settings: InstitutionSettings;
  term: AcademicTerm;
  users: RapotUser[];
  classes: ClassRoom[];
  students: StudentRecord[];
  subjects: SubjectMaster[];
  reports: ReportCardData[];
  initialStudentId: string;
  initialClassFilter?: string;
  startInEditor?: boolean;
  onSelectStudentId: (studentId: string) => void;
  onSaveReport: (report: ReportCardData) => Promise<void>;
  onPrintEntries: (entries: PrintableReportEntry[]) => void;
  onOpenStudentsTab: () => void;
}

export function RapotWorkbench({
  user,
  settings,
  term,
  users,
  classes,
  students,
  subjects,
  reports,
  initialStudentId,
  initialClassFilter = 'all',
  startInEditor = false,
  onSelectStudentId,
  onSaveReport,
  onPrintEntries,
  onOpenStudentsTab,
}: Props) {
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState(initialClassFilter);
  const [statusFilter, setStatusFilter] = useState<'all' | ReportDisplayStatus>('all');
  const [subView, setSubView] = useState<'table' | 'editor'>(
    startInEditor && initialStudentId ? 'editor' : 'table',
  );
  const [saving, setSaving] = useState(false);
  const [validationError, setValidationError] = useState('');
  const [draft, setDraft] = useState<ReportCardData | null>(null);
  const [dirty, setDirty] = useState(false);
  const [previewEntry, setPreviewEntry] = useState<PrintableReportEntry | null>(null);

  useEffect(() => {
    setClassFilter(initialClassFilter);
  }, [initialClassFilter]);

  useEffect(() => {
    if (startInEditor && initialStudentId) {
      setSubView('editor');
    }
  }, [startInEditor, initialStudentId]);

  useEffect(() => {
    if (!previewEntry) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewEntry(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [previewEntry]);

  const visibleClasses = useMemo(() => {
    const termClasses = classes.filter((c) => c.termId === term.id);
    const source = termClasses.length > 0 ? termClasses : classes;
    if (user.role === 'admin') return source;
    return source.filter((c) => c.teacherId === user.id);
  }, [classes, term.id, user]);

  const classMap = useMemo(() => new Map(classes.map((c) => [c.id, c])), [classes]);
  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  const visibleClassIds = useMemo(() => new Set(visibleClasses.map((c) => c.id)), [visibleClasses]);

  const reportByStudent = useMemo(() => {
    const map = new Map<string, ReportCardData>();
    for (const item of reports) {
      if (item.termId === term.id) map.set(item.studentId, item);
    }
    return map;
  }, [reports, term.id]);

  const accessibleStudents = useMemo(() => {
    return students
      .filter((s) => s.status === 'active')
      .filter((s) => (user.role === 'admin' ? true : visibleClassIds.has(s.classId)))
      .sort((a, b) => a.nis.localeCompare(b.nis));
  }, [students, user.role, visibleClassIds]);

  const statusCounts = useMemo(() => {
    let finalCount = 0;
    let draftCount = 0;
    let ungradedCount = 0;
    for (const s of accessibleStudents) {
      const st = getReportDisplayStatus(reportByStudent.get(s.id));
      if (st === 'final') finalCount += 1;
      else if (st === 'draft') draftCount += 1;
      else ungradedCount += 1;
    }
    return { finalCount, draftCount, ungradedCount };
  }, [accessibleStudents, reportByStudent]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return accessibleStudents.filter((student) => {
      if (classFilter !== 'all' && student.classId !== classFilter) return false;
      const rep = reportByStudent.get(student.id);
      const currentStatus = getReportDisplayStatus(rep);
      if (statusFilter !== 'all' && currentStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        student.fullName.toLowerCase().includes(q) ||
        student.nis.toLowerCase().includes(q)
      );
    });
  }, [accessibleStudents, classFilter, reportByStudent, search, statusFilter]);

  const selectedStudent = useMemo(() => {
    return (
      accessibleStudents.find((s) => s.id === initialStudentId) ??
      filteredStudents[0] ??
      accessibleStudents[0] ??
      null
    );
  }, [accessibleStudents, filteredStudents, initialStudentId]);

  const getTeacherNameFor = (student: StudentRecord) => {
    const cls = classMap.get(student.classId);
    const teacher = cls ? userMap.get(cls.teacherId) : undefined;
    return teacher?.fullName || user.fullName;
  };

  const selectedTeacherName = selectedStudent ? getTeacherNameFor(selectedStudent) : user.fullName;

  const buildEntryForStudent = (student: StudentRecord): PrintableReportEntry => {
    const teacherName = getTeacherNameFor(student);
    const existing = reportByStudent.get(student.id);
    const rep =
      existing ??
      createEmptyReportCard({
        student,
        termId: term.id,
        subjects,
        teacherName,
        settings,
      });
    return {
      student,
      report: {
        ...rep,
        teacherNameSnapshot: teacherName,
        headNameSnapshot: settings.headName,
      },
      teacherName,
    };
  };

  useEffect(() => {
    if (!selectedStudent) {
      setDraft(null);
      setDirty(false);
      return;
    }
    const existing = reportByStudent.get(selectedStudent.id);
    if (existing) {
      const mergedScores = subjects
        .slice()
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((subject) => {
          const found = existing.scores.find((s) => s.subjectId === subject.id);
          return (
            found ?? {
              subjectId: subject.id,
              subjectName: subject.name,
              kkm: subject.kkmDefault,
              score: null,
              predicate: '' as const,
              description: '',
              isManualDesc: false,
              sortOrder: subject.sortOrder,
            }
          );
        });
      setDraft({ ...existing, scores: mergedScores });
    } else {
      setDraft(
        createEmptyReportCard({
          student: selectedStudent,
          termId: term.id,
          subjects,
          teacherName: selectedTeacherName,
          settings,
        }),
      );
    }
    setDirty(false);
    setValidationError('');
  }, [selectedStudent?.id, term.id, reportByStudent, subjects, selectedTeacherName, settings]);

  function openStudentEditor(studentId: string) {
    if (
      dirty &&
      studentId !== selectedStudent?.id &&
      !window.confirm('Ada perubahan nilai yang belum disimpan. Pindah santri sekarang?')
    ) {
      return;
    }
    onSelectStudentId(studentId);
    setSubView('editor');
  }

  function backToTable() {
    if (
      dirty &&
      !window.confirm('Ada perubahan nilai yang belum disimpan. Kembali ke tabel daftar santri?')
    ) {
      return;
    }
    setSubView('table');
  }

  const navList = filteredStudents.length > 0 ? filteredStudents : accessibleStudents;
  const currentIdx = selectedStudent ? navList.findIndex((s) => s.id === selectedStudent.id) : -1;
  const prevStudent = currentIdx > 0 ? navList[currentIdx - 1] : null;
  const nextStudent =
    currentIdx >= 0 && currentIdx < navList.length - 1 ? navList[currentIdx + 1] : null;

  async function handleSave(nextStatus: ReportStatus) {
    if (!draft || !selectedStudent) return;
    setValidationError('');

    if (nextStatus === 'final') {
      const missingScore = draft.scores.find((item) => item.score === null);
      if (missingScore) {
        setValidationError(
          `Nilai "${missingScore.subjectName}" belum diisi. Lengkapi semua nilai mapel sebelum menandai siap cetak.`,
        );
        return;
      }
    }

    setSaving(true);
    try {
      const payload: ReportCardData = {
        ...draft,
        status: nextStatus,
        teacherNameSnapshot: selectedTeacherName,
        headNameSnapshot: settings.headName,
      };
      await onSaveReport(payload);
      setDraft(payload);
      setDirty(false);
    } catch (err) {
      setValidationError(
        err instanceof Error ? err.message : 'Gagal menyimpan rapot. Coba ulangi.',
      );
    } finally {
      setSaving(false);
    }
  }

  function handlePrintCurrent() {
    if (!selectedStudent || !draft) return;
    onPrintEntries([
      {
        student: selectedStudent,
        report: {
          ...draft,
          teacherNameSnapshot: selectedTeacherName,
          headNameSnapshot: settings.headName,
        },
        teacherName: selectedTeacherName,
      },
    ]);
  }

  function handlePreviewCurrent() {
    if (!selectedStudent || !draft) return;
    setPreviewEntry({
      student: selectedStudent,
      report: {
        ...draft,
        teacherNameSnapshot: selectedTeacherName,
        headNameSnapshot: settings.headName,
      },
      teacherName: selectedTeacherName,
    });
  }

  if (accessibleStudents.length === 0) {
    return (
      <div className="state-box rapot-no-print">
        <h2>Belum ada santri di kelas binaan</h2>
        <p>
          Tambahkan data santri atau impor daftar Excel/CSV terlebih dahulu agar formulir penilaian
          bisa digunakan.
        </p>
        <button
          type="button"
          className="btn rapot-btn-primary rapot-btn-sm"
          onClick={onOpenStudentsTab}
        >
          Kelola data santri
        </button>
      </div>
    );
  }

  return (
    <div className="er-stack rapot-no-print">
      {subView === 'table' || !selectedStudent || !draft ? (
        <section className="wb-panel" aria-label="Tabel daftar penilaian santri">
          <div className="er-summary-strip" role="status">
            <span>
              Total santri: <strong className="num">{accessibleStudents.length}</strong>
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
              <label htmlFor="wb-search">Cari nama santri atau NIS</label>
              <input
                id="wb-search"
                type="search"
                className="input"
                placeholder="Ketik nama atau nomor induk"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="wb-class">Filter kelas</label>
              <select
                id="wb-class"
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
              <label htmlFor="wb-status">Filter status</label>
              <select
                id="wb-status"
                className="input"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as 'all' | ReportDisplayStatus)
                }
              >
                <option value="all">Semua status</option>
                <option value="ungraded">Belum dinilai ({statusCounts.ungradedCount})</option>
                <option value="draft">Draft ({statusCounts.draftCount})</option>
                <option value="final">Siap cetak ({statusCounts.finalCount})</option>
              </select>
            </div>
          </div>

          {filteredStudents.length === 0 ? (
            <div className="state-box">
              <h3>Tidak ada santri yang cocok dengan filter</h3>
              <p>Ubah kata kunci pencarian, kelas, atau filter status di atas.</p>
            </div>
          ) : (
            <div className="mgr-table-wrap">
              <table className="mgr-table">
                <thead>
                  <tr>
                    <th style={{ width: '48px' }}>No</th>
                    <th style={{ width: '115px' }}>NIS</th>
                    <th style={{ minWidth: '190px' }}>Nama santri</th>
                    <th style={{ width: '120px' }}>Kelas</th>
                    <th style={{ width: '115px' }}>Mapel terisi</th>
                    <th style={{ width: '96px' }}>Rata-rata</th>
                    <th style={{ width: '120px' }}>Status</th>
                    <th style={{ width: '235px' }}>Tindakan</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.map((student, idx) => {
                    const rep = reportByStudent.get(student.id);
                    const st = getReportDisplayStatus(rep);
                    const clsName = classMap.get(student.classId)?.name || '-';
                    const totals = rep
                      ? calculateTotals(rep.scores)
                      : { filledCount: 0, total: 0, average: 0, formattedAverage: '-' };

                    return (
                      <tr key={student.id}>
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
                        <td>
                          <div className="mgr-row-actions er-row-actions-inline">
                            <button
                              type="button"
                              className="btn rapot-btn-primary rapot-btn-sm"
                              onClick={() => openStudentEditor(student.id)}
                            >
                              <PencilLine size={15} aria-hidden="true" />
                              <span>{st === 'ungraded' ? 'Isi nilai' : 'Edit'}</span>
                            </button>
                            <button
                              type="button"
                              className="btn btn-quiet rapot-btn-sm"
                              onClick={() => setPreviewEntry(buildEntryForStudent(student))}
                            >
                              <Eye size={15} aria-hidden="true" />
                              <span>Pratinjau</span>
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
      ) : (
        <>
          {/* Bar Konteks Santri 1 Baris (Pengganti Sidebar Ganda 236px) */}
          <section className="wb-panel er-context-bar" aria-label="Navigasi santri aktif">
            <div className="er-context-left">
              <button
                type="button"
                className="btn btn-quiet rapot-btn-sm"
                onClick={backToTable}
              >
                <ArrowLeft size={16} aria-hidden="true" />
                <span>Daftar santri</span>
              </button>

              <div className="er-context-identity">
                <div className="er-context-name-row">
                  <strong>{selectedStudent.fullName}</strong>
                  <span
                    className="status-tag"
                    data-status={getReportDisplayStatus(reportByStudent.get(selectedStudent.id))}
                  >
                    {getReportStatusLabel(
                      getReportDisplayStatus(reportByStudent.get(selectedStudent.id)),
                    )}
                  </span>
                </div>
                <span className="er-cell-sub num">
                  NIS {selectedStudent.nis} | Kelas{' '}
                  {classMap.get(selectedStudent.classId)?.name || '-'} | Guru: {selectedTeacherName}
                </span>
              </div>
            </div>

            <div className="er-context-right">
              <div className="er-pager-group" role="group" aria-label="Pindah santri">
                <button
                  type="button"
                  className="rapot-icon-btn"
                  disabled={!prevStudent}
                  aria-label="Santri sebelumnya"
                  title="Santri sebelumnya"
                  onClick={() => prevStudent && openStudentEditor(prevStudent.id)}
                >
                  <ChevronLeft size={18} aria-hidden="true" />
                </button>
                <label className="sr-only" htmlFor="wb-quick-student">
                  Pindah cepat ke santri lain
                </label>
                <select
                  id="wb-quick-student"
                  className="input er-quick-select"
                  value={selectedStudent.id}
                  onChange={(e) => openStudentEditor(e.target.value)}
                >
                  {navList.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nis} - {s.fullName}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="rapot-icon-btn"
                  disabled={!nextStudent}
                  aria-label="Santri berikutnya"
                  title="Santri berikutnya"
                  onClick={() => nextStudent && openStudentEditor(nextStudent.id)}
                >
                  <ChevronRight size={18} aria-hidden="true" />
                </button>
              </div>

              <button
                type="button"
                className="btn btn-quiet rapot-btn-sm"
                onClick={handlePreviewCurrent}
              >
                <Eye size={16} aria-hidden="true" />
                <span>Pratinjau A4</span>
              </button>

              <button
                type="button"
                className="btn btn-solid rapot-btn-sm"
                onClick={handlePrintCurrent}
              >
                <Printer size={16} aria-hidden="true" />
                <span>Cetak PDF A4</span>
              </button>
            </div>
          </section>

          <RapotEditorForm
            student={selectedStudent}
            report={draft}
            hasSavedReport={reportByStudent.has(selectedStudent.id)}
            savedStatus={getReportDisplayStatus(reportByStudent.get(selectedStudent.id))}
            subjects={subjects}
            settings={settings}
            dirty={dirty}
            saving={saving}
            validationError={validationError}
            onChange={(next) => {
              setDraft(next);
              setDirty(true);
              setValidationError('');
            }}
            onSave={handleSave}
          />
        </>
      )}

      {/* Modal Pratinjau A4 Penuh (2 Halaman) */}
      {previewEntry && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewEntry(null);
          }}
        >
          <div
            className="modal-card modal-card--wide"
            role="dialog"
            aria-modal="true"
            aria-labelledby="wb-preview-title"
          >
            <div className="modal-head">
              <div>
                <h2 id="wb-preview-title">
                  Pratinjau A4: {previewEntry.student.fullName}
                </h2>
                <p className="field-hint">
                  Semester {term.semester} ({term.academicYear}) | Format resmi tepat 2 halaman A4
                </p>
              </div>
              <div className="wb-toolbar-actions">
                <button
                  type="button"
                  className="btn btn-solid rapot-btn-sm"
                  onClick={() => {
                    onPrintEntries([previewEntry]);
                  }}
                >
                  <Printer size={16} aria-hidden="true" />
                  <span>Cetak PDF A4</span>
                </button>
                <button
                  type="button"
                  className="rapot-icon-btn"
                  aria-label="Tutup pratinjau"
                  onClick={() => setPreviewEntry(null)}
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="preview-stage">
              <div className="preview-scroll">
                <RapotPrintSheet
                  entries={[previewEntry]}
                  settings={settings}
                  term={term}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
