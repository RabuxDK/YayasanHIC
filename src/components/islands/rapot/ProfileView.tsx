import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Eye, EyeOff, KeyRound, Save, UserCircle2 } from 'lucide-react';
import type {
  AcademicTerm,
  ClassRoom,
  RapotUser,
  StudentRecord,
} from '../../../types/rapot';

interface Props {
  user: RapotUser;
  terms: AcademicTerm[];
  classes: ClassRoom[];
  students: StudentRecord[];
  onUpdateProfile: (fullName: string) => Promise<void>;
  onChangePassword: (currentPassword: string, newPassword: string) => Promise<void>;
}

export function ProfileView({
  user,
  terms,
  classes,
  students,
  onUpdateProfile,
  onChangePassword,
}: Props) {
  const [fullName, setFullName] = useState(user.fullName);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileSuccess, setProfileSuccess] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [savingPw, setSavingPw] = useState(false);
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState('');

  useEffect(() => {
    setFullName(user.fullName);
    setProfileError('');
  }, [user.fullName]);

  const termMap = useMemo(() => new Map(terms.map((t) => [t.id, t])), [terms]);

  const assignedClasses = useMemo(() => {
    const owned =
      user.role === 'admin' ? classes : classes.filter((c) => c.teacherId === user.id);
    return owned.map((cls) => {
      const term = termMap.get(cls.termId);
      const activeCount = students.filter(
        (s) => s.status === 'active' && s.classId === cls.id,
      ).length;
      return {
        ...cls,
        termLabel: term ? `Semester ${term.semester} (${term.academicYear})` : '-',
        activeCount,
      };
    });
  }, [classes, students, termMap, user.id, user.role]);

  async function handleSaveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileError('');
    setProfileSuccess('');
    const clean = fullName.trim();
    if (clean.length < 2) {
      setProfileError('Nama lengkap minimal 2 karakter.');
      return;
    }
    if (clean === user.fullName.trim()) {
      setProfileSuccess('Tidak ada perubahan pada nama profil.');
      return;
    }

    setSavingProfile(true);
    try {
      await onUpdateProfile(clean);
      setProfileSuccess('Nama profil berhasil diperbarui.');
    } catch (err) {
      setProfileError(
        err instanceof Error ? err.message : 'Gagal memperbarui nama profil.',
      );
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSavePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPwError('');
    setPwSuccess('');

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPwError('Isi kata sandi saat ini, kata sandi baru, dan konfirmasi kata sandi.');
      return;
    }
    if (newPassword.length < 6) {
      setPwError('Kata sandi baru minimal 6 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('Konfirmasi kata sandi baru tidak cocok.');
      return;
    }
    if (newPassword === currentPassword) {
      setPwError('Kata sandi baru tidak boleh sama dengan kata sandi saat ini.');
      return;
    }

    setSavingPw(true);
    try {
      await onChangePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwSuccess('Kata sandi berhasil diperbarui. Sesi pada perangkat lain telah keluar otomatis.');
    } catch (err) {
      setPwError(err instanceof Error ? err.message : 'Gagal mengubah kata sandi.');
    } finally {
      setSavingPw(false);
    }
  }

  return (
    <div className="er-stack rapot-no-print">
      <div className="er-page-head">
        <div className="wb-heading">
          <h1 className="er-title-with-icon">
            <UserCircle2 size={24} aria-hidden="true" />
            <span>Profil akun &amp; kata sandi</span>
          </h1>
          <p>
            Kelola informasi profil yang tampil pada tanda tangan rapot dan perbarui kata sandi
            akun Anda.
          </p>
        </div>
      </div>

      <div className="settings-split">
        {/* Panel Kiri: Informasi Profil */}
        <form className="wb-panel" onSubmit={handleSaveProfile}>
          <div className="wb-section-head">
            <div>
              <h2>Informasi akun</h2>
              <p>Nama lengkap dan gelar dicetak otomatis sebagai nama guru pada halaman 2 rapot.</p>
            </div>
            <span className="status-tag" data-status={user.isActive ? 'final' : 'ungraded'}>
              {user.isActive ? 'Aktif' : 'Nonaktif'}
            </span>
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor="profile-username">Username login</label>
              <input
                id="profile-username"
                type="text"
                className="input"
                value={user.username}
                readOnly
                disabled
              />
            </div>

            <div className="field">
              <label htmlFor="profile-role">Peran akses</label>
              <input
                id="profile-role"
                type="text"
                className="input"
                value={user.role === 'admin' ? 'Admin / Kepala lembaga' : 'Guru kelas'}
                readOnly
                disabled
              />
            </div>
          </div>

          <p className="field-hint">
            Username dan peran dikelola oleh Kepala Lembaga di menu Data lembaga.
          </p>

          <div className="field">
            <label htmlFor="profile-fullname">Nama lengkap dan gelar</label>
            <input
              id="profile-fullname"
              type="text"
              className="input"
              required
              minLength={2}
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                setProfileError('');
                setProfileSuccess('');
              }}
            />
          </div>

          {profileError && (
            <div className="form-status" data-tone="error" role="alert">
              {profileError}
            </div>
          )}
          {profileSuccess && (
            <div className="form-status" data-tone="ok" role="status">
              {profileSuccess}
            </div>
          )}

          <div className="form-actions form-actions-end">
            <button
              type="submit"
              className="btn rapot-btn-primary rapot-btn-sm"
              disabled={savingProfile}
              aria-busy={savingProfile}
            >
              <Save size={16} aria-hidden="true" />
              <span>{savingProfile ? 'Menyimpan...' : 'Simpan profil'}</span>
            </button>
          </div>
        </form>

        {/* Panel Kanan: Edit Kata Sandi */}
        <form className="wb-panel" onSubmit={handleSavePassword}>
          <div className="wb-section-head">
            <div>
              <h2>Ubah kata sandi</h2>
              <p>Gunakan minimal 6 karakter yang mudah Anda ingat dan tidak dibagikan.</p>
            </div>
          </div>

          <div className="field">
            <label htmlFor="profile-cur-pw">Kata sandi saat ini</label>
            <div className="password-wrap">
              <input
                id="profile-cur-pw"
                type={showCurrent ? 'text' : 'password'}
                className="input"
                autoComplete="current-password"
                required
                value={currentPassword}
                onChange={(e) => {
                  setCurrentPassword(e.target.value);
                  setPwError('');
                  setPwSuccess('');
                }}
              />
              <button
                type="button"
                className="password-toggle"
                aria-label={showCurrent ? 'Sembunyikan kata sandi saat ini' : 'Tampilkan kata sandi saat ini'}
                aria-pressed={showCurrent}
                onClick={() => setShowCurrent((prev) => !prev)}
              >
                {showCurrent ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
              </button>
            </div>
          </div>

          <div className="field">
            <label htmlFor="profile-new-pw">Kata sandi baru</label>
            <div className="password-wrap">
              <input
                id="profile-new-pw"
                type={showNew ? 'text' : 'password'}
                className="input"
                autoComplete="new-password"
                required
                minLength={6}
                placeholder="Minimal 6 karakter"
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  setPwError('');
                  setPwSuccess('');
                }}
              />
              <button
                type="button"
                className="password-toggle"
                aria-label={showNew ? 'Sembunyikan kata sandi baru' : 'Tampilkan kata sandi baru'}
                aria-pressed={showNew}
                onClick={() => setShowNew((prev) => !prev)}
              >
                {showNew ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
              </button>
            </div>
          </div>

          <div className="field">
            <label htmlFor="profile-confirm-pw">Ulangi kata sandi baru</label>
            <div className="password-wrap">
              <input
                id="profile-confirm-pw"
                type={showConfirm ? 'text' : 'password'}
                className="input"
                autoComplete="new-password"
                required
                minLength={6}
                placeholder="Ketik ulang kata sandi baru"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  setPwError('');
                  setPwSuccess('');
                }}
              />
              <button
                type="button"
                className="password-toggle"
                aria-label={
                  showConfirm
                    ? 'Sembunyikan konfirmasi kata sandi baru'
                    : 'Tampilkan konfirmasi kata sandi baru'
                }
                aria-pressed={showConfirm}
                onClick={() => setShowConfirm((prev) => !prev)}
              >
                {showConfirm ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
              </button>
            </div>
          </div>

          {pwError && (
            <div className="form-status" data-tone="error" role="alert">
              {pwError}
            </div>
          )}
          {pwSuccess && (
            <div className="form-status" data-tone="ok" role="status">
              {pwSuccess}
            </div>
          )}

          <div className="form-actions form-actions-end">
            <button
              type="submit"
              className="btn btn-solid rapot-btn-sm"
              disabled={savingPw}
              aria-busy={savingPw}
            >
              <KeyRound size={16} aria-hidden="true" />
              <span>{savingPw ? 'Menyimpan...' : 'Simpan kata sandi baru'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Panel Bawah: Daftar Kelas Binaan */}
      <section className="wb-panel" aria-labelledby="profile-classes-heading">
        <div className="wb-section-head">
          <div>
            <h2 id="profile-classes-heading">
              {user.role === 'admin' ? 'Daftar seluruh kelas aktif' : 'Kelas binaan Anda'} (
              {assignedClasses.length})
            </h2>
            <p>
              {user.role === 'admin'
                ? 'Akun Kepala / Admin memiliki akses penuh pada seluruh kelas dan pengaturan lembaga.'
                : 'Anda dapat mengisi nilai, sikap, catatan, dan mencetak rapot santri pada kelas berikut.'}
            </p>
          </div>
        </div>

        {assignedClasses.length === 0 ? (
          <div className="state-box">
            <h3>Belum ada kelas binaan ditugaskan</h3>
            <p>Hubungi Kepala Lembaga untuk menugaskan kelas binaan pada akun Anda.</p>
          </div>
        ) : (
          <div className="mgr-table-wrap">
            <table className="mgr-table mgr-table--compact">
              <thead>
                <tr>
                  <th style={{ width: '52px' }}>No</th>
                  <th>Nama kelas</th>
                  <th>Semester &amp; T.A</th>
                  <th style={{ width: '140px' }}>Santri aktif</th>
                </tr>
              </thead>
              <tbody>
                {assignedClasses.map((cls, idx) => (
                  <tr key={cls.id}>
                    <td className="num">{idx + 1}</td>
                    <td>
                      <strong>Kelas {cls.name}</strong>
                    </td>
                    <td>{cls.termLabel}</td>
                    <td className="num">{cls.activeCount} santri</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
