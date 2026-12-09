import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ClipboardCheck,
  Download,
  Edit3,
  Plus,
  Save,
  Trash2,
  Upload,
  X,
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

  // Class form state
  const [editingClassId, setEditingClassId] = useState<string | null>(null);
  const [className, setClassName] = useState('');
  const [gradeBand, setGradeBand] = useState<GradeBand>('3-4');
  const [fac1Id, setFac1Id] = useState(activeUsers[0]?.id ?? '');
  const [fac2Id, setFac2Id] = useState('');
  const [savingClass, setSavingClass] = useState(false);

  // Student form & filter state
  const [classFilter, setClassFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [studentNis, setStudentNis] = useState('');
  const [studentName, setStudentName] = useState('');
  const [studentClassId, setStudentClassId] = useState(classes[0]?.id ?? '');
  const [savingStudent, setSavingStudent] = useState(false);

  // Import state
  const [importClassId, setImportClassId] = useState(classes[0]?.id ?? '');
  const [importing, setImporting] = useState(false);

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

  function startEditClass(cls: AkhlakClass) {
    setEditingClassId(cls.id);
    setClassName(cls.name);
    setGradeBand(cls.gradeBand);
    setFac1Id(cls.facilitator1Id);
    setFac2Id(cls.facilitator2Id ?? '');
    setError('');
    setMessage('');
  }

  function resetClassForm() {
    setEditingClassId(null);
    setClassName('');
    setGradeBand('3-4');
    setFac1Id(activeUsers[0]?.id ?? '');
    setFac2Id('');
  }

  async function handleSaveClass(e: FormEvent) {
    e.preventDefault();
    if (!activeYear) {
      setError('Belum ada tahun ajaran aktif.');
      return;
    }
    setError('');
    setMessage('');
    setSavingClass(true);
    try {
      if (editingClassId) {
        await akhlakApi.updateClass(editingClassId, {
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
      resetClassForm();
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan data kelas.');
    } finally {
      setSavingClass(false);
    }
  }

  async function handleDeleteClass(cls: AkhlakClass) {
    const count = studentCountsByClass.get(cls.id) ?? 0;
    if (count > 0) {
      setError(`Kelas ${cls.name} masih berisi ${count} siswa. Pindahkan atau hapus siswa terlebih dahulu.`);
      return;
    }
    if (!window.confirm(`Hapus kelas "${cls.name}"?`)) return;
    setError('');
    setMessage('');
    try {
      await akhlakApi.deleteClass(cls.id);
      if (editingClassId === cls.id) resetClassForm();
      await onRefresh();
      setMessage(`Kelas ${cls.name} berhasil dihapus.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus kelas.');
    }
  }

  function startEditStudent(stu: AkhlakStudent) {
    setEditingStudentId(stu.id);
    setStudentNis(stu.nis);
    setStudentName(stu.fullName);
    setStudentClassId(stu.classId);
    setError('');
    setMessage('');
  }

  function resetStudentForm() {
    setEditingStudentId(null);
    setStudentNis('');
    setStudentName('');
    setStudentClassId(classes[0]?.id ?? '');
  }

  async function handleSaveStudent(e: FormEvent) {
    e.preventDefault();
    const targetClass = studentClassId || classes[0]?.id || '';
    if (!targetClass) {
      setError('Tambahkan kelas terlebih dahulu sebelum mendaftarkan siswa.');
      return;
    }
    setError('');
    setMessage('');
    setSavingStudent(true);
    try {
      if (editingStudentId) {
        await akhlakApi.updateStudent(editingStudentId, {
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
      resetStudentForm();
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan data siswa.');
    } finally {
      setSavingStudent(false);
    }
  }

  async function handleDeleteStudent(stu: AkhlakStudent) {
    if (!window.confirm(`Hapus siswa "${stu.fullName}" beserta seluruh riwayat nilai akhlaknya?`)) {
      return;
    }
    setError('');
    setMessage('');
    try {
      await akhlakApi.deleteStudent(stu.id);
      if (editingStudentId === stu.id) resetStudentForm();
      await onRefresh();
      setMessage(`Siswa ${stu.fullName} berhasil dihapus.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus siswa.');
    }
  }

  async function handleImportFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const targetClassId = importClassId || classes[0]?.id || '';
    if (!targetClassId) {
      setError('Pilih kelas tujuan impor terlebih dahulu.');
      return;
    }
    setError('');
    setMessage('');
    setImporting(true);
    try {
      const rows = await parseStudentImportFile(file);
      if (rows.length === 0) {
        setError('Tidak ditemukan baris siswa valid (butuh kolom NIS dan Nama Lengkap).');
        return;
      }
      const result = await akhlakApi.importStudents(targetClassId, rows);
      await onRefresh();
      setMessage(
        `Impor selesai: ${result.created} siswa ditambahkan, ${result.updated} diperbarui, ${result.skipped} dilewati.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengimpor berkas siswa.');
    } finally {
      setImporting(false);
    }
  }

  const classesById = useMemo(() => new Map(classes.map((c) => [c.id, c])), [classes]);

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
        <div>
          <h2>Kelas & Fasilitator Pengampu</h2>
          <p className="ak-muted">
            Setiap kelas memiliki jenjang (Kelas 1-2, 3-4, atau 5-6) yang menentukan aspek akhlak aktif,
            serta mendukung 1 atau 2 fasilitator untuk kolom tanda tangan grafik.
          </p>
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
                        <div className="ak-row">
                          <button
                            type="button"
                            className="ak-btn ak-btn-sm"
                            onClick={() => startEditClass(cls)}
                          >
                            <Edit3 size={15} />
                            Edit
                          </button>
                          <button
                            type="button"
                            className="ak-btn ak-btn-sm ak-btn-danger"
                            onClick={() => handleDeleteClass(cls)}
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

        {isAdmin && (
          <form className="ak-stack-sm" onSubmit={handleSaveClass}>
            <div className="ak-row-between">
              <h3>{editingClassId ? 'Edit Kelas' : 'Tambah Kelas Baru'}</h3>
              {editingClassId && (
                <button type="button" className="ak-btn ak-btn-sm" onClick={resetClassForm}>
                  <X size={15} />
                  Batal edit
                </button>
              )}
            </div>
            <div className="ak-grid-4">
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
            </div>
            <div className="ak-row">
              <button type="submit" className="ak-btn ak-btn-primary" disabled={savingClass}>
                {editingClassId ? <Save size={16} /> : <Plus size={16} />}
                {savingClass
                  ? 'Menyimpan...'
                  : editingClassId
                    ? 'Simpan perubahan kelas'
                    : 'Tambah kelas'}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Bagian 2: Daftar Siswa & Impor */}
      <section className="ak-surface ak-stack">
        <div className="ak-row-between">
          <div>
            <h2>Daftar Siswa ({filteredStudents.length})</h2>
            <p className="ak-muted">
              Kelola siswa per kelas, tambah satu per satu, atau impor massal dari CSV/Excel.
            </p>
          </div>
          <div className="ak-row">
            <button type="button" className="ak-btn ak-btn-sm" onClick={downloadStudentTemplateCsv}>
              <Download size={15} />
              Template CSV
            </button>
            <button type="button" className="ak-btn ak-btn-sm" onClick={downloadStudentTemplateXlsx}>
              <Download size={15} />
              Template Excel
            </button>
          </div>
        </div>

        <form className="ak-stack-sm" onSubmit={handleSaveStudent}>
          <div className="ak-row-between">
            <h3>{editingStudentId ? 'Edit Data Siswa' : 'Tambah Siswa'}</h3>
            {editingStudentId && (
              <button type="button" className="ak-btn ak-btn-sm" onClick={resetStudentForm}>
                <X size={15} />
                Batal edit
              </button>
            )}
          </div>
          <div className="ak-grid-3">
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
          </div>
          <div className="ak-row-between">
            <button type="submit" className="ak-btn ak-btn-primary" disabled={savingStudent}>
              {editingStudentId ? <Save size={16} /> : <Plus size={16} />}
              {savingStudent
                ? 'Menyimpan...'
                : editingStudentId
                  ? 'Simpan perubahan siswa'
                  : 'Tambah siswa'}
            </button>

            <div className="ak-row">
              <select
                className="ak-select"
                style={{ width: 'auto' }}
                aria-label="Kelas tujuan impor"
                value={importClassId || classes[0]?.id || ''}
                onChange={(e) => setImportClassId(e.target.value)}
              >
                {classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    Impor ke: {cls.name}
                  </option>
                ))}
              </select>
              <label className="ak-btn">
                <Upload size={16} />
                {importing ? 'Mengimpor...' : 'Impor CSV / Excel'}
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
        </form>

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
                        <div className="ak-row">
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
                            onClick={() => startEditStudent(stu)}
                          >
                            <Edit3 size={15} />
                            Edit
                          </button>
                          <button
                            type="button"
                            className="ak-btn ak-btn-sm ak-btn-danger"
                            onClick={() => handleDeleteStudent(stu)}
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
    </div>
  );
}
