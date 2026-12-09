import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, LogIn } from 'lucide-react';
import { akhlakApi } from '../services/akhlakApi';
import type { AkhlakUser } from '../types/akhlak';

interface LoginViewProps {
  onSuccess: (user: AkhlakUser) => void;
}

export function LoginView({ onSuccess }: LoginViewProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const { user } = await akhlakApi.login(username, password);
      onSuccess(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk ke portal.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="ak-login-page">
      <div className="ak-login-grid">
        <section className="ak-login-brand">
          <div>
            <div className="ak-login-logo">
              <img src="/images/logo-hic-320.png" alt="Logo Yayasan HIC" />
              <div>
                <strong>Yayasan Hidayatul Ilmi Cendekia</strong>
                <div className="ak-user-chip">Subdomain Rapor Akhlak</div>
              </div>
            </div>
            <h1>Portal Rapor Akhlak</h1>
            <p>
              Sistem penilaian karakter bulanan untuk 13 Nilai Mulia, terpisah khusus untuk
              fasilitator dan kepala sekolah dalam memantau perkembangan akhlak siswa.
            </p>
          </div>

          <ul className="ak-login-points">
            <li>
              <strong>13 Nilai Mulia & Aspek per Jenjang</strong>
              Pemetaan indikator untuk jenjang Kelas 1-2, Kelas 3-4, dan Kelas 5-6 secara rapi.
            </li>
            <li>
              <strong>Penilaian Bulanan Skala 1 sampai 3</strong>
              Input cepat per siswa untuk 12 bulan atau input massal sekelas dalam satu tabel.
            </li>
            <li>
              <strong>Cetak A4 Rapor Akhlak & Grafik 13 Batang</strong>
              Lembar dot-plot bulanan dan grafik persentase 0 sampai 100% siap cetak PDF.
            </li>
          </ul>
        </section>

        <section className="ak-surface ak-login-card">
          <div className="ak-stack-sm">
            <h2>Masuk ke Portal</h2>
            <p className="ak-muted">
              Gunakan username dan kata sandi akun Kepala Sekolah atau Fasilitator yang terdaftar.
            </p>
          </div>

          {error && (
            <div className="ak-alert ak-alert-error" role="alert">
              {error}
            </div>
          )}

          <form className="ak-stack" onSubmit={handleSubmit}>
            <label className="ak-label">
              Username
              <input
                className="ak-input"
                type="text"
                autoComplete="username"
                placeholder="Contoh: kepala atau nurhidayah"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </label>

            <label className="ak-label">
              Kata sandi
              <div className="ak-row">
                <input
                  className="ak-input"
                  style={{ flex: 1 }}
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Masukkan kata sandi"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="ak-btn"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>

            <button
              type="submit"
              className="ak-btn ak-btn-primary"
              disabled={submitting}
            >
              <LogIn size={18} />
              {submitting ? 'Memeriksa akun...' : 'Masuk ke Rapor Akhlak'}
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}
