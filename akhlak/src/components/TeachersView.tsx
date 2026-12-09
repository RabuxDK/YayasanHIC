import { useState, type FormEvent } from 'react';
import { Edit3, Save, UserPlus } from 'lucide-react';
import { akhlakApi } from '../services/akhlakApi';
import type { AkhlakUser, UserRole } from '../types/akhlak';
import { AkhlakModal } from './AkhlakModal';

interface TeachersViewProps {
  currentUser: AkhlakUser;
  users: AkhlakUser[];
  onRefresh: () => Promise<void>;
}

export function TeachersView({ currentUser, users, onRefresh }: TeachersViewProps) {
  // Modal Tambah Guru
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('guru');
  const [creating, setCreating] = useState(false);
  const [addError, setAddError] = useState('');

  // Modal Edit Guru
  const [editingUser, setEditingUser] = useState<AkhlakUser | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('guru');
  const [editActive, setEditActive] = useState(true);
  const [editPassword, setEditPassword] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState('');

  const [message, setMessage] = useState('');

  function openAddModal() {
    setNewUsername('');
    setNewFullName('');
    setNewPassword('');
    setNewRole('guru');
    setAddError('');
    setAddModalOpen(true);
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setAddError('');
    setMessage('');
    setCreating(true);
    try {
      await akhlakApi.createUser({
        username: newUsername,
        fullName: newFullName,
        password: newPassword,
        role: newRole,
      });
      setAddModalOpen(false);
      await onRefresh();
      setMessage('Akun guru atau fasilitator baru berhasil dibuat.');
    } catch (err) {
      setAddError(err instanceof Error ? err.message : 'Gagal membuat akun baru.');
    } finally {
      setCreating(false);
    }
  }

  function openEditModal(target: AkhlakUser) {
    setEditingUser(target);
    setEditFullName(target.fullName);
    setEditRole(target.role);
    setEditActive(target.isActive);
    setEditPassword('');
    setEditError('');
  }

  async function handleSaveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editingUser) return;
    setEditError('');
    setMessage('');
    setSavingEdit(true);
    try {
      await akhlakApi.updateUser(editingUser.id, {
        fullName: editFullName,
        role: editRole,
        isActive: editActive,
        password: editPassword.trim() ? editPassword : undefined,
      });
      setEditingUser(null);
      await onRefresh();
      setMessage('Perubahan data guru berhasil disimpan.');
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Gagal memperbarui akun.');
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

      <section className="ak-surface ak-stack">
        <div className="ak-row-between">
          <div>
            <h2>Daftar Guru & Fasilitator ({users.length})</h2>
            <p className="ak-muted">
              Akun di portal Rapor Akhlak terpisah dari portal rapot lainnya. Kelola akun pengampu kelas di sini.
            </p>
          </div>
          <button type="button" className="ak-btn ak-btn-primary" onClick={openAddModal}>
            <UserPlus size={16} />
            Tambah guru
          </button>
        </div>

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
                      onClick={() => openEditModal(u)}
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

      {/* Modal Tambah Guru */}
      <AkhlakModal
        open={addModalOpen}
        title="Tambah Guru & Fasilitator"
        subtitle="Nama lengkap akan tampil di kolom tanda tangan Fasilitator pada lembar Grafik Pencapaian."
        onClose={() => setAddModalOpen(false)}
      >
        <form className="ak-stack-sm" onSubmit={handleCreate}>
          {addError && (
            <div className="ak-alert ak-alert-error" role="alert">
              {addError}
            </div>
          )}
          <label className="ak-label">
            Nama lengkap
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
          <div className="ak-row" style={{ justifyContent: 'flex-end', marginTop: '8px' }}>
            <button
              type="button"
              className="ak-btn"
              onClick={() => setAddModalOpen(false)}
              disabled={creating}
            >
              Batal
            </button>
            <button type="submit" className="ak-btn ak-btn-primary" disabled={creating}>
              <UserPlus size={16} />
              {creating ? 'Menambahkan...' : 'Tambah akun guru'}
            </button>
          </div>
        </form>
      </AkhlakModal>

      {/* Modal Edit Guru */}
      <AkhlakModal
        open={Boolean(editingUser)}
        title="Edit Akun Guru & Reset Kata Sandi"
        subtitle={editingUser ? `Username: ${editingUser.username}` : undefined}
        onClose={() => setEditingUser(null)}
      >
        <form className="ak-stack-sm" onSubmit={handleSaveEdit}>
          {editError && (
            <div className="ak-alert ak-alert-error" role="alert">
              {editError}
            </div>
          )}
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
              disabled={editingUser?.id === currentUser.id}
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
          <label className="ak-check-label">
            <input
              type="checkbox"
              checked={editActive}
              disabled={editingUser?.id === currentUser.id}
              onChange={(e) => setEditActive(e.target.checked)}
            />
            Akun aktif (dapat masuk)
          </label>
          <div className="ak-row" style={{ justifyContent: 'flex-end', marginTop: '8px' }}>
            <button
              type="button"
              className="ak-btn"
              onClick={() => setEditingUser(null)}
              disabled={savingEdit}
            >
              Batal
            </button>
            <button type="submit" className="ak-btn ak-btn-primary" disabled={savingEdit}>
              <Save size={16} />
              {savingEdit ? 'Menyimpan...' : 'Simpan perubahan'}
            </button>
          </div>
        </form>
      </AkhlakModal>
    </div>
  );
}
