import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ClipboardCheck,
  Download,
  Edit3,
  Plus,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { akhlakApi } from '../services/akhlakApi';
import { GRADE_BAND_LABELS } from '../services/akhlakLogic';
import {
  downloadStudentTemplateCsv,
  downloadStudentTemplateXlsx,
  parseStudentImportFile,
} from '../services/akhlakSpreadsheets';
import type {
  AcademicYear,
  AkhlakClass,
  AkhlakStudent,
  AkhlakUser,
  GradeBand,
} from '../types/akhlak';
import { AkhlakModal, ConfirmDeleteModal } from './AkhlakModal';

interface ClassesStudentsViewProps {
  currentUser: AkhlakUser;
  activeYear: AcademicYear | undefined;
  users: AkhlakUser[];
  classes: AkhlakClass[];
  students: AkhlakStudent[];
  onRefresh: () => Promise<void>;
  onJumpToGrade: (studentId: string, classId: string) => void;
}

export function ClassesStudentsView({
  currentUser,
  activeYear,
  users,
  classes,
  students,
  onRefresh,
  onJumpToGrade,
}: ClassesStudentsViewProps) {
  const isAdmin = currentUser.role === 'admin';
  const usersById = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  const activeUsers = useMemo(() => users.filter((u) => u.isActive), [users]);
  const classesById = useMemo(() => new Map(classes.map((c) => [c.id, c])), [classes]);

  // Modal Kelas (Tambah / Edit)
  const [classModalOpen, setClassModalOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<AkhlakClass | null>(null);
  const [className, setClassName] = useState('');
  const [gradeBand, setGradeBand] = useState<GradeBand>('3-4');
  const [fac1Id, setFac1Id] = useState(activeUsers[0]?.id ?? '');
  const [fac2Id, setFac2Id] = useState('');
  const [savingClass, setSavingClass] = useState(false);
  const [classModalError, setClassModalError] = useState('');

  // Modal Hapus Kelas
  const [deletingClass, setDeletingClass] = useState<AkhlakClass | null>(null);
  const [deletingClassBusy, setDeletingClassBusy] = useState(false);
  const [deletingClassError, setDeletingClassError] = useState('');

  // Filter siswa
  const [classFilter, setClassFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Modal Siswa (Tambah / Edit)
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<AkhlakStudent | null>(null);
  const [studentNis, setStudentNis] = useState('');
  const [studentName, setStudentName] = useState('');
  const [studentClassId, setStudentClassId] = useState(classes[0]?.id ?? '');
  const [savingStudent, setSavingStudent] = useState(false);
  const [studentModalError, setStudentModalError] = useState('');

  // Modal Hapus Siswa
  const [deletingStudent, setDeletingStudent] = useState<AkhlakStudent | null>(null);
  const [deletingStudentBusy, setDeletingStudentBusy] = useState(false);
  const [deletingStudentError, setDeletingStudentError] = useState('');

  // Modal Impor Siswa
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importClassId, setImportClassId] = useState(classes[0]?.id ?? '');
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState('');

  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const studentCountsByClass = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of students) {
      map.set(s.classId, (map.get(s.classId) ?? 0) + 1);
    }
    return map;
  }, [students]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((stu) => {
      if (classFilter && stu.classId !== classFilter) return false;
      if (q && !stu.fullName.toLowerCase().includes(q) && !stu.nis.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [students, classFilter, searchQuery]);

  function openAddClassModal() {
    setEditingClass(null);
    setClassName('');
    setGradeBand('3-4');
    setFac1Id(activeUsers[0]?.id ?? '');
    setFac2Id('');
    setClassModalError('');
    setClassModalOpen(true);
  }

  function openEditClassModal(cls: AkhlakClass) {
    setEditingClass(cls);
    setClassName(cls.name);
    setGradeBand(cls.gradeBand);
    setFac1Id(cls.facilitator1Id);
    setFac2Id(cls.facilitator2Id ?? '');
    setClassModalError('');
    setClassModalOpen(true);
  }

  async function handleSaveClass(e: FormEvent) {
    e.preventDefault();
    if (!activeYear) {
      setClassModalError('Belum ada tahun ajaran aktif.');
      return;
    }
    setClassModalError('');
    setError('');
    setMessage('');
    setSavingClass(true);
    try {
      if (editingClass) {
        await akhlakApi.updateClass(editingClass.id, {
          name: className,
          gradeBand,
          academicYearId: activeYear.id,
          facilitator1Id: fac1Id,
          facilitator2Id: fac2Id || null,
        });
        setMessage('Perubahan data kelas berhasil disimpan.');
      } else {
        await akhlakApi.createClass({
          name: className,
          gradeBand,
          academicYearId: activeYear.id,
          facilitator1Id: fac1Id,
          facilitator2Id: fac2Id || null,
        });
        setMessage('Kelas baru berhasil ditambahkan.');
      }
      setClassModalOpen(false);
      await onRefresh();
    } catch (err) {
      setClassModalError(err instanceof Error ? err.message : 'Gagal menyimpan data kelas.');
    } finally {
      setSavingClass(false);
    }
  }

  async function handleConfirmDeleteClass() {
    if (!deletingClass) return;
    setDeletingClassError('');
    setDeletingClassBusy(true);
    try {
      const removedName = deletingClass.name;
      await akhlakApi.deleteClass(deletingClass.id);
      setDeletingClass(null);
      await onRefresh();
      setMessage(`Kelas ${removedName} berhasil dihapus.`);
    } catch (err) {
      setDeletingClassError(err instanceof Error ? err.message : 'Gagal menghapus kelas.');
    } finally {
      setDeletingClassBusy(false);
    }
  }

  function openAddStudentModal() {
    setEditingStudent(null);
    setStudentNis('');
    setStudentName('');
    setStudentClassId(classFilter || classes[0]?.id || '');
    setStudentModalError('');
    setStudentModalOpen(true);
  }

  function openEditStudentModal(stu: AkhlakStudent) {
    setEditingStudent(stu);
    setStudentNis(stu.nis);
    setStudentName(stu.fullName);
    setStudentClassId(stu.classId);
    setStudentModalError('');
    setStudentModalOpen(true);
  }

  async function handleSaveStudent(e: FormEvent) {
    e.preventDefault();
    const targetClass = studentClassId || classes[0]?.id || '';
    if (!targetClass) {
      setStudentModalError('Tambahkan kelas terlebih dahulu sebelum mendaftarkan siswa.');
      return;
    }
    setStudentModalError('');
    setError('');
    setMessage('');
    setSavingStudent(true);
    try {
      if (editingStudent) {
        await akhlakApi.updateStudent(editingStudent.id, {
          nis: studentNis,
          fullName: studentName,
          classId: targetClass,
        });
        setMessage('Data siswa berhasil diperbarui.');
      } else {
        await akhlakApi.createStudent({
          nis: studentNis,
          fullName: studentName,
          classId: targetClass,
        });
        setMessage('Siswa baru berhasil ditambahkan.');
      }
      setStudentModalOpen(false);
      await onRefresh();
    } catch (err) {
      setStudentModalError(err instanceof Error ? err.message : 'Gagal menyimpan data siswa.');
    } finally {
      setSavingStudent(false);
    }
  }

  async function handleConfirmDeleteStudent() {
    if (!deletingStudent) return;
    setDeletingStudentError('');
    setDeletingStudentBusy(true);
    try {
      const removedName = deletingStudent.fullName;
      await akhlakApi.deleteStudent(deletingStudent.id);
      setDeletingStudent(null);
      await onRefresh();
      setMessage(`Siswa ${removedName} berhasil dihapus.`);
    } catch (err) {
      setDeletingStudentError(err instanceof Error ? err.message : 'Gagal menghapus siswa.');
    } finally {
      setDeletingStudentBusy(false);
    }
  }

  async function handleImportFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const targetClassId = importClassId || classes[0]?.id || '';
    if (!targetClassId) {
      setImportError('Pilih kelas tujuan impor terlebih dahulu.');
      return;
    }
    setImportError('');
    setError('');
    setMessage('');
    setImporting(true);
    try {
      const rows = await parseStudentImportFile(file);
      if (rows.length === 0) {
        setImportError('Tidak ditemukan baris siswa valid (butuh kolom NIS dan Nama Lengkap).');
        return;
      }
      const result = await akhlakApi.importStudents(targetClassId, rows);
      setImportModalOpen(false);
      await onRefresh();
      setMessage(
        `Impor selesai: ${result.created} siswa ditambahkan, ${result.updated} diperbarui, ${result.skipped} dilewati.`,
      );
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Gagal mengimpor berkas siswa.');
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="ak-stack">
      {message && (
        <div className="ak-alert ak-alert-success" role="status">
          {message}
        </div>
      )}
      {error && (
        <div className="ak-alert ak-alert-error" role="alert">
          {error}
        </div>
      )}

      {/* Bagian 1: Kelas dan Fasilitator */}
      <section className="ak-surface ak-stack">
        <div className="ak-row-between">
          <div>
            <h2>Kelas & Fasilitator Pengampu ({classes.length})</h2>
            <p className="ak-muted">
              Jenjang kelas menentukan aspek akhlak aktif dan mendukung 1 atau 2 fasilitator pada kolom tanda tangan grafik.
            </p>
          </div>
          {isAdmin && (
            <button type="button" className="ak-btn ak-btn-primary" onClick={openAddClassModal}>
              <Plus size={16} />
              Tambah kelas
            </button>
          )}
        </div>

        <div className="ak-table-wrap">
          <table className="ak-table">
            <thead>
              <tr>
                <th>Nama Kelas</th>
                <th>Jenjang</th>
                <th>Fasilitator 1</th>
                <th>Fasilitator 2</th>
                <th>Jumlah Siswa</th>
                {isAdmin && <th>Tindakan</th>}
              </tr>
            </thead>
            <tbody>
              {classes.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 6 : 5} className="ak-muted">
                    Belum ada kelas terdaftar.
                  </td>
                </tr>
              ) : (
                classes.map((cls) => (
                  <tr key={cls.id}>
                    <td>
                      <strong>{cls.name}</strong>
                    </td>
                    <td>
                      <span className="ak-badge">{GRADE_BAND_LABELS[cls.gradeBand]}</span>
                    </td>
                    <td>{usersById.get(cls.facilitator1Id)?.fullName ?? '-'}</td>
                    <td>
                      {cls.facilitator2Id
                        ? (usersById.get(cls.facilitator2Id)?.fullName ?? '-')
                        : '-'}
                    </td>
                    <td>{studentCountsByClass.get(cls.id) ?? 0} siswa</td>
                    {isAdmin && (
                      <td>
                        <div className="ak-row" style={{ flexWrap: 'nowrap' }}>
                          <button
                            type="button"
                            className="ak-btn ak-btn-sm"
                            onClick={() => openEditClassModal(cls)}
                          >
                            <Edit3 size={15} />
                            Edit
                          </button>
                          <button
                            type="button"
                            className="ak-btn ak-btn-sm ak-btn-danger"
                            onClick={() => {
                              setDeletingClassError('');
                              setDeletingClass(cls);
                            }}
                          >
                            <Trash2 size={15} />
                            Hapus
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Bagian 2: Daftar Siswa */}
      <section className="ak-surface ak-stack">
        <div className="ak-row-between">
          <div>
            <h2>Daftar Siswa ({filteredStudents.length})</h2>
            <p className="ak-muted">
              Kelola data siswa per kelas, tambah satu per satu, atau impor massal dari berkas CSV/Excel.
            </p>
          </div>
          <div className="ak-row">
            <button
              type="button"
              className="ak-btn"
              disabled={classes.length === 0}
              onClick={() => {
                setImportClassId(classFilter || classes[0]?.id || '');
                setImportError('');
                setImportModalOpen(true);
              }}
            >
              <Upload size={16} />
              Impor CSV / Excel
            </button>
            <button
              type="button"
              className="ak-btn ak-btn-primary"
              disabled={classes.length === 0}
              onClick={openAddStudentModal}
            >
              <Plus size={16} />
              Tambah siswa
            </button>
          </div>
        </div>

        <div className="ak-grid-2">
          <label className="ak-label">
            Cari nama atau NIS
            <input
              className="ak-input"
              placeholder="Ketik nama siswa atau nomor induk..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </label>
          <label className="ak-label">
            Filter kelas
            <select
              className="ak-select"
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
            >
              <option value="">Semua kelas ({classes.length})</option>
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name} ({GRADE_BAND_LABELS[cls.gradeBand]})
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="ak-table-wrap">
          <table className="ak-table">
            <thead>
              <tr>
                <th>NIS</th>
                <th>Nama Lengkap</th>
                <th>Kelas</th>
                <th>Jenjang</th>
                <th>Tindakan</th>
              </tr>
            </thead>
            <tbody>
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={5} className="ak-muted">
                    Belum ada data siswa yang cocok dengan filter.
                  </td>
                </tr>
              ) : (
                filteredStudents.map((stu) => {
                  const cls = classesById.get(stu.classId);
                  return (
                    <tr key={stu.id}>
                      <td>{stu.nis}</td>
                      <td>
                        <strong>{stu.fullName}</strong>
                      </td>
                      <td>{cls?.name ?? '-'}</td>
                      <td>
                        {cls ? (
                          <span className="ak-badge ak-badge-muted">
                            {GRADE_BAND_LABELS[cls.gradeBand]}
                          </span>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td>
                        <div className="ak-row" style={{ flexWrap: 'nowrap' }}>
                          <button
                            type="button"
                            className="ak-btn ak-btn-sm ak-btn-primary"
                            onClick={() => onJumpToGrade(stu.id, stu.classId)}
                          >
                            <ClipboardCheck size={15} />
                            Nilai
                          </button>
                          <button
                            type="button"
                            className="ak-btn ak-btn-sm"
                            onClick={() => openEditStudentModal(stu)}
                          >
                            <Edit3 size={15} />
                            Edit
                          </button>
                          <button
                            type="button"
                            className="ak-btn ak-btn-sm ak-btn-danger"
                            onClick={() => {
                              setDeletingStudentError('');
                              setDeletingStudent(stu);
                            }}
                          >
                            <Trash2 size={15} />
                            Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal Tambah / Edit Kelas */}
      <AkhlakModal
        open={classModalOpen}
        title={editingClass ? 'Edit Data Kelas' : 'Tambah Kelas Baru'}
        subtitle="Atur nama kelas, jenjang aspek akhlak, serta 1 atau 2 fasilitator pengampu."
        onClose={() => setClassModalOpen(false)}
      >
        <form className="ak-stack-sm" onSubmit={handleSaveClass}>
          {classModalError && (
            <div className="ak-alert ak-alert-error" role="alert">
              {classModalError}
            </div>
          )}
          <label className="ak-label">
            Nama kelas
            <input
              className="ak-input"
              placeholder="Contoh: 4 Tabuhan atau 2 Al-Fatih"
              value={className}
              onChange={(e) => setClassName(e.target.value)}
              required
            />
          </label>
          <label className="ak-label">
            Jenjang kelas
            <select
              className="ak-select"
              value={gradeBand}
              onChange={(e) => setGradeBand(e.target.value as GradeBand)}
            >
              <option value="1-2">Kelas 1-2</option>
              <option value="3-4">Kelas 3-4</option>
              <option value="5-6">Kelas 5-6</option>
            </select>
          </label>
          <label className="ak-label">
            Fasilitator 1 (wajib)
            <select
              className="ak-select"
              value={fac1Id}
              onChange={(e) => setFac1Id(e.target.value)}
              required
            >
              {activeUsers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.fullName}
                </option>
              ))}
            </select>
          </label>
          <label className="ak-label">
            Fasilitator 2 (opsional)
            <select
              className="ak-select"
              value={fac2Id}
              onChange={(e) => setFac2Id(e.target.value)}
            >
              <option value="">Tidak ada (1 fasilitator)</option>
              {activeUsers
                .filter((u) => u.id !== fac1Id)
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.fullName}
                  </option>
                ))}
            </select>
          </label>
          <div className="ak-row" style={{ justifyContent: 'flex-end', marginTop: '8px' }}>
            <button
              type="button"
              className="ak-btn"
              onClick={() => setClassModalOpen(false)}
              disabled={savingClass}
            >
              Batal
            </button>
            <button type="submit" className="ak-btn ak-btn-primary" disabled={savingClass}>
              {editingClass ? <Save size={16} /> : <Plus size={16} />}
              {savingClass ? 'Menyimpan...' : editingClass ? 'Simpan perubahan' : 'Tambah kelas'}
            </button>
          </div>
        </form>
      </AkhlakModal>

      {/* Modal Konfirmasi Hapus Kelas */}
      <ConfirmDeleteModal
        open={Boolean(deletingClass)}
        title="Hapus Kelas"
        description={
          deletingClass
            ? `Yakin ingin menghapus kelas "${deletingClass.name}"? Kelas hanya dapat dihapus jika sudah tidak memiliki siswa.`
            : ''
        }
        busy={deletingClassBusy}
        error={deletingClassError}
        onClose={() => setDeletingClass(null)}
        onConfirm={() => void handleConfirmDeleteClass()}
      />

      {/* Modal Tambah / Edit Siswa */}
      <AkhlakModal
        open={studentModalOpen}
        title={editingStudent ? 'Edit Data Siswa' : 'Tambah Siswa Baru'}
        subtitle="Nama lengkap siswa akan dicetak pada kotak identitas Grafik Pencapaian Siswa."
        onClose={() => setStudentModalOpen(false)}
      >
        <form className="ak-stack-sm" onSubmit={handleSaveStudent}>
          {studentModalError && (
            <div className="ak-alert ak-alert-error" role="alert">
              {studentModalError}
            </div>
          )}
          <label className="ak-label">
            Nomor Induk Siswa (NIS)
            <input
              className="ak-input"
              placeholder="Contoh: 25260011"
              value={studentNis}
              onChange={(e) => setStudentNis(e.target.value)}
              required
            />
          </label>
          <label className="ak-label">
            Nama lengkap siswa
            <input
              className="ak-input"
              placeholder="Contoh: Kanaya Rengganis Wicaksono"
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              required
            />
          </label>
          <label className="ak-label">
            Kelas
            <select
              className="ak-select"
              value={studentClassId || classes[0]?.id || ''}
              onChange={(e) => setStudentClassId(e.target.value)}
              required
            >
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name} ({GRADE_BAND_LABELS[cls.gradeBand]})
                </option>
              ))}
            </select>
          </label>
          <div className="ak-row" style={{ justifyContent: 'flex-end', marginTop: '8px' }}>
            <button
              type="button"
              className="ak-btn"
              onClick={() => setStudentModalOpen(false)}
              disabled={savingStudent}
            >
              Batal
            </button>
            <button type="submit" className="ak-btn ak-btn-primary" disabled={savingStudent}>
              {editingStudent ? <Save size={16} /> : <Plus size={16} />}
              {savingStudent ? 'Menyimpan...' : editingStudent ? 'Simpan perubahan' : 'Tambah siswa'}
            </button>
          </div>
        </form>
      </AkhlakModal>

      {/* Modal Konfirmasi Hapus Siswa */}
      <ConfirmDeleteModal
        open={Boolean(deletingStudent)}
        title="Hapus Data Siswa"
        description={
          deletingStudent
            ? `Yakin ingin menghapus siswa "${deletingStudent.fullName}" (NIS ${deletingStudent.nis}) beserta seluruh riwayat nilai akhlaknya?`
            : ''
        }
        busy={deletingStudentBusy}
        error={deletingStudentError}
        onClose={() => setDeletingStudent(null)}
        onConfirm={() => void handleConfirmDeleteStudent()}
      />

      {/* Modal Impor Siswa Massal */}
      <AkhlakModal
        open={importModalOpen}
        title="Impor Daftar Siswa (CSV / Excel)"
        subtitle="Siapkan berkas berisi kolom NIS dan Nama Lengkap, lalu pilih kelas tujuan."
        onClose={() => setImportModalOpen(false)}
      >
        <div className="ak-stack-sm">
          {importError && (
            <div className="ak-alert ak-alert-error" role="alert">
              {importError}
            </div>
          )}
          <div className="ak-row">
            <button type="button" className="ak-btn ak-btn-sm" onClick={downloadStudentTemplateCsv}>
              <Download size={15} />
              Unduh template CSV
            </button>
            <button type="button" className="ak-btn ak-btn-sm" onClick={downloadStudentTemplateXlsx}>
              <Download size={15} />
              Unduh template Excel
            </button>
          </div>
          <label className="ak-label">
            Kelas tujuan impor
            <select
              className="ak-select"
              value={importClassId || classes[0]?.id || ''}
              onChange={(e) => setImportClassId(e.target.value)}
            >
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name} ({GRADE_BAND_LABELS[cls.gradeBand]})
                </option>
              ))}
            </select>
          </label>
          <div className="ak-row" style={{ justifyContent: 'flex-end', marginTop: '8px' }}>
            <button
              type="button"
              className="ak-btn"
              onClick={() => setImportModalOpen(false)}
              disabled={importing}
            >
              Batal
            </button>
            <label className="ak-btn ak-btn-primary">
              <Upload size={16} />
              {importing ? 'Mengimpor...' : 'Pilih berkas CSV / Excel'}
              <input
                type="file"
                accept=".csv,.xlsx,.xls"
                hidden
                disabled={importing}
                onChange={handleImportFile}
              />
            </label>
          </div>
        </div>
      </AkhlakModal>
    </div>
  );
}
