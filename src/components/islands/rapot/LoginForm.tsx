import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { BookOpen, CalendarDays, ChevronRight, LogOut } from 'lucide-react';
import { getCurrentUser, loginRapot, logoutRapot } from '../../../services/rapotApi';
import type { RapotUser } from '../../../types/rapot';

export function LoginForm() {
  const [account, setAccount] = useState<RapotUser | null>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ username?: string; password?: string }>({});

  useEffect(() => {
    let active = true;
    getCurrentUser()
      .then((user) => {
        if (!active) return;
        setAccount(user);
        setCheckingSession(false);
      })
      .catch(() => {
        if (active) setCheckingSession(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const nextErrors: { username?: string; password?: string } = {};
    if (!username.trim()) {
      nextErrors.username = 'Masukkan username akun guru atau admin.';
    }
    if (!password) {
      nextErrors.password = 'Masukkan kata sandi akun.';
    }
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      setAccount(await loginRapot(username.trim(), password));
      setPassword('');
      setShowPassword(false);
      setSubmitting(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk. Coba ulangi beberapa saat lagi.');
      setSubmitting(false);
    }
  }

  async function signOut() {
    setSubmitting(true);
    setError('');
    try {
      await logoutRapot();
      setAccount(null);
      setUsername('');
    } catch {
      setError('Gagal keluar. Periksa koneksi dan coba lagi.');
    } finally {
      setSubmitting(false);
    }
  }

  if (account) return (
    <section className="login-card" aria-labelledby="portal-heading">
      <div className="login-card-head">
        <h2 id="portal-heading" tabIndex={-1} autoFocus>Pilih portal</h2>
        <p>{account.fullName} · {account.role === 'admin' ? 'Kepala sekolah' : 'Guru'}</p>
      </div>
      <nav aria-label="Pilihan portal" className="portal-choices">
        <a href="/rapot"><BookOpen aria-hidden />Portal Rapot Santri<ChevronRight aria-hidden /></a>
        <a href="/daily-plan"><CalendarDays aria-hidden />Daily Plan<ChevronRight aria-hidden /></a>
      </nav>
      {error && <p role="alert" className="field-error">{error}</p>}
      <button className="btn btn-quiet" onClick={signOut} disabled={submitting}>
        <LogOut size={18} aria-hidden />{submitting ? 'Keluar...' : 'Keluar'}
      </button>
    </section>
  );

  return (
    <section className="login-card" aria-labelledby="login-form-heading">
      <div className="login-card-head">
        <h2 id="login-form-heading">Masuk ke portal</h2>
        <p>Gunakan akun guru atau kepala sekolah yang sudah terdaftar.</p>
      </div>

      {checkingSession ? (
        <div className="form-status" data-tone="note" role="status" aria-live="polite">
          Memeriksa sesi masuk...
        </div>
      ) : (
        <form className="login-form" onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label htmlFor="login-username">Username</label>
            <input
              id="login-username"
              name="username"
              type="text"
              className="input"
              autoComplete="username"
              placeholder="Masukkan username"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                if (fieldErrors.username) setFieldErrors((prev) => ({ ...prev, username: undefined }));
              }}
              aria-invalid={Boolean(fieldErrors.username)}
              aria-describedby={fieldErrors.username ? 'login-username-err' : undefined}
              disabled={submitting}
            />
            {fieldErrors.username && (
              <span id="login-username-err" className="field-error" role="alert">
                {fieldErrors.username}
              </span>
            )}
          </div>

          <div className="field">
            <label htmlFor="login-password">Kata sandi</label>
            <div className="password-wrap">
              <input
                id="login-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                className="input"
                autoComplete="current-password"
                placeholder="Masukkan kata sandi"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }}
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby={fieldErrors.password ? 'login-password-err' : undefined}
                disabled={submitting}
              />
              <button
                type="button"
                className="password-toggle"
                aria-pressed={showPassword}
                onClick={() => setShowPassword((prev) => !prev)}
                disabled={submitting}
              >
                {showPassword ? 'Sembunyikan' : 'Tampilkan'}
              </button>
            </div>
            {fieldErrors.password && (
              <span id="login-password-err" className="field-error" role="alert">
                {fieldErrors.password}
              </span>
            )}
          </div>

          {error && (
            <div className="form-status" data-tone="error" role="alert">
              Gagal masuk: {error}
            </div>
          )}

          <button
            type="submit"
            className="btn btn-solid login-submit"
            disabled={submitting}
            aria-busy={submitting}
          >
            {submitting ? 'Memeriksa akun...' : 'Masuk'}
          </button>
        </form>
      )}
    </section>
  );
}
