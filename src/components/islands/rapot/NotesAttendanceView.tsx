import { useEffect, useMemo, useState } from 'react';
import { Layers, Save, Wand2 } from 'lucide-react';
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
  buildDefaultTeacherNote,
  createEmptyReportCard,
} from '../../../services/rapotLogic';

interface Props {
  user: RapotUser;
  settings: InstitutionSettings;
  term: AcademicTerm;
  users: RapotUser[];
  classes: ClassRoom[];
  students: StudentRecord[];
  subjects: SubjectMaster[];
  reports: ReportCardData[];
  onSaveReportsBatch: (reports: ReportCardData[], message: string) => Promise<void>;
}

interface NoteRowDraft {
  sickDays: number;
  permitDays: number;
  absentDays: number;
  teacherNote: string;
}

export function NotesAttendanceView({
  user,
  settings,
  term,
  users,
  classes,
  students,
  subjects,
  reports,
  onSaveReportsBatch,
}: Props) {
  const [classFilter, setClassFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState<Record<string, NoteRowDraft>>({});
  const [dirtyIds, setDirtyIds] = useState<Set<string>>(() => new Set());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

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

  useEffect(() => {
    const next: Record<string, NoteRowDraft> = {};
    for (const s of accessibleStudents) {
      const rep = reportByStudent.get(s.id);
      next[s.id] = {
        sickDays: rep?.sickDays ?? 0,
        permitDays: rep?.permitDays ?? 0,
        absentDays: rep?.absentDays ?? 0,
        teacherNote:
          rep?.teacherNote ??
          buildDefaultTeacherNote(
            s.nickname || s.fullName,
            settings.defaultNoteTemplate,
            s.fullName,
          ),
      };
    }
    setRows(next);
    setDirtyIds(new Set());
    setError('');
  }, [accessibleStudents, reportByStudent, settings.defaultNoteTemplate, term.id]);

  function parseNonNeg(raw: string): number {
    const n = Number(raw);
    if (raw === '' || Number.isNaN(n) || n < 0) return 0;
    return Math.floor(n);
  }

  function patchRow(studentId: string, patch: Partial<NoteRowDraft>) {
    setRows((prev) => {
      const cur = prev[studentId];
      if (!cur) return prev;
      return { ...prev, [studentId]: { ...cur, ...patch } };
    });
    setDirtyIds((prev) => {
      const next = new Set(prev);
      next.add(studentId);
      return next;
    });
  }

  function fillTemplatesAll() {
    setRows((prev) => {
      const next = { ...prev };
      for (const s of filteredStudents) {
        const cur = next[s.id];
        if (!cur) continue;
        next[s.id] = {
          ...cur,
          teacherNote: buildDefaultTeacherNote(
            s.nickname || s.fullName,
            settings.defaultNoteTemplate,
            s.fullName,
          ),
        };
      }
      return next;
    });
    setDirtyIds((prev) => {
      const next = new Set(prev);
      for (const s of filteredStudents) next.add(s.id);
      return next;
    });
  }

  async function handleSave() {
    const targets = accessibleStudents.filter((s) => dirtyIds.has(s.id));
    if (targets.length === 0) return;

    setSaving(true);
    setError('');
    try {
      const payloads: ReportCardData[] = targets.map((student) => {
        const cls = classMap.get(student.classId);
        const teacherName = (cls && userMap.get(cls.teacherId)?.fullName) || user.fullName;
        const base =
          reportByStudent.get(student.id) ??
          createEmptyReportCard({
            student,
            termId: term.id,
            subjects,
            teacherName,
            settings,
          });
        const row = rows[student.id];
        return {
          ...base,
          sickDays: row.sickDays,
          permitDays: row.permitDays,
          absentDays: row.absentDays,
          teacherNote: row.teacherNote,
          teacherNameSnapshot: teacherName,
          headNameSnapshot: settings.headName,
        };
      });

      await onSaveReportsBatch(
        payloads,
        `Catatan & kehadiran tersimpan untuk ${payloads.length} santri.`,
      );
      setDirtyIds(new Set());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan catatan & kehadiran.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="er-stack rapot-no-print">
      <div className="er-page-head">
        <div className="wb-heading">
          <h1 className="er-title-with-icon">
            <Layers size={24} aria-hidden="true" />
            <span>Catatan &amp; kehadiran</span>
          </h1>
          <p>
            Bagian D (Catatan &amp; doa guru) dan Bagian E (Ketidakhadiran sakit, izin, tanpa
            keterangan). Nilai 0 otomatis dicetak sebagai tanda &quot;-&quot;.
          </p>
        </div>

        <div className="wb-toolbar-actions">
          <button
            type="button"
            className="btn btn-quiet rapot-btn-sm"
            disabled={filteredStudents.length === 0}
            onClick={fillTemplatesAll}
          >
            <Wand2 size={16} aria-hidden="true" />
            <span>Terapkan template doa</span>
          </button>

          <button
            type="button"
            className="btn rapot-btn-primary rapot-btn-sm"
            disabled={saving || dirtyIds.size === 0}
            aria-busy={saving}
            onClick={() => void handleSave()}
          >
            <Save size={16} aria-hidden="true" />
            <span>
              {saving
                ? 'Menyimpan...'
                : dirtyIds.size > 0
                  ? `Simpan ${dirtyIds.size} perubahan`
                  : 'Semua tersimpan'}
            </span>
          </button>
        </div>
      </div>

      <section className="wb-panel">
        <div className="field-row">
          <div className="field">
            <label htmlFor="nt-search">Cari nama santri atau NIS</label>
            <input
              id="nt-search"
              type="search"
              className="input"
              placeholder="Ketik nama atau nomor induk"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="nt-class">Filter kelas</label>
            <select
              id="nt-class"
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
        </div>

        {error && (
          <div className="form-status" data-tone="error" role="alert">
            {error}
          </div>
        )}

        {filteredStudents.length === 0 ? (
          <div className="state-box">
            <h3>Tidak ada santri yang cocok</h3>
            <p>Ubah filter pencarian atau kelas untuk menampilkan daftar santri.</p>
          </div>
        ) : (
          <div className="mgr-table-wrap">
            <table className="mgr-table er-sheet-table">
              <thead>
                <tr>
                  <th style={{ width: '48px' }}>No</th>
                  <th style={{ minWidth: '185px' }}>Nama santri</th>
                  <th style={{ width: '82px' }}>Sakit</th>
                  <th style={{ width: '82px' }}>Izin</th>
                  <th style={{ width: '88px' }}>Alpa</th>
                  <th style={{ minWidth: '340px' }}>Catatan &amp; doa guru kelas</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map((student, idx) => {
                  const row = rows[student.id];
                  if (!row) return null;
                  const clsName = classMap.get(student.classId)?.name || '-';
                  return (
                    <tr key={student.id} data-dirty={dirtyIds.has(student.id) ? 'true' : undefined}>
                      <td className="num">{idx + 1}</td>
                      <td>
                        <strong>{student.fullName}</strong>
                        <div className="er-cell-sub">
                          {student.nis} | {clsName}
                        </div>
                      </td>
                      <td>
                        <input
                          type="number"
                          min={0}
                          aria-label={`Sakit ${student.fullName}`}
                          className="input num er-cell-input"
                          value={row.sickDays}
                          onChange={(e) =>
                            patchRow(student.id, { sickDays: parseNonNeg(e.target.value) })
                          }
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min={0}
                          aria-label={`Izin ${student.fullName}`}
                          className="input num er-cell-input"
                          value={row.permitDays}
                          onChange={(e) =>
                            patchRow(student.id, { permitDays: parseNonNeg(e.target.value) })
                          }
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min={0}
                          aria-label={`Tanpa keterangan ${student.fullName}`}
                          className="input num er-cell-input"
                          value={row.absentDays}
                          onChange={(e) =>
                            patchRow(student.id, { absentDays: parseNonNeg(e.target.value) })
                          }
                        />
                      </td>
                      <td>
                        <div className="er-desc-cell">
                          <textarea
                            rows={2}
                            aria-label={`Catatan guru ${student.fullName}`}
                            className="input er-cell-textarea"
                            value={row.teacherNote}
                            onChange={(e) =>
                              patchRow(student.id, { teacherNote: e.target.value })
                            }
                          />
                          <button
                            type="button"
                            className="er-mini-link"
                            onClick={() =>
                              patchRow(student.id, {
                                teacherNote: buildDefaultTeacherNote(
                                  student.nickname || student.fullName,
                                  settings.defaultNoteTemplate,
                                  student.fullName,
                                ),
                              })
                            }
                          >
                            Isi ulang template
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
    </div>
  );
}
