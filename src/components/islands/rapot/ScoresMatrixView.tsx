import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardEdit,
  FileText,
  Save,
  SlidersHorizontal,
  Table2,
  X,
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
import {
  applyFairScoreCurve,
  buildSubjectDescription,
  calculatePredicate,
  createEmptyReportCard,
  formatPredicateRangeSummary,
  getPredicateThresholds,
  getReportDisplayStatus,
  getReportStatusLabel,
} from '../../../services/rapotLogic';
import { RapotWorkbench } from './RapotWorkbench';
import type { PrintableReportEntry } from './RapotPrintSheet';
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
  initialSubjectId?: string;
  initialMode?: 'matrix' | 'student';
  onSelectStudentId: (studentId: string) => void;
  onSaveReport: (report: ReportCardData, opts?: { silent?: boolean }) => Promise<void>;
  onSaveReportsBatch: (reports: ReportCardData[], message: string) => Promise<void>;
  onPrintEntries: (entries: PrintableReportEntry[]) => void;
  onOpenBatchPrint: (preset?: BatchPrintPreset) => void;
  onOpenStudentsTab: () => void;
}

interface RowDraft {
  kkm: number;
  score: number | null;
  description: string;
  isManualDesc: boolean;
}

export function ScoresMatrixView({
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
  initialSubjectId,
  initialMode = 'matrix',
  onSelectStudentId,
  onSaveReport,
  onSaveReportsBatch,
  onPrintEntries,
  onOpenBatchPrint: _onOpenBatchPrint,
  onOpenStudentsTab,
}: Props) {
  const sortedSubjects = useMemo(
    () => [...subjects].sort((a, b) => a.sortOrder - b.sortOrder),
    [subjects],
  );
  const [viewMode, setViewMode] = useState<'matrix' | 'student'>(initialMode);
  const [startInEditor, setStartInEditor] = useState(
    initialMode === 'student' && Boolean(initialStudentId),
  );
  const [selectedSubjectId, setSelectedSubjectId] = useState(
    initialSubjectId || sortedSubjects[0]?.id || '',
  );
  const [classFilter, setClassFilter] = useState(initialClassFilter);
  const [search, setSearch] = useState('');
  const [draftRows, setDraftRows] = useState<Record<string, RowDraft>>({});
  const [dirtyStudentIds, setDirtyStudentIds] = useState<Set<string>>(() => new Set());
  const [saving, setSaving] = useState(false);
  const [statusError, setStatusError] = useState('');

  // Modal Katrol Nilai (Adil)
  const [katrolOpen, setKatrolOpen] = useState(false);
  const [katrolMin, setKatrolMin] = useState('75');
  const [katrolMax, setKatrolMax] = useState('95');
  const [katrolError, setKatrolError] = useState('');

  useEffect(() => {
    setViewMode(initialMode);
    setStartInEditor(initialMode === 'student' && Boolean(initialStudentId));
  }, [initialMode, initialStudentId]);

  useEffect(() => {
    if (initialClassFilter) setClassFilter(initialClassFilter);
  }, [initialClassFilter]);

  useEffect(() => {
    if (initialSubjectId) {
      setSelectedSubjectId(initialSubjectId);
    } else if (!sortedSubjects.some((s) => s.id === selectedSubjectId) && sortedSubjects[0]) {
      setSelectedSubjectId(sortedSubjects[0].id);
    }
  }, [initialSubjectId, selectedSubjectId, sortedSubjects]);

  useEffect(() => {
    if (!katrolOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setKatrolOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [katrolOpen]);

  const thresholds = useMemo(() => getPredicateThresholds(settings), [settings]);
  const classMap = useMemo(() => new Map(classes.map((c) => [c.id, c])), [classes]);
  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);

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

  const activeSubject = useMemo(
    () => sortedSubjects.find((s) => s.id === selectedSubjectId) ?? sortedSubjects[0] ?? null,
    [selectedSubjectId, sortedSubjects],
  );

  const accessibleStudents = useMemo(() => {
    return students
      .filter((s) => s.status === 'active')
      .filter((s) => (user.role === 'admin' ? true : visibleClassIds.has(s.classId)))
      .sort((a, b) => a.nis.localeCompare(b.nis));
  }, [students, user.role, visibleClassIds]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return accessibleStudents.filter((s) => {
      if (classFilter !== 'all' && s.classId !== classFilter) return false;
      if (!q) return true;
      return s.fullName.toLowerCase().includes(q) || s.nis.toLowerCase().includes(q);
    });
  }, [accessibleStudents, classFilter, search]);

  // Sinkronkan draft tabel ketika mapel atau semester berubah
  useEffect(() => {
    if (!activeSubject) return;
    const next: Record<string, RowDraft> = {};
    for (const student of accessibleStudents) {
      const rep = reportByStudent.get(student.id);
      const found = rep?.scores.find((item) => item.subjectId === activeSubject.id);
      next[student.id] = {
        kkm: found?.kkm ?? activeSubject.kkmDefault,
        score: found?.score ?? null,
        description: found?.description ?? '',
        isManualDesc: found?.isManualDesc ?? false,
      };
    }
    setDraftRows(next);
    setDirtyStudentIds(new Set());
    setStatusError('');
  }, [activeSubject?.id, term.id, accessibleStudents, reportByStudent]);

  function updateRow(student: StudentRecord, patch: Partial<RowDraft>) {
    if (!activeSubject) return;
    setDraftRows((prev) => {
      const current = prev[student.id] ?? {
        kkm: activeSubject.kkmDefault,
        score: null,
        description: '',
        isManualDesc: false,
      };
      const merged: RowDraft = { ...current, ...patch };
      const predicate = calculatePredicate(merged.score, merged.kkm, thresholds);
      if (!merged.isManualDesc && patch.description === undefined) {
        merged.description = predicate
          ? buildSubjectDescription(
              student.fullName,
              predicate,
              activeSubject.competencyTemplate,
              settings.subjectPatternTemplate,
            )
          : '';
      }
      return { ...prev, [student.id]: merged };
    });
    setDirtyStudentIds((prev) => {
      const next = new Set(prev);
      next.add(student.id);
      return next;
    });
  }

  function handleScoreInput(student: StudentRecord, raw: string) {
    const parsed = raw === '' ? null : Number(raw);
    const clamped =
      parsed === null || Number.isNaN(parsed)
        ? null
        : Math.max(0, Math.min(100, Math.round(parsed)));
    updateRow(student, { score: clamped });
  }

  function handleKkmInput(student: StudentRecord, raw: string) {
    const parsed = Number(raw);
    const nextKkm = Number.isNaN(parsed) ? 70 : Math.max(1, Math.min(100, Math.round(parsed)));
    updateRow(student, { kkm: nextKkm });
  }

  function handleApplyKatrol() {
    if (!activeSubject) return;
    setKatrolError('');
    const minNum = Number(katrolMin);
    const maxNum = Number(katrolMax);
    if (
      !Number.isFinite(minNum) ||
      !Number.isFinite(maxNum) ||
      minNum < 0 ||
      maxNum > 100 ||
      minNum >= maxNum
    ) {
      setKatrolError('Target minimum harus lebih kecil dari target maksimum (rentang 0 sampai 100).');
      return;
    }

    const currentScores = filteredStudents.map((s) => draftRows[s.id]?.score ?? null);
    if (currentScores.every((v) => v === null)) {
      setKatrolError('Belum ada nilai yang diisi pada daftar santri yang ditampilkan.');
      return;
    }

    const curved = applyFairScoreCurve(currentScores, minNum, maxNum);
    setDraftRows((prev) => {
      const next = { ...prev };
      filteredStudents.forEach((student, idx) => {
        const nextVal = curved[idx];
        if (nextVal === null) return;
        const cur = next[student.id] ?? {
          kkm: activeSubject.kkmDefault,
          score: null,
          description: '',
          isManualDesc: false,
        };
        const pred = calculatePredicate(nextVal, cur.kkm, thresholds);
        next[student.id] = {
          ...cur,
          score: nextVal,
          description: cur.isManualDesc
            ? cur.description
            : buildSubjectDescription(
                student.fullName,
                pred,
                activeSubject.competencyTemplate,
                settings.subjectPatternTemplate,
              ),
        };
      });
      return next;
    });

    setDirtyStudentIds((prev) => {
      const next = new Set(prev);
      filteredStudents.forEach((s, idx) => {
        if (curved[idx] !== null) next.add(s.id);
      });
      return next;
    });
    setKatrolOpen(false);
  }

  async function handleSaveAll(markFinalIfComplete = false) {
    if (!activeSubject) return;
    const targets = accessibleStudents.filter((s) => dirtyStudentIds.has(s.id));
    if (targets.length === 0) return;

    setSaving(true);
    setStatusError('');
    try {
      const payloads: ReportCardData[] = targets.map((student) => {
        const cls = classMap.get(student.classId);
        const teacherName = (cls && userMap.get(cls.teacherId)?.fullName) || user.fullName;
        const base =
          reportByStudent.get(student.id) ??
          createEmptyReportCard({
            student,
            termId: term.id,
            subjects: sortedSubjects,
            teacherName,
            settings,
          });

        const row = draftRows[student.id];
        const pred = calculatePredicate(row.score, row.kkm, thresholds);
        const mergedScores = sortedSubjects.map((sub) => {
          const existing = base.scores.find((s) => s.subjectId === sub.id);
          if (sub.id !== activeSubject.id) {
            return (
              existing ?? {
                subjectId: sub.id,
                subjectName: sub.name,
                kkm: sub.kkmDefault,
                score: null,
                predicate: '' as const,
                description: '',
                isManualDesc: false,
                sortOrder: sub.sortOrder,
              }
            );
          }
          return {
            subjectId: sub.id,
            subjectName: sub.name,
            kkm: row.kkm,
            score: row.score,
            predicate: pred,
            description: row.description,
            isManualDesc: row.isManualDesc,
            sortOrder: sub.sortOrder,
          };
        });

        const allFilled = mergedScores.every((item) => item.score !== null);
        const nextStatus =
          markFinalIfComplete && allFilled ? 'final' : base.status === 'final' && !allFilled ? 'draft' : base.status;

        return {
          ...base,
          status: nextStatus,
          scores: mergedScores,
          teacherNameSnapshot: teacherName,
          headNameSnapshot: settings.headName,
        };
      });

      await onSaveReportsBatch(
        payloads,
        `Nilai "${activeSubject.name}" tersimpan untuk ${payloads.length} santri.`,
      );
      setDirtyStudentIds(new Set());
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Gagal menyimpan nilai.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="er-stack rapot-no-print">
      <div className="er-page-head">
        <div className="wb-heading">
          <h1 className="er-title-with-icon">
            <ClipboardEdit size={24} aria-hidden="true" />
            <span>Input nilai &amp; deskripsi</span>
          </h1>
          <p>
            Rentang predikat aktif: {formatPredicateRangeSummary(thresholds)}. Pilih isi cepat
            per mapel atau rekap &amp; editor lengkap per santri.
          </p>
        </div>

        <div className="wb-toolbar-actions">
          <div className="wb-view-switch" role="group" aria-label="Mode pengisian nilai">
            <button
              type="button"
              className="wb-view-btn"
              aria-pressed={viewMode === 'matrix'}
              onClick={() => setViewMode('matrix')}
            >
              <Table2 size={15} aria-hidden="true" />
              <span>Tabel per mapel</span>
            </button>
            <button
              type="button"
              className="wb-view-btn"
              aria-pressed={viewMode === 'student'}
              onClick={() => {
                setStartInEditor(false);
                setViewMode('student');
              }}
            >
              <FileText size={15} aria-hidden="true" />
              <span>Tabel per santri</span>
            </button>
          </div>

          {viewMode === 'matrix' && (
            <>
              <button
                type="button"
                className="btn btn-quiet rapot-btn-sm"
                disabled={filteredStudents.length === 0}
                onClick={() => {
                  setKatrolError('');
                  setKatrolOpen(true);
                }}
              >
                <SlidersHorizontal size={16} aria-hidden="true" />
                <span>Katrol nilai (adil)</span>
              </button>

              <button
                type="button"
                className="btn rapot-btn-primary rapot-btn-sm"
                disabled={saving || dirtyStudentIds.size === 0}
                aria-busy={saving}
                onClick={() => void handleSaveAll(false)}
              >
                <Save size={16} aria-hidden="true" />
                <span>
                  {saving
                    ? 'Menyimpan...'
                    : dirtyStudentIds.size > 0
                      ? `Simpan ${dirtyStudentIds.size} perubahan`
                      : 'Semua tersimpan'}
                </span>
              </button>
            </>
          )}
        </div>
      </div>

      {viewMode === 'student' ? (
        <RapotWorkbench
          user={user}
          settings={settings}
          term={term}
          users={users}
          classes={classes}
          students={students}
          subjects={subjects}
          reports={reports}
          initialStudentId={initialStudentId}
          initialClassFilter={classFilter}
          startInEditor={startInEditor}
          onSelectStudentId={onSelectStudentId}
          onSaveReport={async (rep) => {
            await onSaveReport(rep);
          }}
          onPrintEntries={onPrintEntries}
          onOpenStudentsTab={onOpenStudentsTab}
        />
      ) : (
        <>
      {/* Filter Mapel + Kelas + Cari ala referensi */}
      <section className="wb-panel" aria-label="Filter mata pelajaran dan kelas">
        <div className="mgr-filter-row">
          <div className="field">
            <label htmlFor="mx-subject">Muatan pelajaran aktif</label>
            <select
              id="mx-subject"
              className="input"
              value={activeSubject?.id ?? ''}
              onChange={(e) => {
                if (
                  dirtyStudentIds.size > 0 &&
                  !window.confirm('Ada perubahan nilai yang belum disimpan. Pindah mapel sekarang?')
                ) {
                  return;
                }
                setSelectedSubjectId(e.target.value);
              }}
            >
              {sortedSubjects.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.name} (KKM {sub.kkmDefault})
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="mx-class">Filter kelas</label>
            <select
              id="mx-class"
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
            <label htmlFor="mx-search">Cari nama santri atau NIS</label>
            <input
              id="mx-search"
              type="search"
              className="input"
              placeholder="Ketik nama atau nomor induk"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {activeSubject && (
          <div className="er-info-strip">
            <span>
              Template kompetensi: <strong>{activeSubject.competencyTemplate}</strong>
            </span>
            {dirtyStudentIds.size > 0 && (
              <button
                type="button"
                className="wb-inline-btn"
                disabled={saving}
                onClick={() => void handleSaveAll(true)}
              >
                <CheckCircle2 size={15} aria-hidden="true" />
                <span>Simpan &amp; tandai siap cetak bila lengkap</span>
              </button>
            )}
          </div>
        )}

        {statusError && (
          <div className="form-status" data-tone="error" role="alert">
            {statusError}
          </div>
        )}

        {accessibleStudents.length === 0 ? (
          <div className="state-box">
            <h3>Belum ada data santri aktif</h3>
            <p>Tambahkan santri di menu Kelas &amp; Santri agar dapat mulai mengisi nilai.</p>
            <button
              type="button"
              className="btn rapot-btn-primary rapot-btn-sm"
              onClick={onOpenStudentsTab}
            >
              Buka Kelas &amp; Santri
            </button>
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="state-box">
            <h3>Tidak ada santri cocok dengan filter</h3>
            <p>Ubah kata kunci pencarian atau pilih semua kelas.</p>
          </div>
        ) : (
          <div className="mgr-table-wrap">
            <table className="mgr-table er-sheet-table">
              <thead>
                <tr>
                  <th style={{ width: '40px' }}>No</th>
                  <th style={{ minWidth: '165px' }}>Nama santri</th>
                  <th style={{ width: '88px' }}>Kelas</th>
                  <th style={{ width: '82px' }}>KKM</th>
                  <th style={{ width: '86px' }}>Nilai</th>
                  <th style={{ width: '68px' }}>Predikat</th>
                  <th style={{ minWidth: '240px' }}>Deskripsi capaian</th>
                  <th style={{ width: '96px' }}>Status</th>
                  <th style={{ width: '78px' }}>Detail</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map((student, idx) => {
                  const row = draftRows[student.id] ?? {
                    kkm: activeSubject?.kkmDefault ?? 70,
                    score: null,
                    description: '',
                    isManualDesc: false,
                  };
                  const pred = calculatePredicate(row.score, row.kkm, thresholds);
                  const rep = reportByStudent.get(student.id);
                  const st = getReportDisplayStatus(rep);
                  const isDirty = dirtyStudentIds.has(student.id);
                  const clsName = classMap.get(student.classId)?.name || '-';

                  return (
                    <tr key={student.id} data-dirty={isDirty ? 'true' : undefined}>
                      <td className="num">{idx + 1}</td>
                      <td>
                        <strong>{student.fullName}</strong>
                        <div className="er-cell-sub num">{student.nis}</div>
                      </td>
                      <td>{clsName}</td>
                      <td>
                        <input
                          type="number"
                          min={1}
                          max={100}
                          aria-label={`KKM ${student.fullName}`}
                          className="input num er-cell-input er-cell-score"
                          value={row.kkm}
                          onChange={(e) => handleKkmInput(student, e.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          placeholder="0-100"
                          aria-label={`Nilai ${student.fullName}`}
                          className="input num er-cell-input er-cell-score"
                          value={row.score ?? ''}
                          onChange={(e) => handleScoreInput(student, e.target.value)}
                        />
                      </td>
                      <td>
                        <span className="er-pred-badge" data-pred={pred || 'empty'}>
                          {pred || '-'}
                        </span>
                      </td>
                      <td>
                        <div className="er-desc-cell">
                          <textarea
                            rows={2}
                            aria-label={`Deskripsi ${student.fullName}`}
                            className="input er-cell-textarea"
                            value={row.description}
                            placeholder="Otomatis terisi saat nilai diketik"
                            onChange={(e) =>
                              updateRow(student, {
                                description: e.target.value,
                                isManualDesc: true,
                              })
                            }
                          />
                          {row.isManualDesc && activeSubject && (
                            <button
                              type="button"
                              className="er-mini-link"
                              onClick={() =>
                                updateRow(student, {
                                  isManualDesc: false,
                                  description: pred
                                    ? buildSubjectDescription(
                                        student.fullName,
                                        pred,
                                        activeSubject.competencyTemplate,
                                        settings.subjectPatternTemplate,
                                      )
                                    : '',
                                })
                              }
                            >
                              Kembalikan otomatis
                            </button>
                          )}
                        </div>
                      </td>
                      <td>
                        <span className="status-tag" data-status={st}>
                          {getReportStatusLabel(st)}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="wb-inline-btn"
                          onClick={() => {
                            onSelectStudentId(student.id);
                            setStartInEditor(true);
                            setViewMode('student');
                          }}
                        >
                          Buka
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

      {/* Modal Katrol Nilai Adil (Interpolasi Linier) */}
      {katrolOpen && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setKatrolOpen(false);
          }}
        >
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-katrol-title"
          >
            <div className="modal-head">
              <h2 id="modal-katrol-title">Katrol nilai adil ({activeSubject?.name})</h2>
              <button
                type="button"
                className="wb-inline-btn"
                aria-label="Tutup modal katrol nilai"
                onClick={() => setKatrolOpen(false)}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <p className="field-hint">
              Menyesuaikan seluruh nilai terisi pada daftar santri yang sedang ditampilkan ke
              rentang target secara proporsional (interpolasi linier) tanpa mengubah urutan
              peringkat santri.
            </p>

            <div className="field-row">
              <div className="field">
                <label htmlFor="katrol-min">Target nilai minimum</label>
                <input
                  id="katrol-min"
                  type="number"
                  min={0}
                  max={99}
                  className="input num"
                  value={katrolMin}
                  onChange={(e) => setKatrolMin(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="katrol-max">Target nilai maksimum</label>
                <input
                  id="katrol-max"
                  type="number"
                  min={1}
                  max={100}
                  className="input num"
                  value={katrolMax}
                  onChange={(e) => setKatrolMax(e.target.value)}
                />
              </div>
            </div>

            {katrolError && (
              <div className="form-status" data-tone="error" role="alert">
                {katrolError}
              </div>
            )}

            <div className="form-actions form-actions-end">
              <button
                type="button"
                className="btn btn-quiet rapot-btn-sm"
                onClick={() => setKatrolOpen(false)}
              >
                Batal
              </button>
              <button
                type="button"
                className="btn rapot-btn-primary rapot-btn-sm"
                onClick={handleApplyKatrol}
              >
                Terapkan katrol
              </button>
            </div>
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
}
