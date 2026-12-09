import { useState, type FormEvent } from 'react';
import { KeyRound, Save } from 'lucide-react';
import { akhlakApi } from '../services/akhlakApi';
import type { AkhlakUser } from '../types/akhlak';

interface ProfileViewProps {
  user: AkhlakUser;
  onRefresh: () => Promise<void>;
}

export function ProfileView({ user, onRefresh }: ProfileViewProps) {
  const [fullName, setFullName] = useState(user.fullName);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPass, setSavingPass] = useState(false);

  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    setError('');
    setMessage('');
    setSavingProfile(true);
    try {
      await akhlakApi.updateProfile(fullName);
      await onRefresh();
      setMessage('Nama profil Anda berhasil diperbarui.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui profil.');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    setError('');
    setMessage('');
    if (newPassword !== confirmPassword) {
      setError('Konfirmasi kata sandi baru tidak cocok.');
      return;
    }
    setSavingPass(true);
    try {
      await akhlakApi.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setMessage('Kata sandi berhasil diperbarui.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah kata sandi.');
    } finally {
      setSavingPass(false);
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

      <div className="ak-grid-2">
        <section className="ak-surface ak-stack-sm">
          <div>
            <h2>Profil Akun Saya</h2>
            <p className="ak-muted">
              Username: <strong>{user.username}</strong> ({user.role === 'admin' ? 'Kepala / Admin' : 'Guru / Fasilitator'})
            </p>
          </div>

          <form className="ak-stack-sm" onSubmit={handleSaveProfile}>
            <label className="ak-label">
              Nama lengkap (muncul di kolom tanda tangan rapor)
              <input
                className="ak-input"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                minLength={2}
              />
            </label>
            <div className="ak-row">
              <button type="submit" className="ak-btn ak-btn-primary" disabled={savingProfile}>
                <Save size={16} />
                {savingProfile ? 'Menyimpan...' : 'Simpan nama profil'}
              </button>
            </div>
          </form>
        </section>

        <section className="ak-surface ak-stack-sm">
          <div>
            <h2>Ubah Kata Sandi</h2>
            <p className="ak-muted">Gunakan minimal 6 karakter yang mudah diingat namun aman.</p>
          </div>

          <form className="ak-stack-sm" onSubmit={handleChangePassword}>
            <label className="ak-label">
              Kata sandi saat ini
              <input
                className="ak-input"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            </label>
            <label className="ak-label">
              Kata sandi baru
              <input
                className="ak-input"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={6}
              />
            </label>
            <label className="ak-label">
              Ulangi kata sandi baru
              <input
                className="ak-input"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                minLength={6}
              />
            </label>
            <div className="ak-row">
              <button type="submit" className="ak-btn ak-btn-primary" disabled={savingPass}>
                <KeyRound size={16} />
                {savingPass ? 'Memperbarui...' : 'Simpan kata sandi'}
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
