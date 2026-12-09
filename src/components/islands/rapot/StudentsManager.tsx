import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { PencilLine, Trash2 } from 'lucide-react';
import type {
  AcademicTerm,
  ClassRoom,
  InstitutionSettings,
  RapotUser,
  ReportCardData,
  ReportDisplayStatus,
  StudentRecord,
} from '../../../types/rapot';
import {
  calculateTotals,
  getReportDisplayStatus,
  getReportStatusLabel,
  parseStudentsCsv,
} from '../../../services/rapotLogic';
import {
  buildStudentsCsvTemplate,
  buildStudentsXlsxBuffer,
  formatParsedRowsAsCsv,
  parseStudentsWorkbookBuffer,
  triggerFileDownload,
} from '../../../services/rapotSpreadsheets';
import { RapotPrintSheet, type PrintableReportEntry } from './RapotPrintSheet';
import type { BatchPrintPreset } from './PrintBatchModal';

interface Props {
  user: RapotUser;
  settings: InstitutionSettings;
  term: AcademicTerm;
  terms: AcademicTerm[];
  users: RapotUser[];
  classes: ClassRoom[];
  students: StudentRecord[];
  reports: ReportCardData[];
  onUpsertStudent: (payload: Omit<StudentRecord, 'id'> & { id?: string }) => Promise<void>;
  onDeleteStudent: (studentId: string) => Promise<void>;
  onBulkImport: (
    items: { nis: string; fullName: string; classId: string; defaultJilid: string }[],
  ) => Promise<number>;
  onUpsertClass: (payload: Omit<ClassRoom, 'id'> & { id?: string }) => Promise<void>;
  onDeleteClass?: (classId: string) => Promise<void>;
  onOpenStudentReport: (studentId: string, termId?: string) => void;
  onPrintArchiveReport: (entry: PrintableReportEntry, docTerm: AcademicTerm) => void;
  onOpenBatchPrint: (preset?: BatchPrintPreset) => void;
}

export function StudentsManager({
  user,
  settings,
  term,
  terms,
  users,
  classes,
  students,
  reports,
  onUpsertStudent,
  onDeleteStudent,
  onBulkImport,
  onUpsertClass,
  onDeleteClass,
  onOpenStudentReport,
  onPrintArchiveReport,
  onOpenBatchPrint,
}: Props) {
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ReportDisplayStatus>('all');

  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [editingStudentId, setEditingStudentId] = useState<string | undefined>(undefined);
  const [nis, setNis] = useState('');
  const [fullName, setFullName] = useState('');
  const [nickname, setNickname] = useState('');
  const [classId, setClassId] = useState('');
  const [defaultJilid, setDefaultJilid] = useState('');
  const [studentError, setStudentError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [importOpen, setImportOpen] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [importClassId, setImportClassId] = useState('');
  const [importError, setImportError] = useState('');
  const [importFileNote, setImportFileNote] = useState('');
  const [downloadingTpl, setDownloadingTpl] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [classModalOpen, setClassModalOpen] = useState(false);
  const [editingClassId, setEditingClassId] = useState<string | undefined>(undefined);
  const [editingClassTermId, setEditingClassTermId] = useState<string | undefined>(undefined);
  const [className, setClassName] = useState('');
  const [classTeacherId, setClassTeacherId] = useState('');
  const [classError, setClassError] = useState('');

  const [archiveStudentId, setArchiveStudentId] = useState<string | null>(null);
  const [previewDocReportId, setPreviewDocReportId] = useState<string | null>(null);

  const teachers = useMemo(
    () =>
      users
        .filter((u) => u.isActive)
        .sort((a, b) => {
          if (a.role !== b.role) return a.role === 'guru' ? -1 : 1;
          return a.fullName.localeCompare(b.fullName);
        }),
    [users],
  );
  const termMap = useMemo(() => new Map(terms.map((t) => [t.id, t])), [terms]);

  const visibleClasses = useMemo(() => {
    const termClasses = classes.filter((c) => c.termId === term.id);
    const list = termClasses.length > 0 ? termClasses : classes;
    return user.role === 'admin' ? list : list.filter((c) => c.teacherId === user.id);
  }, [classes, term.id, user]);

  const classMap = useMemo(() => new Map(classes.map((c) => [c.id, c])), [classes]);
  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  const visibleClassIds = useMemo(() => new Set(visibleClasses.map((c) => c.id)), [visibleClasses]);

  const reportsByStudent = useMemo(() => {
    const map = new Map<string, ReportCardData[]>();
    for (const rep of reports) {
      const list = map.get(rep.studentId) ?? [];
      list.push(rep);
      map.set(rep.studentId, list);
    }
    for (const [key, list] of map.entries()) {
      list.sort((a, b) => {
        const ta = termMap.get(a.termId);
        const tb = termMap.get(b.termId);
        const ya = ta?.academicYear ?? '';
        const yb = tb?.academicYear ?? '';
        if (yb !== ya) return yb.localeCompare(ya);
        return (tb?.semester ?? 0) - (ta?.semester ?? 0);
      });
      map.set(key, list);
    }
    return map;
  }, [reports, termMap]);

  const activeTermReportByStudent = useMemo(() => {
    const map = new Map<string, ReportCardData>();
    for (const rep of reports) {
      if (rep.termId === term.id) map.set(rep.studentId, rep);
    }
    return map;
  }, [reports, term.id]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students
      .filter((s) => (user.role === 'admin' ? true : visibleClassIds.has(s.classId)))
      .filter((s) => (classFilter === 'all' ? true : s.classId === classFilter))
      .filter((s) => {
        if (statusFilter === 'all') return true;
        return getReportDisplayStatus(activeTermReportByStudent.get(s.id)) === statusFilter;
      })
      .filter((s) => {
        if (!q) return true;
        return s.fullName.toLowerCase().includes(q) || s.nis.toLowerCase().includes(q);
      })
      .sort((a, b) => a.nis.localeCompare(b.nis));
  }, [
    students,
    user.role,
    visibleClassIds,
    classFilter,
    statusFilter,
    activeTermReportByStudent,
    search,
  ]);

  const archiveStudent = useMemo(
    () => (archiveStudentId ? students.find((s) => s.id === archiveStudentId) ?? null : null),
    [archiveStudentId, students],
  );

  const archiveDocs = useMemo(
    () => (archiveStudent ? reportsByStudent.get(archiveStudent.id) ?? [] : []),
    [archiveStudent, reportsByStudent],
  );

  const previewDoc = useMemo(() => {
    if (!previewDocReportId) return null;
    return archiveDocs.find((doc) => doc.id === previewDocReportId) ?? null;
  }, [archiveDocs, previewDocReportId]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      if (archiveStudentId) {
        setArchiveStudentId(null);
        setPreviewDocReportId(null);
      }
      if (studentModalOpen) setStudentModalOpen(false);
      if (importOpen) setImportOpen(false);
      if (classModalOpen) setClassModalOpen(false);
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [archiveStudentId, studentModalOpen, importOpen, classModalOpen]);

  function openNewStudent() {
    setEditingStudentId(undefined);
    setNis('');
    setFullName('');
    setNickname('');
    setClassId(visibleClasses[0]?.id ?? '');
    setDefaultJilid('');
    setStudentError('');
    setStudentModalOpen(true);
  }

  function openEditStudent(student: StudentRecord) {
    setEditingStudentId(student.id);
    setNis(student.nis);
    setFullName(student.fullName);
    setNickname(student.nickname);
    setClassId(student.classId);
    setDefaultJilid(student.defaultJilid);
    setStudentError('');
    setStudentModalOpen(true);
  }

  function openArchiveModal(studentId: string) {
    setArchiveStudentId(studentId);
    setPreviewDocReportId(null);
  }

  async function handleStudentSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStudentError('');
    if (!nis.trim() || !fullName.trim() || !classId) {
      setStudentError('Nomor Induk, Nama Santri, dan Kelas wajib diisi.');
      return;
    }
    setSubmitting(true);
    try {
      await onUpsertStudent({
        id: editingStudentId,
        nis: nis.trim(),
        fullName: fullName.trim(),
        nickname: nickname.trim() || fullName.trim().split(/\s+/)[0] || fullName.trim(),
        classId,
        defaultJilid: defaultJilid.trim(),
        status: 'active',
      });
      setStudentModalOpen(false);
    } catch (err) {
      setStudentError(err instanceof Error ? err.message : 'Gagal menyimpan data santri.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleImportSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setImportError('');
    const parsed = parseStudentsCsv(csvText);
    if (parsed.errors.length > 0) {
      setImportError(parsed.errors.slice(0, 3).join(' '));
      return;
    }
    if (parsed.rows.length === 0) {
      setImportError('Tidak ditemukan baris santri valid.');
      return;
    }

    const fallbackClassId = importClassId || visibleClasses[0]?.id || '';
    if (!fallbackClassId) {
      setImportError('Pilih kelas tujuan terlebih dahulu.');
      return;
    }

    const classByName = new Map(classes.map((c) => [c.name.toLowerCase(), c.id]));
    const items = parsed.rows.map((row) => ({
      nis: row.nis,
      fullName: row.fullName,
      classId: classByName.get(row.className.toLowerCase()) || fallbackClassId,
      defaultJilid: row.defaultJilid,
    }));

    setSubmitting(true);
    try {
      const added = await onBulkImport(items);
      if (added === 0) {
        setImportError('Semua Nomor Induk pada daftar sudah terdaftar sebelumnya.');
      } else {
        setImportOpen(false);
        setCsvText('');
        setImportFileNote('');
      }
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Gagal mengimpor data santri.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleDownloadCsvTemplate() {
    const classNameHint =
      classes.find((c) => c.id === (importClassId || visibleClasses[0]?.id))?.name || 'Ibnu Sina';
    const content = buildStudentsCsvTemplate(classNameHint);
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    triggerFileDownload(blob, 'template-santri-hic.csv');
  }

  async function handleDownloadExcelTemplate() {
    setDownloadingTpl(true);
    setImportError('');
    try {
      const classNameHint =
        classes.find((c) => c.id === (importClassId || visibleClasses[0]?.id))?.name || 'Ibnu Sina';
      const buffer = await buildStudentsXlsxBuffer(classNameHint);
      const blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      triggerFileDownload(blob, 'template-santri-hic.xlsx');
    } catch {
      setImportError('Gagal membuat file template Excel. Coba ulangi.');
    } finally {
      setDownloadingTpl(false);
    }
  }

  async function handleImportFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setImportError('');
    setImportFileNote('');

    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
        const buffer = await file.arrayBuffer();
        const parsed = await parseStudentsWorkbookBuffer(buffer);
        if (parsed.errors.length > 0) {
          setImportError(parsed.errors.slice(0, 3).join(' '));
          return;
        }
        if (parsed.rows.length === 0) {
          setImportError('File Excel tidak berisi baris data santri.');
          return;
        }
        setCsvText(formatParsedRowsAsCsv(parsed.rows));
        setImportFileNote(`File "${file.name}" berhasil dibaca (${parsed.rows.length} santri siap diimpor).`);
      } else {
        const text = await file.text();
        const parsed = parseStudentsCsv(text);
        if (parsed.errors.length > 0) {
          setImportError(parsed.errors.slice(0, 3).join(' '));
          return;
        }
        if (parsed.rows.length === 0) {
          setImportError('File CSV tidak berisi baris data santri.');
          return;
        }
        setCsvText(text.replace(/^\uFEFF/, '').trim());
        setImportFileNote(`File "${file.name}" berhasil dibaca (${parsed.rows.length} santri siap diimpor).`);
      }
    } catch {
      setImportError('File tidak dapat dibaca. Pastikan format .xlsx, .xls, atau .csv valid.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  function openNewClass() {
    setEditingClassId(undefined);
    setEditingClassTermId(term.id);
    setClassName('');
    setClassTeacherId(teachers[0]?.id ?? '');
    setClassError('');
    setClassModalOpen(true);
  }

  function openEditClass(cls: ClassRoom) {
    setEditingClassId(cls.id);
    setEditingClassTermId(cls.termId);
    setClassName(cls.name);
    setClassTeacherId(cls.teacherId);
    setClassError('');
    setClassModalOpen(true);
  }

  async function handleClassSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setClassError('');
    if (!className.trim() || !classTeacherId) {
      setClassError('Nama kelas dan guru kelas wajib diisi.');
      return;
    }
    setSubmitting(true);
    try {
      await onUpsertClass({
        id: editingClassId,
        name: className.trim(),
        teacherId: classTeacherId,
        termId: editingClassTermId ?? term.id,
      });
      setClassModalOpen(false);
      setEditingClassId(undefined);
      setClassName('');
    } catch (err) {
      setClassError(
        err instanceof Error
          ? err.message
          : editingClassId
            ? 'Gagal menyimpan perubahan kelas.'
            : 'Gagal menambah kelas.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mgr-grid rapot-no-print">
      <div className="mgr-header">
        <div className="wb-heading">
          <h1>Data santri dan kelas</h1>
          <p>
            Kelola daftar santri aktif, lihat riwayat dokumen rapot lintas semester, dan unduh ulang
            PDF A4 yang sudah tersimpan.
          </p>
        </div>

        <div className="mgr-actions">
          {user.role === 'admin' && (
            <button
              type="button"
              className="btn btn-quiet rapot-btn-sm"
              onClick={openNewClass}
            >
              Tambah kelas
            </button>
          )}
          <button
            type="button"
            className="btn btn-quiet rapot-btn-sm"
            disabled={students.length === 0}
            onClick={() =>
              onOpenBatchPrint({
                classId: classFilter,
                status: statusFilter,
              })
            }
          >
            Pilih cetak
          </button>
          <button
            type="button"
            className="btn btn-quiet rapot-btn-sm"
            onClick={() => {
              setImportClassId(visibleClasses[0]?.id ?? '');
              setImportError('');
              setImportFileNote('');
              setImportOpen(true);
            }}
          >
            Impor CSV / Excel
          </button>
          <button
            type="button"
            className="btn rapot-btn-primary rapot-btn-sm"
            onClick={openNewStudent}
          >
            Tambah santri
          </button>
        </div>
      </div>

      {/* Ringkasan kelas aktif */}
      <section className="wb-panel" aria-labelledby="daftar-kelas-title">
        <div className="wb-section-head">
          <div>
            <h2 id="daftar-kelas-title">Kelas dan guru pengampu</h2>
            <p>
              Semester {term.semester}, Tahun Ajaran {term.academicYear}.
            </p>
          </div>
        </div>

        {visibleClasses.length === 0 ? (
          <p className="field-hint">Belum ada kelas terdaftar untuk semester ini.</p>
        ) : (
          <div className="mgr-table-wrap">
            <table className="mgr-table">
              <thead>
                <tr>
                  <th>Kelas</th>
                  <th>Guru kelas</th>
                  <th>Jumlah santri</th>
                  {user.role === 'admin' && <th style={{ width: '210px' }}>Tindakan</th>}
                </tr>
              </thead>
              <tbody>
                {visibleClasses.map((cls) => {
                  const teacher = userMap.get(cls.teacherId)?.fullName || '-';
                  const count = students.filter(
                    (s) => s.classId === cls.id && s.status === 'active',
                  ).length;
                  return (
                    <tr key={cls.id}>
                      <td>
                        <strong>{cls.name}</strong>
                      </td>
                      <td>{teacher}</td>
                      <td className="num">{count} santri</td>
                      {user.role === 'admin' && (
                        <td>
                          <div className="mgr-row-actions er-row-actions-inline">
                            <button
                              type="button"
                              className="btn rapot-btn-primary rapot-btn-sm"
                              onClick={() => openEditClass(cls)}
                            >
                              <PencilLine size={15} aria-hidden="true" />
                              <span>Edit</span>
                            </button>
                            {onDeleteClass && (
                              <button
                                type="button"
                                className="btn rapot-btn-danger rapot-btn-sm"
                                onClick={() => {
                                  if (
                                    window.confirm(
                                      `Hapus kelas "${cls.name}"? Kelas yang masih memiliki santri tidak dapat dihapus.`,
                                    )
                                  ) {
                                    void onDeleteClass(cls.id);
                                  }
                                }}
                              >
                                <Trash2 size={15} aria-hidden="true" />
                                <span>Hapus</span>
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Daftar santri */}
      <section className="wb-panel" aria-labelledby="daftar-santri-title">
        <div className="wb-section-head">
          <div>
            <h2 id="daftar-santri-title">Daftar santri ({filteredStudents.length})</h2>
            <p>
              Klik Dokumen untuk melihat riwayat rapot Semester 1, Semester 2, dan semester
              sebelumnya serta mengunduh ulang PDF.
            </p>
          </div>
        </div>

        <div className="mgr-filter-row">
          <div className="field">
            <label htmlFor="mgr-search">Cari nama atau nomor induk</label>
            <input
              id="mgr-search"
              type="search"
              className="input"
              placeholder="Ketik nama santri atau NIS"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="mgr-class-filter">Filter kelas</label>
            <select
              id="mgr-class-filter"
              className="input"
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
            >
              <option value="all">Semua kelas</option>
              {visibleClasses.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="mgr-status-filter">Status Sem {term.semester}</label>
            <select
              id="mgr-status-filter"
              className="input"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | ReportDisplayStatus)
              }
            >
              <option value="all">Semua status</option>
              <option value="ungraded">Belum dinilai</option>
              <option value="draft">Draft</option>
              <option value="final">Siap cetak</option>
            </select>
          </div>
        </div>

        {filteredStudents.length === 0 ? (
          <div className="state-box">
            <h3>Tidak ada data santri yang cocok</h3>
            <p>
              Ubah kata kunci pencarian atau tambahkan data santri baru lewat tombol Tambah santri.
            </p>
          </div>
        ) : (
          <div className="mgr-table-wrap">
            <table className="mgr-table">
              <thead>
                <tr>
                  <th>Nomor Induk</th>
                  <th>Nama santri</th>
                  <th>Kelas</th>
                  <th>Jilid</th>
                  <th>Status Sem {term.semester}</th>
                  <th>Dokumen rapot</th>
                  <th>Tindakan</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map((student) => {
                  const cls = classMap.get(student.classId);
                  const docs = reportsByStudent.get(student.id) ?? [];
                  const activeStatus = getReportDisplayStatus(
                    activeTermReportByStudent.get(student.id),
                  );
                  return (
                    <tr key={student.id}>
                      <td className="num">{student.nis}</td>
                      <td>
                        <strong>{student.fullName}</strong>
                      </td>
                      <td>{cls?.name || '-'}</td>
                      <td>{student.defaultJilid ? `Jilid ${student.defaultJilid}` : '-'}</td>
                      <td>
                        <span className="status-tag" data-status={activeStatus}>
                          {getReportStatusLabel(activeStatus)}
                        </span>
                      </td>
                      <td className="num">
                        {docs.length > 0 ? `${docs.length} semester` : 'Belum ada'}
                      </td>
                      <td>
                        <div className="mgr-row-actions">
                          <button
                            type="button"
                            className="btn rapot-btn-primary rapot-btn-sm"
                            onClick={() => openArchiveModal(student.id)}
                          >
                            Dokumen ({docs.length})
                          </button>
                          <button
                            type="button"
                            className="btn btn-quiet rapot-btn-sm"
                            onClick={() => onOpenStudentReport(student.id)}
                          >
                            Nilai
                          </button>
                          <button
                            type="button"
                            className="btn btn-quiet rapot-btn-sm"
                            onClick={() => openEditStudent(student)}
                          >
                            Ubah
                          </button>
                          {user.role === 'admin' && (
                            <button
                              type="button"
                              className="btn rapot-btn-danger rapot-btn-sm"
                              onClick={() => {
                                if (
                                  window.confirm(
                                    `Hapus data santri "${student.fullName}" beserta rapotnya?`,
                                  )
                                ) {
                                  void onDeleteStudent(student.id);
                                }
                              }}
                            >
                              Hapus
                            </button>
                          )}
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

      {/* Modal Riwayat Dokumen Rapot Lintas Semester */}
      {archiveStudent && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setArchiveStudentId(null);
              setPreviewDocReportId(null);
            }
          }}
        >
          <div
            className="modal-card modal-card--wide"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-archive-title"
          >
            <div className="modal-head">
              <div>
                <h2 id="modal-archive-title">Dokumen rapot: {archiveStudent.fullName}</h2>
                <p className="field-hint">
                  Nomor Induk {archiveStudent.nis} | Kelas{' '}
                  {classMap.get(archiveStudent.classId)?.name || '-'}
                  {archiveStudent.defaultJilid ? ` | Jilid ${archiveStudent.defaultJilid}` : ''}
                </p>
              </div>
              <button
                type="button"
                className="wb-inline-btn"
                onClick={() => {
                  setArchiveStudentId(null);
                  setPreviewDocReportId(null);
                }}
              >
                Tutup
              </button>
            </div>

            {archiveDocs.length === 0 ? (
              <div className="state-box">
                <h3>Belum ada dokumen rapot tersimpan</h3>
                <p>
                  Santri ini belum memiliki arsip rapot untuk semester mana pun. Mulai penilaian pada
                  semester aktif sekarang.
                </p>
                <button
                  type="button"
                  className="btn rapot-btn-primary rapot-btn-sm"
                  onClick={() => {
                    const id = archiveStudent.id;
                    setArchiveStudentId(null);
                    onOpenStudentReport(id, term.id);
                  }}
                >
                  Buat rapot sekarang
                </button>
              </div>
            ) : (
              <>
                <div className="mgr-table-wrap">
                  <table className="mgr-table">
                    <thead>
                      <tr>
                        <th>Semester &amp; T.A</th>
                        <th>Tanggal cetak</th>
                        <th>Rata-rata</th>
                        <th>Status</th>
                        <th>Tindakan</th>
                      </tr>
                    </thead>
                    <tbody>
                      {archiveDocs.map((doc) => {
                        const docTerm = termMap.get(doc.termId) ?? {
                          id: doc.termId,
                          academicYear: '-',
                          semester: 1 as const,
                          reportDate: '-',
                          isActive: false,
                        };
                        const totals = calculateTotals(doc.scores);
                        const cls = classMap.get(archiveStudent.classId);
                        const teacherName =
                          doc.teacherNameSnapshot ||
                          (cls && userMap.get(cls.teacherId)?.fullName) ||
                          user.fullName;
                        const isPreviewing = previewDoc?.id === doc.id;

                        return (
                          <tr key={doc.id}>
                            <td>
                              <strong>
                                Semester {docTerm.semester} ({docTerm.academicYear})
                              </strong>
                            </td>
                            <td>{docTerm.reportDate}</td>
                            <td className="num">
                              {totals.filledCount > 0
                                ? `${totals.formattedAverage} (${totals.total})`
                                : '-'}
                            </td>
                            <td>
                              {(() => {
                                const docStatus = getReportDisplayStatus(doc);
                                return (
                                  <span className="status-tag" data-status={docStatus}>
                                    {getReportStatusLabel(docStatus)}
                                  </span>
                                );
                              })()}
                            </td>
                            <td>
                              <div className="mgr-row-actions">
                                <button
                                  type="button"
                                  className="btn btn-quiet rapot-btn-sm"
                                  aria-pressed={isPreviewing}
                                  onClick={() =>
                                    setPreviewDocReportId(isPreviewing ? null : doc.id)
                                  }
                                >
                                  {isPreviewing ? 'Sembunyikan' : 'Lihat A4'}
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-solid rapot-btn-sm"
                                  onClick={() =>
                                    onPrintArchiveReport(
                                      { student: archiveStudent, report: doc, teacherName },
                                      docTerm,
                                    )
                                  }
                                >
                                  Unduh PDF
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-quiet rapot-btn-sm"
                                  onClick={() => {
                                    const sid = archiveStudent.id;
                                    setArchiveStudentId(null);
                                    setPreviewDocReportId(null);
                                    onOpenStudentReport(sid, doc.termId);
                                  }}
                                >
                                  Edit
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {previewDoc && (
                  <div className="preview-stage" aria-label="Pratinjau arsip dokumen A4">
                    <div className="preview-stage-head">
                      <span>
                        Pratinjau arsip: Semester {termMap.get(previewDoc.termId)?.semester ?? '-'}{' '}
                        ({termMap.get(previewDoc.termId)?.academicYear ?? '-'})
                      </span>
                      <button
                        type="button"
                        className="btn btn-solid rapot-btn-sm"
                        onClick={() => {
                          const docTerm = termMap.get(previewDoc.termId) ?? term;
                          const cls = classMap.get(archiveStudent.classId);
                          const teacherName =
                            previewDoc.teacherNameSnapshot ||
                            (cls && userMap.get(cls.teacherId)?.fullName) ||
                            user.fullName;
                          onPrintArchiveReport(
                            { student: archiveStudent, report: previewDoc, teacherName },
                            docTerm,
                          );
                        }}
                      >
                        Unduh PDF semester ini
                      </button>
                    </div>
                    <div className="preview-scroll">
                      <RapotPrintSheet
                        entries={[
                          {
                            student: archiveStudent,
                            report: previewDoc,
                            teacherName:
                              previewDoc.teacherNameSnapshot ||
                              userMap.get(classMap.get(archiveStudent.classId)?.teacherId ?? '')
                                ?.fullName ||
                              user.fullName,
                          },
                        ]}
                        settings={settings}
                        term={termMap.get(previewDoc.termId) ?? term}
                      />
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Modal Tambah / Edit Santri */}
      {studentModalOpen && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setStudentModalOpen(false);
          }}
        >
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-student-title"
          >
            <div className="modal-head">
              <h2 id="modal-student-title">
                {editingStudentId ? 'Ubah data santri' : 'Tambah santri baru'}
              </h2>
              <button
                type="button"
                className="wb-inline-btn"
                onClick={() => setStudentModalOpen(false)}
              >
                Tutup
              </button>
            </div>

            <form className="login-form" onSubmit={handleStudentSubmit}>
              <div className="field-row">
                <div className="field">
                  <label htmlFor="st-nis">Nomor Induk</label>
                  <input
                    id="st-nis"
                    type="text"
                    className="input num"
                    placeholder="Contoh: 25260002"
                    value={nis}
                    onChange={(e) => setNis(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="st-jilid">Jilid tahsin awal</label>
                  <input
                    id="st-jilid"
                    type="text"
                    className="input"
                    placeholder="Contoh: 3"
                    value={defaultJilid}
                    onChange={(e) => setDefaultJilid(e.target.value)}
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="st-fullname">Nama lengkap santri</label>
                <input
                  id="st-fullname"
                  type="text"
                  className="input"
                  placeholder="Nama lengkap sesuai dokumen resmi"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>

              <div className="field-row">
                <div className="field">
                  <label htmlFor="st-nick">Nama panggilan (untuk catatan)</label>
                  <input
                    id="st-nick"
                    type="text"
                    className="input"
                    placeholder="Opsional, default kata pertama"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                  />
                </div>

                <div className="field">
                  <label htmlFor="st-class">Kelas</label>
                  <select
                    id="st-class"
                    className="input"
                    value={classId}
                    onChange={(e) => setClassId(e.target.value)}
                  >
                    <option value="">Pilih kelas</option>
                    {visibleClasses.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        {cls.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {studentError && (
                <div className="form-status" data-tone="error" role="alert">
                  {studentError}
                </div>
              )}

              <div className="form-actions form-actions-end">
                <button
                  type="button"
                  className="btn btn-quiet rapot-btn-sm"
                  onClick={() => setStudentModalOpen(false)}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="btn rapot-btn-primary rapot-btn-sm"
                  disabled={submitting}
                >
                  {submitting ? 'Menyimpan...' : 'Simpan data santri'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Impor CSV */}
      {importOpen && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setImportOpen(false);
          }}
        >
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-import-title"
          >
            <div className="modal-head">
              <h2 id="modal-import-title">Impor daftar santri (CSV / Excel)</h2>
              <button
                type="button"
                className="wb-inline-btn"
                onClick={() => setImportOpen(false)}
              >
                Tutup
              </button>
            </div>

            <form className="login-form" onSubmit={handleImportSubmit}>
              <div className="import-tpl-bar">
                <span className="field-label">Unduh format template</span>
                <div className="mgr-row-actions">
                  <button
                    type="button"
                    className="btn btn-quiet rapot-btn-sm"
                    onClick={handleDownloadCsvTemplate}
                  >
                    Template CSV (.csv)
                  </button>
                  <button
                    type="button"
                    className="btn btn-quiet rapot-btn-sm"
                    disabled={downloadingTpl}
                    aria-busy={downloadingTpl}
                    onClick={() => void handleDownloadExcelTemplate()}
                  >
                    {downloadingTpl ? 'Menyiapkan...' : 'Template Excel (.xlsx)'}
                  </button>
                </div>
              </div>

              <div className="field">
                <label htmlFor="imp-file">Unggah file CSV atau Excel (.xlsx / .xls)</label>
                <input
                  ref={fileInputRef}
                  id="imp-file"
                  type="file"
                  accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                  className="input import-file-input"
                  onChange={(e) => void handleImportFileChange(e)}
                />
                {importFileNote && (
                  <span className="form-status" data-tone="ok" role="status">
                    {importFileNote}
                  </span>
                )}
              </div>

              <p className="field-hint">
                Atau tempel langsung baris data di bawah dengan urutan kolom:{' '}
                <code>Nomor Induk, Nama Santri, Kelas, Jilid</code>.
              </p>

              <div className="field">
                <label htmlFor="imp-class">Kelas bawaan (jika kolom kelas kosong)</label>
                <select
                  id="imp-class"
                  className="input"
                  value={importClassId}
                  onChange={(e) => setImportClassId(e.target.value)}
                >
                  {visibleClasses.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      {cls.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="imp-csv">Daftar santri</label>
                <textarea
                  id="imp-csv"
                  className="input"
                  rows={6}
                  placeholder={
                    '25260002, Nama Santri Kedua, Ibnu Sina, 3\n25260003, Nama Santri Ketiga, Ibnu Sina, 2'
                  }
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                />
              </div>

              {importError && (
                <div className="form-status" data-tone="error" role="alert">
                  {importError}
                </div>
              )}

              <div className="form-actions form-actions-end">
                <button
                  type="button"
                  className="btn btn-quiet rapot-btn-sm"
                  onClick={() => setImportOpen(false)}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="btn rapot-btn-primary rapot-btn-sm"
                  disabled={submitting}
                >
                  {submitting ? 'Mengimpor...' : 'Impor santri'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Tambah Kelas */}
      {classModalOpen && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setClassModalOpen(false);
          }}
        >
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-class-title"
          >
            <div className="modal-head">
              <h2 id="modal-class-title">
                {editingClassId ? 'Edit kelas & guru pengampu' : 'Tambah kelas baru'}
              </h2>
              <button
                type="button"
                className="wb-inline-btn"
                onClick={() => setClassModalOpen(false)}
              >
                Tutup
              </button>
            </div>

            <form className="login-form" onSubmit={handleClassSubmit}>
              <div className="field">
                <label htmlFor="cls-name">Nama kelas / halaqah</label>
                <input
                  id="cls-name"
                  type="text"
                  className="input"
                  placeholder="Contoh: Al-Khawarizmi"
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="cls-teacher">Guru kelas</label>
                <select
                  id="cls-teacher"
                  className="input"
                  value={classTeacherId}
                  onChange={(e) => setClassTeacherId(e.target.value)}
                >
                  <option value="">Pilih guru kelas</option>
                  {teachers.map((teacher) => (
                    <option key={teacher.id} value={teacher.id}>
                      {teacher.fullName} ({teacher.role === 'admin' ? 'Admin' : 'Guru kelas'})
                    </option>
                  ))}
                </select>
              </div>

              {classError && (
                <div className="form-status" data-tone="error" role="alert">
                  {classError}
                </div>
              )}

              <div className="form-actions form-actions-end">
                <button
                  type="button"
                  className="btn btn-quiet rapot-btn-sm"
                  onClick={() => setClassModalOpen(false)}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="btn rapot-btn-primary rapot-btn-sm"
                  disabled={submitting}
                >
                  {submitting
                    ? 'Menyimpan...'
                    : editingClassId
                      ? 'Simpan perubahan'
                      : 'Simpan kelas'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
