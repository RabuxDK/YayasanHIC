import { useState, type FormEvent } from 'react';
import { Edit3, Save, UserPlus, X } from 'lucide-react';
import { akhlakApi } from '../services/akhlakApi';
import type { AkhlakUser, UserRole } from '../types/akhlak';

interface TeachersViewProps {
  currentUser: AkhlakUser;
  users: AkhlakUser[];
  onRefresh: () => Promise<void>;
}

export function TeachersView({ currentUser, users, onRefresh }: TeachersViewProps) {
  const [newUsername, setNewUsername] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('guru');
  const [creating, setCreating] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('guru');
  const [editActive, setEditActive] = useState(true);
  const [editPassword, setEditPassword] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError('');
    setMessage('');
    setCreating(true);
    try {
      await akhlakApi.createUser({
        username: newUsername,
        fullName: newFullName,
        password: newPassword,
        role: newRole,
      });
      setNewUsername('');
      setNewFullName('');
      setNewPassword('');
      setNewRole('guru');
      await onRefresh();
      setMessage('Akun guru atau fasilitator baru berhasil dibuat.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat akun baru.');
    } finally {
      setCreating(false);
    }
  }

  function startEdit(target: AkhlakUser) {
    setEditingId(target.id);
    setEditFullName(target.fullName);
    setEditRole(target.role);
    setEditActive(target.isActive);
    setEditPassword('');
    setError('');
    setMessage('');
  }

  async function handleSaveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editingId) return;
    setError('');
    setMessage('');
    setSavingEdit(true);
    try {
      await akhlakApi.updateUser(editingId, {
        fullName: editFullName,
        role: editRole,
        isActive: editActive,
        password: editPassword.trim() ? editPassword : undefined,
      });
      setEditingId(null);
      setEditPassword('');
      await onRefresh();
      setMessage('Perubahan data guru berhasil disimpan.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui akun.');
    } finally {
      setSavingEdit(false);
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

      <section className="ak-surface ak-stack-sm">
        <div>
          <h2>Tambah Guru & Fasilitator</h2>
          <p className="ak-muted">
            Akun di portal Rapor Akhlak berdiri sendiri dan terpisah dari portal rapot lainnya.
          </p>
        </div>

        <form className="ak-grid-4" onSubmit={handleCreate}>
          <label className="ak-label">
            Nama lengkap (tampil di tanda tangan)
            <input
              className="ak-input"
              placeholder="Contoh: Adinda, S.Pd."
              value={newFullName}
              onChange={(e) => setNewFullName(e.target.value)}
              required
            />
          </label>
          <label className="ak-label">
            Username masuk
            <input
              className="ak-input"
              placeholder="Contoh: adinda"
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              required
            />
          </label>
          <label className="ak-label">
            Kata sandi awal
            <input
              className="ak-input"
              type="password"
              placeholder="Minimal 6 karakter"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              minLength={6}
            />
          </label>
          <label className="ak-label">
            Peran akses
            <select
              className="ak-select"
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as UserRole)}
            >
              <option value="guru">Guru / Fasilitator</option>
              <option value="admin">Kepala Sekolah / Admin</option>
            </select>
          </label>
          <div style={{ gridColumn: '1 / -1' }}>
            <button type="submit" className="ak-btn ak-btn-primary" disabled={creating}>
              <UserPlus size={16} />
              {creating ? 'Menambahkan...' : 'Tambah akun guru'}
            </button>
          </div>
        </form>
      </section>

      {editingId && (
        <section className="ak-surface ak-stack-sm">
          <div className="ak-row-between">
            <h3>Edit Akun Guru & Reset Kata Sandi</h3>
            <button type="button" className="ak-btn ak-btn-sm" onClick={() => setEditingId(null)}>
              <X size={15} />
              Tutup
            </button>
          </div>
          <form className="ak-grid-2" onSubmit={handleSaveEdit}>
            <label className="ak-label">
              Nama lengkap
              <input
                className="ak-input"
                value={editFullName}
                onChange={(e) => setEditFullName(e.target.value)}
                required
              />
            </label>
            <label className="ak-label">
              Peran
              <select
                className="ak-select"
                value={editRole}
                disabled={editingId === currentUser.id}
                onChange={(e) => setEditRole(e.target.value as UserRole)}
              >
                <option value="guru">Guru / Fasilitator</option>
                <option value="admin">Kepala Sekolah / Admin</option>
              </select>
            </label>
            <label className="ak-label">
              Reset kata sandi (kosongkan jika tidak diganti)
              <input
                className="ak-input"
                type="password"
                placeholder="Sandi baru minimal 6 karakter"
                value={editPassword}
                onChange={(e) => setEditPassword(e.target.value)}
              />
            </label>
            <div className="ak-row" style={{ alignSelf: 'end' }}>
              <label className="ak-check-label">
                <input
                  type="checkbox"
                  checked={editActive}
                  disabled={editingId === currentUser.id}
                  onChange={(e) => setEditActive(e.target.checked)}
                />
                Akun aktif (dapat masuk)
              </label>
            </div>
            <div className="ak-row" style={{ gridColumn: '1 / -1' }}>
              <button type="submit" className="ak-btn ak-btn-primary" disabled={savingEdit}>
                <Save size={16} />
                {savingEdit ? 'Menyimpan...' : 'Simpan perubahan'}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="ak-surface ak-stack-sm">
        <h2>Daftar Akun Terdaftar ({users.length})</h2>
        <div className="ak-table-wrap">
          <table className="ak-table">
            <thead>
              <tr>
                <th>Nama Lengkap</th>
                <th>Username</th>
                <th>Peran</th>
                <th>Status</th>
                <th>Tindakan</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>
                    <strong>{u.fullName}</strong>
                    {u.id === currentUser.id && (
                      <span className="ak-badge" style={{ marginLeft: '8px' }}>
                        Anda
                      </span>
                    )}
                  </td>
                  <td>{u.username}</td>
                  <td>{u.role === 'admin' ? 'Kepala / Admin' : 'Guru / Fasilitator'}</td>
                  <td>
                    {u.isActive ? (
                      <span className="ak-badge ak-badge-success">Aktif</span>
                    ) : (
                      <span className="ak-badge ak-badge-muted">Nonaktif</span>
                    )}
                  </td>
                  <td>
                    <button
                      type="button"
                      className="ak-btn ak-btn-sm"
                      onClick={() => startEdit(u)}
                    >
                      <Edit3 size={15} />
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
