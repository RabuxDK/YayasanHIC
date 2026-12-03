import { useEffect, useMemo, useState } from 'react';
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
  createEmptyReportCard,
  getReportDisplayStatus,
  getReportStatusLabel,
} from '../../../services/rapotLogic';
import { RapotEditorForm } from './RapotEditorForm';
import { RapotPrintSheet, type PrintableReportEntry } from './RapotPrintSheet';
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
  initialStudentId: string;
  initialClassFilter?: string;
  onSelectStudentId: (studentId: string) => void;
  onSaveReport: (report: ReportCardData) => Promise<void>;
  onPrintEntries: (entries: PrintableReportEntry[]) => void;
  onOpenBatchPrint: (preset?: BatchPrintPreset) => void;
  onOpenStudentsTab: () => void;
}

type ViewMode = 'split' | 'editor' | 'preview';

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
  onSelectStudentId,
  onSaveReport,
  onPrintEntries,
  onOpenBatchPrint,
  onOpenStudentsTab,
}: Props) {
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState(initialClassFilter);
  const [statusFilter, setStatusFilter] = useState<'all' | ReportDisplayStatus>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('split');
  const [saving, setSaving] = useState(false);
  const [validationError, setValidationError] = useState('');
  const [draft, setDraft] = useState<ReportCardData | null>(null);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    setClassFilter(initialClassFilter);
  }, [initialClassFilter]);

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
      if (item.termId === term.id) {
        map.set(item.studentId, item);
      }
    }
    return map;
  }, [reports, term.id]);

  const accessibleStudents = useMemo(() => {
    return students
      .filter((s) => s.status === 'active')
      .filter((s) => (user.role === 'admin' ? true : visibleClassIds.has(s.classId)))
      .sort((a, b) => a.nis.localeCompare(b.nis));
  }, [students, user.role, visibleClassIds]);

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
      filteredStudents.find((s) => s.id === initialStudentId) ??
      accessibleStudents.find((s) => s.id === initialStudentId) ??
      filteredStudents[0] ??
      null
    );
  }, [accessibleStudents, filteredStudents, initialStudentId]);

  const selectedTeacherName = useMemo(() => {
    if (!selectedStudent) return user.fullName;
    const cls = classMap.get(selectedStudent.classId);
    const teacher = cls ? userMap.get(cls.teacherId) : undefined;
    return teacher?.fullName || user.fullName;
  }, [classMap, selectedStudent, user.fullName, userMap]);

  useEffect(() => {
    if (!selectedStudent) {
      setDraft(null);
      setDirty(false);
      return;
    }
    if (selectedStudent.id !== initialStudentId) {
      onSelectStudentId(selectedStudent.id);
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
  }, [
    selectedStudent?.id,
    term.id,
    reportByStudent,
    subjects,
    selectedTeacherName,
    settings,
  ]);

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

  return (
    <div className="rapot-no-print">
      <div className="wb-toolbar">
        <div className="wb-heading">
          <h1>Penilaian dan cetak rapot</h1>
          <p>
            Semester {term.semester}, Tahun Ajaran {term.academicYear}.{' '}
            {accessibleStudents.length} santri aktif pada akses akun Anda.
          </p>
        </div>

        <div className="wb-toolbar-actions">
          <div className="wb-view-switch" role="group" aria-label="Mode tampilan kerja">
            <button
              type="button"
              className="wb-view-btn"
              aria-pressed={viewMode === 'split'}
              onClick={() => setViewMode('split')}
            >
              Berdampingan
            </button>
            <button
              type="button"
              className="wb-view-btn"
              aria-pressed={viewMode === 'editor'}
              onClick={() => setViewMode('editor')}
            >
              Editor
            </button>
            <button
              type="button"
              className="wb-view-btn"
              aria-pressed={viewMode === 'preview'}
              onClick={() => setViewMode('preview')}
            >
              Pratinjau A4
            </button>
          </div>

          <button
            type="button"
            className="btn btn-quiet rapot-btn-sm"
            disabled={accessibleStudents.length === 0}
            onClick={() =>
              onOpenBatchPrint({
                classId: classFilter,
                status: statusFilter,
              })
            }
          >
            Pilih cetak batch
          </button>

          <button
            type="button"
            className="btn btn-solid rapot-btn-sm"
            disabled={!selectedStudent || !draft}
            onClick={handlePrintCurrent}
          >
            Cetak PDF A4
          </button>
        </div>
      </div>

      {accessibleStudents.length === 0 ? (
        <div className="state-box">
          <h2>Belum ada santri di kelas binaan</h2>
          <p>
            Tambahkan data santri atau impor daftar CSV terlebih dahulu agar formulir penilaian bisa
            digunakan.
          </p>
          <button
            type="button"
            className="btn rapot-btn-primary rapot-btn-sm"
            onClick={onOpenStudentsTab}
          >
            Kelola data santri
          </button>
        </div>
      ) : (
        <div className="wb-grid">
          <aside className="wb-sidebar" aria-label="Daftar santri">
            <div className="wb-sidebar-controls">
              <div className="field">
                <label htmlFor="wb-search">Cari santri</label>
                <input
                  id="wb-search"
                  type="search"
                  className="input"
                  placeholder="Nama atau nomor induk"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <div className="field-row">
                <div className="field">
                  <label htmlFor="wb-class">Kelas</label>
                  <select
                    id="wb-class"
                    className="input"
                    value={classFilter}
                    onChange={(e) => setClassFilter(e.target.value)}
                  >
                    <option value="all">Semua</option>
                    {visibleClasses.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        {cls.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="wb-status">Status</label>
                  <select
                    id="wb-status"
                    className="input"
                    value={statusFilter}
                    onChange={(e) =>
                      setStatusFilter(e.target.value as 'all' | ReportDisplayStatus)
                    }
                  >
                    <option value="all">Semua</option>
                    <option value="ungraded">Belum dinilai</option>
                    <option value="draft">Draft</option>
                    <option value="final">Siap cetak</option>
                  </select>
                </div>
              </div>
            </div>

            {filteredStudents.length === 0 ? (
              <div className="field-hint">
                Tidak ada santri yang cocok dengan filter pencarian saat ini.
              </div>
            ) : (
              <ul className="wb-student-list">
                {filteredStudents.map((student) => {
                  const rep = reportByStudent.get(student.id);
                  const st = getReportDisplayStatus(rep);
                  const clsName = classMap.get(student.classId)?.name || 'Tanpa kelas';
                  const isSelected = selectedStudent?.id === student.id;
                  return (
                    <li key={student.id}>
                      <button
                        type="button"
                        className="wb-student-btn"
                        aria-current={isSelected ? 'true' : undefined}
                        onClick={() => onSelectStudentId(student.id)}
                      >
                        <div className="wb-student-row">
                          <span className="wb-student-name">{student.fullName}</span>
                          <span className="status-tag" data-status={st}>
                            {getReportStatusLabel(st)}
                          </span>
                        </div>
                        <span className="wb-student-meta">
                          {student.nis} | Kelas {clsName}
                          {student.defaultJilid ? ` | Jilid ${student.defaultJilid}` : ''}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </aside>

          {selectedStudent && draft ? (
            <div className="wb-workspace" data-mode={viewMode}>
              {(viewMode === 'split' || viewMode === 'editor') && (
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
              )}

              {(viewMode === 'split' || viewMode === 'preview') && (
                <section className="preview-stage" aria-label="Pratinjau dokumen cetak A4">
                  <div className="preview-stage-head">
                    <span>Pratinjau A4 (2 halaman) untuk {selectedStudent.fullName}</span>
                    <span>Guru kelas: {selectedTeacherName}</span>
                  </div>
                  <div className="preview-scroll">
                    <RapotPrintSheet
                      entries={[
                        {
                          student: selectedStudent,
                          report: draft,
                          teacherName: selectedTeacherName,
                        },
                      ]}
                      settings={settings}
                      term={term}
                    />
                  </div>
                </section>
              )}
            </div>
          ) : (
            <div className="state-box">
              <h2>Pilih santri dari daftar</h2>
              <p>Pilih salah satu santri di sisi kiri untuk membuka formulir penilaian dan pratinjau A4.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
