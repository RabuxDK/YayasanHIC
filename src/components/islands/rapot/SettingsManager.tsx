import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { ImageOff, KeyRound, PencilLine, School, Trash2, Upload } from 'lucide-react';
import type {
  AcademicTerm,
  ClassRoom,
  InstitutionSettings,
  RapotUser,
  SubjectMaster,
  UserRole,
} from '../../../types/rapot';
import {
  DEFAULT_PREDICATE_THRESHOLDS,
  formatPredicateRangeSummary,
  getPredicateThresholds,
  validatePredicateThresholds,
} from '../../../services/rapotLogic';

interface Props {
  settings: InstitutionSettings;
  terms: AcademicTerm[];
  subjects: SubjectMaster[];
  users: RapotUser[];
  classes?: ClassRoom[];
  currentUserId?: string;
  hideSubjectsSection?: boolean;
  hideUsersSection?: boolean;
  onSaveSettings: (next: InstitutionSettings, toastMessage?: string) => Promise<void>;
  onSaveTerm: (payload: Omit<AcademicTerm, 'id'> & { id?: string }) => Promise<void>;
  onSaveSubject: (payload: Omit<SubjectMaster, 'id'> & { id?: string }) => Promise<void>;
  onDeleteSubject: (subjectId: string) => Promise<void>;
  onSaveUser: (payload: {
    id?: string;
    username: string;
    fullName: string;
    role: UserRole;
    password?: string;
    isActive: boolean;
  }) => Promise<void>;
}

const LOGO_PRESETS = [
  { label: "Logo Rumah Qur'an", url: '/images/program-quran-640.png' },
  { label: 'Logo Yayasan HIC', url: '/images/logo-hic-320.png' },
];

const MAX_LOGO_FILE_BYTES = 2 * 1024 * 1024;
const MAX_LOGO_DIMENSION = 240;

function isValidLogoSource(raw: string): boolean {
  const val = raw.trim();
  if (!val) return true;
  if (val.startsWith('/')) return true;
  if (/^https?:\/\//i.test(val)) return true;
  if (/^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,/i.test(val)) return true;
  return false;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });
}

async function compressLogoFile(file: File): Promise<string> {
  if (file.type === 'image/svg+xml') {
    const dataUrl = await readFileAsDataUrl(file);
    if (dataUrl.length > 200_000) {
      throw new Error('Ukuran file SVG terlalu besar. Gunakan gambar di bawah 150 KB.');
    }
    return dataUrl;
  }

  const rawUrl = await readFileAsDataUrl(file);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, MAX_LOGO_DIMENSION / Math.max(img.width || 1, img.height || 1));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(rawUrl);
        return;
      }
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      const output = canvas.toDataURL('image/png');
      resolve(output);
    };
    img.onerror = () => reject(new Error('File gambar tidak dapat diproses. Pastikan format PNG, JPG, WebP, atau SVG.'));
    img.src = rawUrl;
  });
}

export function SettingsManager({
  settings,
  terms,
  subjects,
  users,
  classes = [],
  currentUserId = '',
  hideSubjectsSection = false,
  hideUsersSection = false,
  onSaveSettings,
  onSaveTerm,
  onSaveSubject,
  onDeleteSubject,
  onSaveUser,
}: Props) {
  const [orgForm, setOrgForm] = useState<InstitutionSettings>(settings);
  const [savingOrg, setSavingOrg] = useState(false);
  const [logoError, setLogoError] = useState('');
  const [logoPreviewBroken, setLogoPreviewBroken] = useState(false);
  const logoFileInputRef = useRef<HTMLInputElement>(null);

  const initialThresholds = getPredicateThresholds(settings);
  const [predMinA, setPredMinA] = useState(String(initialThresholds.minA));
  const [predMinB, setPredMinB] = useState(String(initialThresholds.minB));
  const [predMinC, setPredMinC] = useState(String(initialThresholds.minC));
  const [predError, setPredError] = useState('');
  const [savingPred, setSavingPred] = useState(false);

  const [academicYear, setAcademicYear] = useState('2026/2027');
  const [semester, setSemester] = useState<1 | 2>(1);
  const [reportDate, setReportDate] = useState('');
  const [termError, setTermError] = useState('');

  const [addUserOpen, setAddUserOpen] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('guru');
  const [newPassword, setNewPassword] = useState('');
  const [userError, setUserError] = useState('');
  const [addingUser, setAddingUser] = useState(false);

  const [resetUser, setResetUser] = useState<RapotUser | null>(null);
  const [resetPassword, setResetPassword] = useState('');
  const [resetError, setResetError] = useState('');
  const [resetSaving, setResetSaving] = useState(false);

  const [editUser, setEditUser] = useState<RapotUser | null>(null);
  const [editUsername, setEditUsername] = useState('');
  const [editFullName, setEditFullName] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('guru');
  const [editIsActive, setEditIsActive] = useState(true);
  const [editPassword, setEditPassword] = useState('');
  const [editUserError, setEditUserError] = useState('');
  const [savingEditUser, setSavingEditUser] = useState(false);

  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [subName, setSubName] = useState('');
  const [subKkm, setSubKkm] = useState(70);
  const [subTemplate, setSubTemplate] = useState('');

  const [addSubjectOpen, setAddSubjectOpen] = useState(false);
  const [newSubName, setNewSubName] = useState('');
  const [newSubKkm, setNewSubKkm] = useState(70);
  const [newSubTemplate, setNewSubTemplate] = useState(
    'Alhamdulillah, ananda {nama} {predikat} dalam hal ...',
  );
  const [newSubError, setNewSubError] = useState('');
  const [addingSubject, setAddingSubject] = useState(false);

  useEffect(() => {
    setOrgForm(settings);
    setLogoError('');
    setLogoPreviewBroken(false);
    const next = getPredicateThresholds(settings);
    setPredMinA(String(next.minA));
    setPredMinB(String(next.minB));
    setPredMinC(String(next.minC));
    setPredError('');
  }, [settings]);

  useEffect(() => {
    if (!resetUser && !editUser && !addSubjectOpen && !addUserOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      if (resetUser) setResetUser(null);
      if (editUser) setEditUser(null);
      if (addSubjectOpen) setAddSubjectOpen(false);
      if (addUserOpen) setAddUserOpen(false);
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [resetUser, editUser, addSubjectOpen, addUserOpen]);

  async function handleLogoFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setLogoError('');

    if (!file.type.startsWith('image/')) {
      setLogoError('Pilih file gambar (PNG, JPG, WebP, atau SVG).');
      return;
    }
    if (file.size > MAX_LOGO_FILE_BYTES) {
      setLogoError('Ukuran file maksimal 2 MB.');
      return;
    }

    try {
      const dataUrl = await compressLogoFile(file);
      setLogoPreviewBroken(false);
      setOrgForm((prev) => ({ ...prev, logoUrl: dataUrl }));
    } catch (err) {
      setLogoError(err instanceof Error ? err.message : 'Gagal memproses file logo.');
    }
  }

  async function handleSaveOrg(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLogoError('');
    const cleanLogo = orgForm.logoUrl.trim();
    if (!isValidLogoSource(cleanLogo)) {
      setLogoError(
        'Alamat logo tidak valid. Kosongkan jika tanpa logo, unggah gambar, atau gunakan URL https:// atau path diawali /.',
      );
      return;
    }

    setSavingOrg(true);
    try {
      await onSaveSettings(
        {
          ...orgForm,
          logoUrl: cleanLogo,
          predicateMinA: settings.predicateMinA,
          predicateMinB: settings.predicateMinB,
          predicateMinC: settings.predicateMinC,
        },
        'Pengaturan kop dan kepala lembaga tersimpan.',
      );
    } catch (err) {
      setLogoError(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan kop.');
    } finally {
      setSavingOrg(false);
    }
  }

  const parsedThresholds = {
    minA: predMinA.trim() === '' ? Number.NaN : Number(predMinA),
    minB: predMinB.trim() === '' ? Number.NaN : Number(predMinB),
    minC: predMinC.trim() === '' ? Number.NaN : Number(predMinC),
  };
  const livePredValidation = validatePredicateThresholds(parsedThresholds);

  async function handleSavePredicates(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPredError('');
    if (livePredValidation) {
      setPredError(livePredValidation);
      return;
    }
    setSavingPred(true);
    try {
      await onSaveSettings(
        {
          ...settings,
          predicateMinA: parsedThresholds.minA,
          predicateMinB: parsedThresholds.minB,
          predicateMinC: parsedThresholds.minC,
        },
        `Batas nilai predikat diperbarui (${formatPredicateRangeSummary(parsedThresholds)}).`,
      );
    } catch (err) {
      setPredError(err instanceof Error ? err.message : 'Gagal menyimpan batas nilai predikat.');
    } finally {
      setSavingPred(false);
    }
  }

  function handleResetPredicates() {
    setPredMinA(String(DEFAULT_PREDICATE_THRESHOLDS.minA));
    setPredMinB(String(DEFAULT_PREDICATE_THRESHOLDS.minB));
    setPredMinC(String(DEFAULT_PREDICATE_THRESHOLDS.minC));
    setPredError('');
  }

  async function handleAddTerm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTermError('');
    if (!academicYear.trim() || !reportDate.trim()) {
      setTermError('Tahun ajaran dan tanggal cetak rapot wajib diisi.');
      return;
    }
    await onSaveTerm({
      academicYear: academicYear.trim(),
      semester,
      reportDate: reportDate.trim(),
      isActive: true,
    });
    setReportDate('');
  }

  async function handleAddUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setUserError('');
    if (!newUsername.trim() || !newFullName.trim() || newPassword.length < 6) {
      setUserError('Username, nama lengkap, dan sandi minimal 6 karakter wajib diisi.');
      return;
    }
    setAddingUser(true);
    try {
      await onSaveUser({
        username: newUsername.trim(),
        fullName: newFullName.trim(),
        role: newRole,
        password: newPassword,
        isActive: true,
      });
      setNewUsername('');
      setNewFullName('');
      setNewPassword('');
      setAddUserOpen(false);
    } catch (err) {
      setUserError(err instanceof Error ? err.message : 'Gagal membuat akun pengguna.');
    } finally {
      setAddingUser(false);
    }
  }

  function openEditUserModal(target: RapotUser) {
    setEditUser(target);
    setEditUsername(target.username);
    setEditFullName(target.fullName);
    setEditRole(target.role);
    setEditIsActive(target.isActive);
    setEditPassword('');
    setEditUserError('');
  }

  async function handleEditUserSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editUser) return;
    setEditUserError('');

    const cleanUsername = editUsername.trim().toLowerCase();
    const cleanName = editFullName.trim();
    if (cleanUsername.length < 3) {
      setEditUserError('Username minimal 3 karakter.');
      return;
    }
    if (cleanName.length < 2) {
      setEditUserError('Nama lengkap minimal 2 karakter.');
      return;
    }
    if (editPassword.length > 0 && editPassword.length < 6) {
      setEditUserError('Jika ingin mengganti kata sandi, minimal 6 karakter.');
      return;
    }

    const isSelf = editUser.id === currentUserId;
    setSavingEditUser(true);
    try {
      await onSaveUser({
        id: editUser.id,
        username: cleanUsername,
        fullName: cleanName,
        role: isSelf ? editUser.role : editRole,
        isActive: isSelf ? true : editIsActive,
        ...(editPassword.length >= 6 ? { password: editPassword } : {}),
      });
      setEditUser(null);
      setEditPassword('');
    } catch (err) {
      setEditUserError(err instanceof Error ? err.message : 'Gagal menyimpan perubahan akun.');
    } finally {
      setSavingEditUser(false);
    }
  }

  async function handleResetPasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!resetUser) return;
    setResetError('');
    if (resetPassword.length < 6) {
      setResetError('Kata sandi baru minimal 6 karakter.');
      return;
    }
    setResetSaving(true);
    try {
      await onSaveUser({
        id: resetUser.id,
        username: resetUser.username,
        fullName: resetUser.fullName,
        role: resetUser.role,
        password: resetPassword,
        isActive: resetUser.isActive,
      });
      setResetUser(null);
      setResetPassword('');
    } catch (err) {
      setResetError(err instanceof Error ? err.message : 'Gagal mereset kata sandi.');
    } finally {
      setResetSaving(false);
    }
  }

  function startEditSubject(subject: SubjectMaster) {
    setEditingSubjectId(subject.id);
    setSubName(subject.name);
    setSubKkm(subject.kkmDefault);
    setSubTemplate(subject.competencyTemplate);
  }

  async function handleSaveSubject(subject: SubjectMaster) {
    await onSaveSubject({
      id: subject.id,
      code: subject.code,
      name: subName.trim() || subject.name,
      kkmDefault: Math.max(1, Math.min(100, subKkm)),
      sortOrder: subject.sortOrder,
      competencyTemplate: subTemplate.trim() || subject.competencyTemplate,
    });
    setEditingSubjectId(null);
  }

  function openAddSubjectModal() {
    setNewSubName('');
    setNewSubKkm(70);
    setNewSubTemplate('Alhamdulillah, ananda {nama} {predikat} dalam hal ...');
    setNewSubError('');
    setAddSubjectOpen(true);
  }

  async function handleAddSubject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNewSubError('');
    const cleanName = newSubName.trim();
    const cleanTemplate = newSubTemplate.trim();
    if (!cleanName || !cleanTemplate) {
      setNewSubError('Nama muatan pelajaran dan template deskripsi wajib diisi.');
      return;
    }

    const baseSlug =
      cleanName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'mapel';
    const existingCodes = new Set(subjects.map((s) => s.code.toLowerCase()));
    let code = baseSlug;
    let suffix = 2;
    while (existingCodes.has(code)) {
      code = `${baseSlug}-${suffix}`;
      suffix += 1;
    }

    const nextOrder =
      subjects.reduce((max, item) => Math.max(max, item.sortOrder), 0) + 1;

    setAddingSubject(true);
    try {
      await onSaveSubject({
        code,
        name: cleanName,
        kkmDefault: Math.max(1, Math.min(100, newSubKkm || 70)),
        sortOrder: nextOrder,
        competencyTemplate: cleanTemplate,
      });
      setAddSubjectOpen(false);
    } catch (err) {
      setNewSubError(
        err instanceof Error ? err.message : 'Gagal menambahkan muatan pelajaran.',
      );
    } finally {
      setAddingSubject(false);
    }
  }

  return (
    <div className="mgr-grid rapot-no-print">
      <div className="mgr-header">
        <div className="wb-heading">
          <h1 className="er-title-with-icon">
            <School size={24} aria-hidden="true" />
            <span>Data &amp; pengaturan lembaga</span>
          </h1>
          <p>
            {hideUsersSection
              ? 'Identitas kop lembaga, logo rapot, tahun ajaran, dan batas nilai predikat (A, B, C, D).'
              : 'Identitas kop lembaga, tahun ajaran, batas nilai predikat (A, B, C, D), dan akun guru kelas.'}
          </p>
        </div>
      </div>

      {/* Baris 1: 2 kolom seimbang (Kop Lembaga | Tahun Ajaran & Semester) */}
      <div className="settings-split">
        <form className="wb-panel" onSubmit={handleSaveOrg}>
          <div className="wb-section-head">
            <div>
              <h2>Kop lembaga dan tanda tangan</h2>
              <p>Muncul pada bagian atas halaman 1 dan blok tanda tangan halaman 2.</p>
            </div>
          </div>

          <div className="field">
            <label htmlFor="org-name">Nama lembaga (kop rapot)</label>
            <input
              id="org-name"
              type="text"
              className="input"
              value={orgForm.name}
              onChange={(e) => setOrgForm({ ...orgForm, name: e.target.value })}
            />
          </div>

          <div className="field">
            <label htmlFor="org-city">Kota / kabupaten cetak</label>
            <input
              id="org-city"
              type="text"
              className="input"
              value={orgForm.city}
              onChange={(e) => setOrgForm({ ...orgForm, city: e.target.value })}
            />
          </div>

          <div className="field">
            <label htmlFor="org-logo">Logo kop (opsional, boleh kosong)</label>
            <div className="er-logo-picker">
              <div className="er-logo-preview" aria-label="Pratinjau logo kop">
                {orgForm.logoUrl.trim() && !logoPreviewBroken ? (
                  <img
                    src={orgForm.logoUrl.trim()}
                    alt={`Pratinjau logo ${orgForm.name || 'lembaga'}`}
                    onError={() => setLogoPreviewBroken(true)}
                  />
                ) : (
                  <span className="er-logo-empty">
                    <ImageOff size={20} aria-hidden="true" />
                    <span>{logoPreviewBroken ? 'Gagal muat' : 'Tanpa logo'}</span>
                  </span>
                )}
              </div>

              <div className="er-logo-controls">
                <input
                  id="org-logo"
                  type="text"
                  className="input"
                  placeholder="Kosongkan jika tanpa logo, atau tempel URL / path gambar"
                  value={orgForm.logoUrl.startsWith('data:image/') ? '' : orgForm.logoUrl}
                  onChange={(e) => {
                    setLogoError('');
                    setLogoPreviewBroken(false);
                    setOrgForm({ ...orgForm, logoUrl: e.target.value });
                  }}
                />
                {orgForm.logoUrl.startsWith('data:image/') && (
                  <span className="field-hint">
                    Menggunakan file logo yang diunggah dari perangkat. Klik Simpan pengaturan kop
                    untuk menerapkan.
                  </span>
                )}

                <input
                  ref={logoFileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  className="sr-only"
                  aria-label="Unggah file gambar logo kop"
                  onChange={handleLogoFileChange}
                />

                <div className="er-logo-actions">
                  <button
                    type="button"
                    className="btn btn-quiet rapot-btn-sm"
                    onClick={() => logoFileInputRef.current?.click()}
                  >
                    <Upload size={15} aria-hidden="true" />
                    <span>Unggah gambar</span>
                  </button>
                  {orgForm.logoUrl.trim() !== '' && (
                    <button
                      type="button"
                      className="btn rapot-btn-danger rapot-btn-sm"
                      onClick={() => {
                        setLogoError('');
                        setLogoPreviewBroken(false);
                        setOrgForm({ ...orgForm, logoUrl: '' });
                      }}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                      <span>Hapus logo</span>
                    </button>
                  )}
                </div>

                <div className="tpl-token-bar" aria-label="Pilihan cepat logo bawaan">
                  {LOGO_PRESETS.map((preset) => (
                    <button
                      key={preset.url}
                      type="button"
                      className="tpl-token-btn"
                      onClick={() => {
                        setLogoError('');
                        setLogoPreviewBroken(false);
                        setOrgForm({ ...orgForm, logoUrl: preset.url });
                      }}
                    >
                      Pakai {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {logoError && (
              <div className="form-status" data-tone="error" role="alert">
                {logoError}
              </div>
            )}
          </div>

          <div className="field">
            <label htmlFor="org-head-title">Jabatan kepala lembaga</label>
            <input
              id="org-head-title"
              type="text"
              className="input"
              value={orgForm.headTitle}
              onChange={(e) => setOrgForm({ ...orgForm, headTitle: e.target.value })}
            />
          </div>

          <div className="field">
            <label htmlFor="org-head-name">Nama dan gelar kepala lembaga</label>
            <input
              id="org-head-name"
              type="text"
              className="input"
              value={orgForm.headName}
              onChange={(e) => setOrgForm({ ...orgForm, headName: e.target.value })}
            />
          </div>

          <p className="field-hint">
            Template kalimat sikap, mapel, dan catatan doa dapat diatur di menu{' '}
            <strong>Template deskripsi</strong>.
          </p>

          <div className="form-actions form-actions-end">
            <button
              type="submit"
              className="btn rapot-btn-primary rapot-btn-sm"
              disabled={savingOrg}
            >
              {savingOrg ? 'Menyimpan...' : 'Simpan pengaturan kop'}
            </button>
          </div>
        </form>

        <section className="wb-panel" aria-labelledby="term-heading">
          <div className="wb-section-head">
            <div>
              <h2 id="term-heading">Tahun ajaran dan semester</h2>
              <p>Tanggal cetak tampil di atas nama guru kelas pada halaman 2.</p>
            </div>
          </div>

          <div className="mgr-table-wrap">
            <table className="mgr-table mgr-table--compact">
              <thead>
                <tr>
                  <th>T.A</th>
                  <th>Sem</th>
                  <th>Tanggal cetak</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {terms.map((t) => (
                  <tr key={t.id}>
                    <td className="num">{t.academicYear}</td>
                    <td className="num">{t.semester}</td>
                    <td>{t.reportDate}</td>
                    <td>
                      {t.isActive ? (
                        <span className="status-tag" data-status="final">
                          Aktif
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="wb-inline-btn"
                          onClick={() => void onSaveTerm({ ...t, isActive: true })}
                        >
                          Aktifkan
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <form className="login-form" onSubmit={handleAddTerm}>
            <div className="field-row">
              <div className="field">
                <label htmlFor="new-ta">Tahun ajaran baru</label>
                <input
                  id="new-ta"
                  type="text"
                  className="input"
                  placeholder="2026/2027"
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="new-sem">Semester</label>
                <select
                  id="new-sem"
                  className="input"
                  value={semester}
                  onChange={(e) => setSemester(Number(e.target.value) as 1 | 2)}
                >
                  <option value={1}>Semester 1</option>
                  <option value={2}>Semester 2</option>
                </select>
              </div>
            </div>

            <div className="field">
              <label htmlFor="new-date">Tanggal cetak rapot</label>
              <input
                id="new-date"
                type="text"
                className="input"
                placeholder="Contoh: 20 Desember 2026"
                value={reportDate}
                onChange={(e) => setReportDate(e.target.value)}
              />
            </div>

            {termError && (
              <div className="form-status" data-tone="error" role="alert">
                {termError}
              </div>
            )}

            <div className="form-actions form-actions-end">
              <button type="submit" className="btn btn-quiet rapot-btn-sm">
                Tambah semester aktif
              </button>
            </div>
          </form>
        </section>
      </div>

      {/* Baris 2: Full-width Akun Guru & Admin */}
      {!hideUsersSection && (
      <section className="wb-panel" aria-labelledby="users-heading">
        <div className="wb-section-head">
          <div>
            <h2 id="users-heading">Akun guru dan admin ({users.length})</h2>
            <p>Guru kelas hanya melihat dan menilai santri di kelas binaannya.</p>
          </div>
          <button
            type="button"
            className="btn rapot-btn-primary rapot-btn-sm"
            onClick={() => {
              setNewUsername('');
              setNewFullName('');
              setNewRole('guru');
              setNewPassword('');
              setUserError('');
              setAddUserOpen(true);
            }}
          >
            Tambah akun
          </button>
        </div>

        <div className="mgr-table-wrap">
          <table className="mgr-table">
            <thead>
              <tr>
                <th>Username</th>
                <th>Nama dan gelar</th>
                <th>Peran</th>
                <th>Kelas binaan</th>
                <th style={{ width: '105px' }}>Status</th>
                <th style={{ width: '240px' }}>Tindakan</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const ownedClasses = classes
                  .filter((c) => c.teacherId === u.id)
                  .map((c) => c.name);
                return (
                  <tr key={u.id}>
                    <td>{u.username}</td>
                    <td>
                      <strong>{u.fullName}</strong>
                      {u.id === currentUserId && (
                        <div className="er-cell-sub">Akun Anda saat ini</div>
                      )}
                    </td>
                    <td>{u.role === 'admin' ? 'Admin' : 'Guru kelas'}</td>
                    <td>
                      {ownedClasses.length > 0
                        ? ownedClasses.join(', ')
                        : u.role === 'admin'
                          ? 'Semua kelas'
                          : '-'}
                    </td>
                    <td>
                      <span
                        className="status-tag"
                        data-status={u.isActive ? 'final' : 'ungraded'}
                      >
                        {u.isActive ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td>
                      <div className="mgr-row-actions er-row-actions-inline">
                        <button
                          type="button"
                          className="btn rapot-btn-primary rapot-btn-sm"
                          onClick={() => openEditUserModal(u)}
                        >
                          <PencilLine size={15} aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-quiet rapot-btn-sm"
                          onClick={() => {
                            setResetUser(u);
                            setResetPassword('');
                            setResetError('');
                          }}
                        >
                          <KeyRound size={15} aria-hidden="true" />
                          <span>Reset sandi</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
      )}

      {/* Baris 3: Full-width Batas Nilai Predikat */}
      <form
        className="wb-panel"
        aria-labelledby="predicate-heading"
        onSubmit={handleSavePredicates}
      >
        <div className="wb-section-head">
          <div>
            <h2 id="predicate-heading">Batas nilai predikat (A, B, C, D)</h2>
            <p>
              Digunakan otomatis pada Tabel C (Pengetahuan dan Keterampilan) saat guru mengisi nilai
              santri.
            </p>
          </div>
          <button
            type="button"
            className="wb-inline-btn"
            onClick={handleResetPredicates}
          >
            Reset standar (90 / 80 / 70)
          </button>
        </div>

        <div className="predicate-grid">
          <div className="field">
            <label htmlFor="pred-min-a">Batas minimum A (Sangat baik)</label>
            <input
              id="pred-min-a"
              type="number"
              min={3}
              max={100}
              className="input num"
              value={predMinA}
              onChange={(e) => {
                setPredMinA(e.target.value);
                setPredError('');
              }}
            />
            <span className="field-hint num">
              Rentang:{' '}
              {livePredValidation === null ? `${parsedThresholds.minA}-100` : '-'}
            </span>
          </div>

          <div className="field">
            <label htmlFor="pred-min-b">Batas minimum B (Baik)</label>
            <input
              id="pred-min-b"
              type="number"
              min={2}
              max={99}
              className="input num"
              value={predMinB}
              onChange={(e) => {
                setPredMinB(e.target.value);
                setPredError('');
              }}
            />
            <span className="field-hint num">
              Rentang:{' '}
              {livePredValidation === null
                ? `${parsedThresholds.minB}-${parsedThresholds.minA - 1}`
                : '-'}
            </span>
          </div>

          <div className="field">
            <label htmlFor="pred-min-c">Batas minimum C (Cukup baik)</label>
            <input
              id="pred-min-c"
              type="number"
              min={1}
              max={98}
              className="input num"
              value={predMinC}
              onChange={(e) => {
                setPredMinC(e.target.value);
                setPredError('');
              }}
            />
            <span className="field-hint num">
              Rentang:{' '}
              {livePredValidation === null
                ? `${parsedThresholds.minC}-${parsedThresholds.minB - 1}`
                : '-'}
            </span>
          </div>

          <div className="field">
            <span className="field-label">Predikat D (Perlu bimbingan)</span>
            <div className="predicate-d-box num" aria-label="Rentang otomatis predikat D">
              {livePredValidation === null ? `< ${parsedThresholds.minC}` : '-'}
            </div>
            <span className="field-hint">Otomatis di bawah batas C</span>
          </div>
        </div>

        {(predError || livePredValidation) && (
          <div className="form-status" data-tone="error" role="alert">
            {predError || livePredValidation}
          </div>
        )}

        <div className="form-actions form-actions-end">
          <button
            type="submit"
            className="btn rapot-btn-primary rapot-btn-sm"
            disabled={savingPred || livePredValidation !== null}
            aria-busy={savingPred}
          >
            {savingPred ? 'Menyimpan...' : 'Simpan batas predikat'}
          </button>
        </div>
      </form>

      {/* Baris 4: Full-width Master Muatan Pelajaran */}
      {!hideSubjectsSection && (
      <section className="wb-panel" aria-labelledby="mapel-heading">
        <div className="wb-section-head">
          <div>
            <h2 id="mapel-heading">Master muatan pelajaran ({subjects.length})</h2>
            <p>
              Template kompetensi dipakai otomatis untuk menyusun deskripsi nilai pada Tabel C.
            </p>
          </div>
          <button
            type="button"
            className="btn rapot-btn-primary rapot-btn-sm"
            onClick={openAddSubjectModal}
          >
            Tambah muatan pelajaran
          </button>
        </div>

        <div className="mgr-table-wrap">
          <table className="mgr-table">
            <thead>
              <tr>
                <th>No</th>
                <th>Muatan pelajaran</th>
                <th>KKM</th>
                <th>Template kompetensi deskripsi</th>
                <th>Tindakan</th>
              </tr>
            </thead>
            <tbody>
              {subjects.map((subject, idx) => {
                const isEditing = editingSubjectId === subject.id;
                return (
                  <tr key={subject.id}>
                    <td className="num">{idx + 1}</td>
                    <td>
                      {isEditing ? (
                        <input
                          type="text"
                          className="input"
                          value={subName}
                          onChange={(e) => setSubName(e.target.value)}
                        />
                      ) : (
                        <strong>{subject.name}</strong>
                      )}
                    </td>
                    <td className="num">
                      {isEditing ? (
                        <input
                          type="number"
                          min={1}
                          max={100}
                          className="input num"
                          value={subKkm}
                          onChange={(e) => setSubKkm(Number(e.target.value))}
                        />
                      ) : (
                        subject.kkmDefault
                      )}
                    </td>
                    <td>
                      {isEditing ? (
                        <textarea
                          className="input"
                          rows={2}
                          value={subTemplate}
                          onChange={(e) => setSubTemplate(e.target.value)}
                        />
                      ) : (
                        subject.competencyTemplate
                      )}
                    </td>
                    <td>
                      {isEditing ? (
                        <div className="mgr-row-actions">
                          <button
                            type="button"
                            className="btn rapot-btn-primary rapot-btn-sm"
                            onClick={() => void handleSaveSubject(subject)}
                          >
                            Simpan
                          </button>
                          <button
                            type="button"
                            className="btn btn-quiet rapot-btn-sm"
                            onClick={() => setEditingSubjectId(null)}
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <div className="mgr-row-actions">
                          <button
                            type="button"
                            className="btn btn-quiet rapot-btn-sm"
                            onClick={() => startEditSubject(subject)}
                          >
                            Ubah
                          </button>
                          <button
                            type="button"
                            className="btn rapot-btn-danger rapot-btn-sm"
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Hapus muatan pelajaran "${subject.name}"? Mapel yang sudah dipakai di rapot tidak dapat dihapus.`,
                                )
                              ) {
                                void onDeleteSubject(subject.id);
                              }
                            }}
                          >
                            Hapus
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
      )}

      {/* Modal Tambah Muatan Pelajaran */}
      {addSubjectOpen && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAddSubjectOpen(false);
          }}
        >
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-add-subject-title"
          >
            <div className="modal-head">
              <h2 id="modal-add-subject-title">Tambah muatan pelajaran baru</h2>
              <button
                type="button"
                className="wb-inline-btn"
                onClick={() => setAddSubjectOpen(false)}
              >
                Tutup
              </button>
            </div>

            <form className="login-form" onSubmit={handleAddSubject}>
              <p className="field-hint">
                Mapel baru otomatis tampil di formulir penilaian dan menu Template deskripsi.
              </p>

              <div className="field-row">
                <div className="field">
                  <label htmlFor="new-sub-name">Nama muatan pelajaran</label>
                  <input
                    id="new-sub-name"
                    type="text"
                    className="input"
                    placeholder="Contoh: Bahasa Arab Dasar"
                    value={newSubName}
                    onChange={(e) => setNewSubName(e.target.value)}
                    disabled={addingSubject}
                  />
                </div>

                <div className="field">
                  <label htmlFor="new-sub-kkm">KKM bawaan</label>
                  <input
                    id="new-sub-kkm"
                    type="number"
                    min={1}
                    max={100}
                    className="input num"
                    value={newSubKkm}
                    onChange={(e) => setNewSubKkm(Number(e.target.value))}
                    disabled={addingSubject}
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="new-sub-tpl">
                  Template deskripsi (gunakan {'{nama}'} dan {'{predikat}'})
                </label>
                <textarea
                  id="new-sub-tpl"
                  className="input"
                  rows={3}
                  value={newSubTemplate}
                  onChange={(e) => setNewSubTemplate(e.target.value)}
                  disabled={addingSubject}
                />
              </div>

              {newSubError && (
                <div className="form-status" data-tone="error" role="alert">
                  {newSubError}
                </div>
              )}

              <div className="form-actions form-actions-end">
                <button
                  type="button"
                  className="btn btn-quiet rapot-btn-sm"
                  onClick={() => setAddSubjectOpen(false)}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="btn btn-solid rapot-btn-sm"
                  disabled={addingSubject}
                  aria-busy={addingSubject}
                >
                  {addingSubject ? 'Menambahkan...' : 'Simpan mapel'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Tambah Akun */}
      {addUserOpen && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAddUserOpen(false);
          }}
        >
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-add-user-title"
          >
            <div className="modal-head">
              <h2 id="modal-add-user-title">Tambah akun guru atau admin</h2>
              <button
                type="button"
                className="wb-inline-btn"
                onClick={() => setAddUserOpen(false)}
              >
                Tutup
              </button>
            </div>

            <form className="login-form" onSubmit={handleAddUser}>
              <div className="field-row">
                <div className="field">
                  <label htmlFor="u-name">Username</label>
                  <input
                    id="u-name"
                    type="text"
                    className="input"
                    placeholder="Contoh: ustadzah_siti"
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    disabled={addingUser}
                  />
                </div>
                <div className="field">
                  <label htmlFor="u-role">Peran</label>
                  <select
                    id="u-role"
                    className="input"
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as UserRole)}
                    disabled={addingUser}
                  >
                    <option value="guru">Guru kelas</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
              </div>

              <div className="field">
                <label htmlFor="u-full">Nama lengkap dan gelar</label>
                <input
                  id="u-full"
                  type="text"
                  className="input"
                  placeholder="Nama guru untuk tanda tangan rapot"
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                  disabled={addingUser}
                />
              </div>

              <div className="field">
                <label htmlFor="u-pass">Kata sandi awal (minimal 6 karakter)</label>
                <input
                  id="u-pass"
                  type="password"
                  className="input"
                  placeholder="Minimal 6 karakter"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  disabled={addingUser}
                />
              </div>

              {userError && (
                <div className="form-status" data-tone="error" role="alert">
                  {userError}
                </div>
              )}

              <div className="form-actions form-actions-end">
                <button
                  type="button"
                  className="btn btn-quiet rapot-btn-sm"
                  onClick={() => setAddUserOpen(false)}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="btn btn-solid rapot-btn-sm"
                  disabled={addingUser}
                  aria-busy={addingUser}
                >
                  {addingUser ? 'Menyimpan...' : 'Simpan akun'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Edit Akun Guru / Admin */}
      {editUser && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditUser(null);
          }}
        >
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-edit-user-title"
          >
            <div className="modal-head">
              <h2 id="modal-edit-user-title">Edit akun guru / admin</h2>
              <button
                type="button"
                className="wb-inline-btn"
                onClick={() => setEditUser(null)}
              >
                Tutup
              </button>
            </div>

            <form className="login-form" onSubmit={handleEditUserSubmit}>
              <div className="field">
                <label htmlFor="edit-user-fullname">Nama lengkap dan gelar</label>
                <input
                  id="edit-user-fullname"
                  type="text"
                  className="input"
                  required
                  minLength={2}
                  placeholder="Nama guru untuk tanda tangan rapot"
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  disabled={savingEditUser}
                />
              </div>

              <div className="field-row">
                <div className="field">
                  <label htmlFor="edit-user-username">Username login</label>
                  <input
                    id="edit-user-username"
                    type="text"
                    className="input"
                    required
                    minLength={3}
                    value={editUsername}
                    onChange={(e) => setEditUsername(e.target.value)}
                    disabled={savingEditUser}
                  />
                </div>

                <div className="field">
                  <label htmlFor="edit-user-role">Peran akses</label>
                  <select
                    id="edit-user-role"
                    className="input"
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value as UserRole)}
                    disabled={savingEditUser || editUser.id === currentUserId}
                  >
                    <option value="guru">Guru kelas</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label htmlFor="edit-user-status">Status akun</label>
                  <select
                    id="edit-user-status"
                    className="input"
                    value={editIsActive ? 'active' : 'inactive'}
                    onChange={(e) => setEditIsActive(e.target.value === 'active')}
                    disabled={savingEditUser || editUser.id === currentUserId}
                  >
                    <option value="active">Aktif (bisa masuk)</option>
                    <option value="inactive">Nonaktif (akses ditutup)</option>
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="edit-user-password">Kata sandi baru (opsional)</label>
                  <input
                    id="edit-user-password"
                    type="password"
                    className="input"
                    autoComplete="new-password"
                    placeholder="Kosongkan jika tetap"
                    value={editPassword}
                    onChange={(e) => setEditPassword(e.target.value)}
                    disabled={savingEditUser}
                  />
                </div>
              </div>

              {editUser.id === currentUserId && (
                <p className="field-hint">
                  Peran dan status akun Anda sendiri dikunci agar tidak terkunci keluar.
                </p>
              )}

              {editUserError && (
                <div className="form-status" data-tone="error" role="alert">
                  {editUserError}
                </div>
              )}

              <div className="form-actions form-actions-end">
                <button
                  type="button"
                  className="btn btn-quiet rapot-btn-sm"
                  onClick={() => setEditUser(null)}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="btn btn-solid rapot-btn-sm"
                  disabled={savingEditUser}
                  aria-busy={savingEditUser}
                >
                  {savingEditUser ? 'Menyimpan...' : 'Simpan perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Reset Sandi */}
      {resetUser && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setResetUser(null);
          }}
        >
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-reset-pwd-title"
          >
            <div className="modal-head">
              <h2 id="modal-reset-pwd-title">Reset kata sandi akun</h2>
              <button
                type="button"
                className="wb-inline-btn"
                onClick={() => setResetUser(null)}
              >
                Tutup
              </button>
            </div>

            <form className="login-form" onSubmit={handleResetPasswordSubmit}>
              <p className="field-hint">
                Menyetel ulang kata sandi untuk <strong>{resetUser.fullName}</strong> (
                {resetUser.username}). Semua sesi aktif akun tersebut akan keluar otomatis.
              </p>

              <div className="field">
                <label htmlFor="reset-pwd-input">Kata sandi baru (minimal 6 karakter)</label>
                <input
                  id="reset-pwd-input"
                  type="password"
                  className="input"
                  autoComplete="new-password"
                  placeholder="Masukkan kata sandi baru"
                  value={resetPassword}
                  onChange={(e) => setResetPassword(e.target.value)}
                  disabled={resetSaving}
                />
              </div>

              {resetError && (
                <div className="form-status" data-tone="error" role="alert">
                  {resetError}
                </div>
              )}

              <div className="form-actions form-actions-end">
                <button
                  type="button"
                  className="btn btn-quiet rapot-btn-sm"
                  onClick={() => setResetUser(null)}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="btn btn-solid rapot-btn-sm"
                  disabled={resetSaving}
                  aria-busy={resetSaving}
                >
                  {resetSaving ? 'Menyimpan...' : 'Simpan sandi baru'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
