import { useEffect, useMemo, useState } from 'react';
import { Award, Save } from 'lucide-react';
import type {
  AcademicTerm,
  AttitudeLevel,
  ClassRoom,
  InstitutionSettings,
  PredicateGrade,
  RapotUser,
  ReportCardData,
  SocialRatings,
  SpiritualRatings,
  StudentRecord,
  SubjectMaster,
} from '../../../types/rapot';
import {
  ATTITUDE_LEVELS,
  PREDICATE_OPTIONS,
  buildSocialDescription,
  buildSpiritualDescription,
  createEmptyReportCard,
  formatTahsinFromJilid,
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

interface AttitudeRowDraft {
  spiritual: SpiritualRatings;
  social: SocialRatings;
  tahsinCapaian: string;
  tahsinHalAyat: string;
  tahsinPredicate: PredicateGrade | '';
  tahfidzCapaian: string;
  tahfidzAyat: string;
  tahfidzPredicate: PredicateGrade | '';
}

export function AttitudeQuranView({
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
  const [subTab, setSubTab] = useState<'quran' | 'attitude'>('quran');
  const [classFilter, setClassFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState<Record<string, AttitudeRowDraft>>({});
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
    const next: Record<string, AttitudeRowDraft> = {};
    for (const s of accessibleStudents) {
      const rep = reportByStudent.get(s.id);
      next[s.id] = {
        spiritual: rep?.spiritualRatings ?? {
          ibadah: 'baik',
          bersyukur: 'baik',
          berdoa: 'baik',
          toleransi: 'baik',
        },
        social: rep?.socialRatings ?? {
          santun: 'baik',
          jujur: 'baik',
          disiplin: 'baik',
          responsif: 'baik',
          peduli: 'baik',
          tanggungJawab: 'baik',
        },
        tahsinCapaian: rep?.tahsinCapaian ?? formatTahsinFromJilid(s.defaultJilid),
        tahsinHalAyat: rep?.tahsinHalAyat ?? '',
        tahsinPredicate: rep?.tahsinPredicate ?? '',
        tahfidzCapaian: rep?.tahfidzCapaian ?? '',
        tahfidzAyat: rep?.tahfidzAyat ?? '',
        tahfidzPredicate: rep?.tahfidzPredicate ?? '',
      };
    }
    setRows(next);
    setDirtyIds(new Set());
    setError('');
  }, [accessibleStudents, reportByStudent, term.id]);

  function patchRow(studentId: string, updater: (cur: AttitudeRowDraft) => AttitudeRowDraft) {
    setRows((prev) => {
      const cur = prev[studentId];
      if (!cur) return prev;
      return { ...prev, [studentId]: updater(cur) };
    });
    setDirtyIds((prev) => {
      const next = new Set(prev);
      next.add(studentId);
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
          spiritualRatings: row.spiritual,
          spiritualDesc: base.spiritualManual
            ? base.spiritualDesc
            : buildSpiritualDescription(
                student.fullName,
                row.spiritual,
                settings.spiritualTemplate,
              ),
          socialRatings: row.social,
          socialDesc: base.socialManual
            ? base.socialDesc
            : buildSocialDescription(student.fullName, row.social, settings.socialTemplate),
          tahsinCapaian: row.tahsinCapaian,
          tahsinHalAyat: row.tahsinHalAyat,
          tahsinPredicate: row.tahsinPredicate,
          tahfidzCapaian: row.tahfidzCapaian,
          tahfidzAyat: row.tahfidzAyat,
          tahfidzPredicate: row.tahfidzPredicate,
          teacherNameSnapshot: teacherName,
          headNameSnapshot: settings.headName,
        };
      });

      await onSaveReportsBatch(
        payloads,
        `Data sikap & capaian Al-Qur'an tersimpan untuk ${payloads.length} santri.`,
      );
      setDirtyIds(new Set());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan data.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="er-stack rapot-no-print">
      <div className="er-page-head">
        <div className="wb-heading">
          <h1 className="er-title-with-icon">
            <Award size={24} aria-hidden="true" />
            <span>Sikap &amp; capaian Al-Qur'an</span>
          </h1>
          <p>
            Pengisian cepat Bagian A (Sikap Spiritual &amp; Sosial) dan Bagian B (Tahsin &amp;
            Tahfidz) sekaligus untuk satu kelas.
          </p>
        </div>

        <div className="wb-toolbar-actions">
          <div className="wb-view-switch" role="group" aria-label="Pilih bagian input">
            <button
              type="button"
              className="wb-view-btn"
              aria-pressed={subTab === 'quran'}
              onClick={() => setSubTab('quran')}
            >
              B. Tahsin &amp; Tahfidz
            </button>
            <button
              type="button"
              className="wb-view-btn"
              aria-pressed={subTab === 'attitude'}
              onClick={() => setSubTab('attitude')}
            >
              A. Sikap Spiritual &amp; Sosial
            </button>
          </div>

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
            <label htmlFor="att-search">Cari nama santri atau NIS</label>
            <input
              id="att-search"
              type="search"
              className="input"
              placeholder="Ketik nama atau nomor induk"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="att-class">Filter kelas</label>
            <select
              id="att-class"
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
            <p>Ubah filter pencarian atau tambahkan data santri terlebih dahulu.</p>
          </div>
        ) : subTab === 'quran' ? (
          <div className="mgr-table-wrap">
            <table className="mgr-table er-sheet-table">
              <thead>
                <tr>
                  <th style={{ width: '48px' }}>No</th>
                  <th style={{ minWidth: '185px' }}>Nama santri</th>
                  <th style={{ minWidth: '150px' }}>Tahsin: Capaian</th>
                  <th style={{ width: '100px' }}>Hal / Ayat</th>
                  <th style={{ width: '90px' }}>Pred.</th>
                  <th style={{ minWidth: '150px' }}>Tahfidz: Surah</th>
                  <th style={{ width: '100px' }}>Ayat</th>
                  <th style={{ width: '90px' }}>Pred.</th>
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
                          type="text"
                          className="input er-cell-input"
                          placeholder="Tilawati Jilid 3"
                          aria-label={`Capaian tahsin ${student.fullName}`}
                          value={row.tahsinCapaian}
                          onChange={(e) =>
                            patchRow(student.id, (c) => ({ ...c, tahsinCapaian: e.target.value }))
                          }
                        />
                      </td>
                      <td>
                        <input
                          type="text"
                          className="input er-cell-input"
                          placeholder="18"
                          aria-label={`Halaman tahsin ${student.fullName}`}
                          value={row.tahsinHalAyat}
                          onChange={(e) =>
                            patchRow(student.id, (c) => ({ ...c, tahsinHalAyat: e.target.value }))
                          }
                        />
                      </td>
                      <td>
                        <select
                          className="input er-cell-input"
                          aria-label={`Predikat tahsin ${student.fullName}`}
                          value={row.tahsinPredicate}
                          onChange={(e) =>
                            patchRow(student.id, (c) => ({
                              ...c,
                              tahsinPredicate: e.target.value as PredicateGrade | '',
                            }))
                          }
                        >
                          <option value="">-</option>
                          {PREDICATE_OPTIONS.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <input
                          type="text"
                          className="input er-cell-input"
                          placeholder="Q.S. Al-Ikhlas"
                          aria-label={`Capaian tahfidz ${student.fullName}`}
                          value={row.tahfidzCapaian}
                          onChange={(e) =>
                            patchRow(student.id, (c) => ({ ...c, tahfidzCapaian: e.target.value }))
                          }
                        />
                      </td>
                      <td>
                        <input
                          type="text"
                          className="input er-cell-input"
                          placeholder="1-4"
                          aria-label={`Ayat tahfidz ${student.fullName}`}
                          value={row.tahfidzAyat}
                          onChange={(e) =>
                            patchRow(student.id, (c) => ({ ...c, tahfidzAyat: e.target.value }))
                          }
                        />
                      </td>
                      <td>
                        <select
                          className="input er-cell-input"
                          aria-label={`Predikat tahfidz ${student.fullName}`}
                          value={row.tahfidzPredicate}
                          onChange={(e) =>
                            patchRow(student.id, (c) => ({
                              ...c,
                              tahfidzPredicate: e.target.value as PredicateGrade | '',
                            }))
                          }
                        >
                          <option value="">-</option>
                          {PREDICATE_OPTIONS.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mgr-table-wrap">
            <table className="mgr-table er-sheet-table">
              <thead>
                <tr>
                  <th style={{ width: '48px' }}>No</th>
                  <th style={{ minWidth: '185px' }}>Nama santri</th>
                  <th>Ibadah</th>
                  <th>Bersyukur</th>
                  <th>Berdoa</th>
                  <th>Toleransi</th>
                  <th>Santun</th>
                  <th>Jujur</th>
                  <th>Disiplin</th>
                  <th>Peduli</th>
                  <th>Tanggung jawab</th>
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
                        <div className="er-cell-sub">{clsName}</div>
                      </td>
                      {(['ibadah', 'bersyukur', 'berdoa', 'toleransi'] as const).map((key) => (
                        <td key={key}>
                          <select
                            className="input er-cell-input"
                            aria-label={`Sikap ${key} ${student.fullName}`}
                            value={row.spiritual[key]}
                            onChange={(e) =>
                              patchRow(student.id, (c) => ({
                                ...c,
                                spiritual: {
                                  ...c.spiritual,
                                  [key]: e.target.value as AttitudeLevel,
                                },
                              }))
                            }
                          >
                            {ATTITUDE_LEVELS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </td>
                      ))}
                      {(['santun', 'jujur', 'disiplin', 'peduli', 'tanggungJawab'] as const).map(
                        (key) => (
                          <td key={key}>
                            <select
                              className="input er-cell-input"
                              aria-label={`Sikap ${key} ${student.fullName}`}
                              value={row.social[key]}
                              onChange={(e) =>
                                patchRow(student.id, (c) => ({
                                  ...c,
                                  social: {
                                    ...c.social,
                                    [key]: e.target.value as AttitudeLevel,
                                  },
                                }))
                              }
                            >
                              {ATTITUDE_LEVELS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </td>
                        ),
                      )}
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
