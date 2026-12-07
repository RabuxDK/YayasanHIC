import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { KeyRound, PencilLine, UserCog, UserPlus } from 'lucide-react';
import type { ClassRoom, RapotUser, UserRole } from '../../../types/rapot';

interface Props {
  users: RapotUser[];
  classes: ClassRoom[];
  currentUserId: string;
  onSaveUser: (payload: {
    id?: string;
    username: string;
    fullName: string;
    role: UserRole;
    password?: string;
    isActive: boolean;
  }) => Promise<void>;
}

export function TeachersManager({
  users,
  classes,
  currentUserId,
  onSaveUser,
}: Props) {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  // Modal Tambah Guru / Akun
  const [addOpen, setAddOpen] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('guru');
  const [newPassword, setNewPassword] = useState('');
  const [addError, setAddError] = useState('');
  const [adding, setAdding] = useState(false);

  // Modal Edit Guru / Akun
  const [editUser, setEditUser] = useState<RapotUser | null>(null);
  const [editUsername, setEditUsername] = useState('');
  const [editFullName, setEditFullName] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('guru');
  const [editIsActive, setEditIsActive] = useState(true);
  const [editPassword, setEditPassword] = useState('');
  const [editError, setEditError] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Modal Reset Sandi Cepat
  const [resetUser, setResetUser] = useState<RapotUser | null>(null);
  const [resetPassword, setResetPassword] = useState('');
  const [resetError, setResetError] = useState('');
  const [savingReset, setSavingReset] = useState(false);

  useEffect(() => {
    if (!addOpen && !editUser && !resetUser) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      if (addOpen) setAddOpen(false);
      if (editUser) setEditUser(null);
      if (resetUser) setResetUser(null);
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [addOpen, editUser, resetUser]);

  const counts = useMemo(() => {
    let guruCount = 0;
    let adminCount = 0;
    let activeCount = 0;
    let inactiveCount = 0;
    for (const u of users) {
      if (u.role === 'admin') adminCount += 1;
      else guruCount += 1;
      if (u.isActive) activeCount += 1;
      else inactiveCount += 1;
    }
    return { guruCount, adminCount, activeCount, inactiveCount };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users
      .filter((u) => (roleFilter === 'all' ? true : u.role === roleFilter))
      .filter((u) => {
        if (statusFilter === 'all') return true;
        return statusFilter === 'active' ? u.isActive : !u.isActive;
      })
      .filter((u) => {
        if (!q) return true;
        return (
          u.fullName.toLowerCase().includes(q) || u.username.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.role !== b.role) return a.role === 'guru' ? -1 : 1;
        return a.fullName.localeCompare(b.fullName);
      });
  }, [roleFilter, search, statusFilter, users]);

  function openAddModal() {
    setNewUsername('');
    setNewFullName('');
    setNewRole('guru');
    setNewPassword('');
    setAddError('');
    setAddOpen(true);
  }

  function openEditModal(target: RapotUser) {
    setEditUser(target);
    setEditUsername(target.username);
    setEditFullName(target.fullName);
    setEditRole(target.role);
    setEditIsActive(target.isActive);
    setEditPassword('');
    setEditError('');
  }

  async function handleAddSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAddError('');
    const cleanUser = newUsername.trim().toLowerCase();
    const cleanName = newFullName.trim();
    if (cleanUser.length < 3) {
      setAddError('Username login minimal 3 karakter.');
      return;
    }
    if (cleanName.length < 2) {
      setAddError('Nama lengkap dan gelar minimal 2 karakter.');
      return;
    }
    if (newPassword.length < 6) {
      setAddError('Kata sandi awal minimal 6 karakter.');
      return;
    }

    setAdding(true);
    try {
      await onSaveUser({
        username: cleanUser,
        fullName: cleanName,
        role: newRole,
        password: newPassword,
        isActive: true,
      });
      setAddOpen(false);
      setNewUsername('');
      setNewFullName('');
      setNewPassword('');
    } catch (err) {
      setAddError(err instanceof Error ? err.message : 'Gagal menambah akun guru.');
    } finally {
      setAdding(false);
    }
  }

  async function handleEditSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editUser) return;
    setEditError('');

    const cleanUser = editUsername.trim().toLowerCase();
    const cleanName = editFullName.trim();
    if (cleanUser.length < 3) {
      setEditError('Username login minimal 3 karakter.');
      return;
    }
    if (cleanName.length < 2) {
      setEditError('Nama lengkap dan gelar minimal 2 karakter.');
      return;
    }
    if (editPassword.length > 0 && editPassword.length < 6) {
      setEditError('Jika ingin mengganti kata sandi, minimal 6 karakter.');
      return;
    }

    const isSelf = editUser.id === currentUserId;
    setSavingEdit(true);
    try {
      await onSaveUser({
        id: editUser.id,
        username: cleanUser,
        fullName: cleanName,
        role: isSelf ? editUser.role : editRole,
        isActive: isSelf ? true : editIsActive,
        ...(editPassword.length >= 6 ? { password: editPassword } : {}),
      });
      setEditUser(null);
      setEditPassword('');
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Gagal menyimpan perubahan akun.');
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleResetSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!resetUser) return;
    setResetError('');
    if (resetPassword.length < 6) {
      setResetError('Kata sandi baru minimal 6 karakter.');
      return;
    }

    setSavingReset(true);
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
      setSavingReset(false);
    }
  }

  return (
    <div className="er-stack rapot-no-print">
      <div className="er-page-head">
        <div className="wb-heading">
          <h1 className="er-title-with-icon">
            <UserCog size={24} aria-hidden="true" />
            <span>Data guru &amp; akun</span>
          </h1>
          <p>
            Tambah akun guru baru, ubah nama gelar dan username login, atur status akses, atau
            reset kata sandi guru kelas.
          </p>
        </div>

        <div className="wb-toolbar-actions">
          <button
            type="button"
            className="btn btn-solid rapot-btn-sm"
            onClick={openAddModal}
          >
            <UserPlus size={16} aria-hidden="true" />
            <span>Tambah guru</span>
          </button>
        </div>
      </div>

      <section className="wb-panel" aria-label="Tabel daftar akun guru dan admin">
        <div className="er-summary-strip" role="status">
          <span>
            Total akun: <strong className="num">{users.length}</strong>
          </span>
          <span>
            Guru kelas: <strong className="num">{counts.guruCount}</strong>
          </span>
          <span>
            Admin / Kepala: <strong className="num">{counts.adminCount}</strong>
          </span>
          <span>
            Aktif: <strong className="num">{counts.activeCount}</strong>
          </span>
          {counts.inactiveCount > 0 && (
            <span>
              Nonaktif: <strong className="num">{counts.inactiveCount}</strong>
            </span>
          )}
        </div>

        <div className="mgr-filter-row">
          <div className="field">
            <label htmlFor="guru-search">Cari nama guru atau username</label>
            <input
              id="guru-search"
              type="search"
              className="input"
              placeholder="Ketik nama lengkap atau username"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="guru-role-filter">Filter peran</label>
            <select
              id="guru-role-filter"
              className="input"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as 'all' | UserRole)}
            >
              <option value="all">Semua peran ({users.length})</option>
              <option value="guru">Guru kelas ({counts.guruCount})</option>
              <option value="admin">Admin / Kepala ({counts.adminCount})</option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="guru-status-filter">Filter status</label>
            <select
              id="guru-status-filter"
              className="input"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')
              }
            >
              <option value="all">Semua status</option>
              <option value="active">Aktif ({counts.activeCount})</option>
              <option value="inactive">Nonaktif ({counts.inactiveCount})</option>
            </select>
          </div>
        </div>

        {filteredUsers.length === 0 ? (
          <div className="state-box">
            <h3>Tidak ada akun guru yang cocok</h3>
            <p>Ubah kata kunci pencarian atau filter, atau tambahkan akun guru baru.</p>
            <button
              type="button"
              className="btn rapot-btn-primary rapot-btn-sm"
              onClick={openAddModal}
            >
              <UserPlus size={16} aria-hidden="true" />
              <span>Tambah guru</span>
            </button>
          </div>
        ) : (
          <div className="mgr-table-wrap">
            <table className="mgr-table">
              <thead>
                <tr>
                  <th style={{ width: '48px' }}>No</th>
                  <th style={{ width: '140px' }}>Username</th>
                  <th style={{ minWidth: '210px' }}>Nama lengkap &amp; gelar</th>
                  <th style={{ width: '115px' }}>Peran</th>
                  <th style={{ minWidth: '150px' }}>Kelas binaan</th>
                  <th style={{ width: '100px' }}>Status</th>
                  <th style={{ width: '240px' }}>Tindakan</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((u, idx) => {
                  const ownedClasses = classes
                    .filter((c) => c.teacherId === u.id)
                    .map((c) => c.name);
                  return (
                    <tr key={u.id}>
                      <td className="num">{idx + 1}</td>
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
                            : 'Belum ditugaskan'}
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
                            onClick={() => openEditModal(u)}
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
        )}
      </section>

      {/* Modal Tambah Guru / Akun */}
      {addOpen && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAddOpen(false);
          }}
        >
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-add-guru-title"
          >
            <div className="modal-head">
              <h2 id="modal-add-guru-title">Tambah guru / akun baru</h2>
              <button
                type="button"
                className="wb-inline-btn"
                onClick={() => setAddOpen(false)}
              >
                Tutup
              </button>
            </div>

            <form className="login-form" onSubmit={handleAddSubmit}>
              <div className="field">
                <label htmlFor="add-guru-fullname">Nama lengkap dan gelar</label>
                <input
                  id="add-guru-fullname"
                  type="text"
                  className="input"
                  required
                  minLength={2}
                  placeholder="Contoh: Ustadzah Siti Rahmah, S.Pd."
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                  disabled={adding}
                />
              </div>

              <div className="field-row">
                <div className="field">
                  <label htmlFor="add-guru-username">Username login</label>
                  <input
                    id="add-guru-username"
                    type="text"
                    className="input"
                    required
                    minLength={3}
                    placeholder="Contoh: sitirahmah"
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    disabled={adding}
                  />
                </div>
                <div className="field">
                  <label htmlFor="add-guru-role">Peran akses</label>
                  <select
                    id="add-guru-role"
                    className="input"
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as UserRole)}
                    disabled={adding}
                  >
                    <option value="guru">Guru kelas</option>
                    <option value="admin">Admin / Kepala</option>
                  </select>
                </div>
              </div>

              <div className="field">
                <label htmlFor="add-guru-password">Kata sandi awal (minimal 6 karakter)</label>
                <input
                  id="add-guru-password"
                  type="password"
                  className="input"
                  autoComplete="new-password"
                  required
                  minLength={6}
                  placeholder="Minimal 6 karakter"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  disabled={adding}
                />
              </div>

              {addError && (
                <div className="form-status" data-tone="error" role="alert">
                  {addError}
                </div>
              )}

              <div className="form-actions form-actions-end">
                <button
                  type="button"
                  className="btn btn-quiet rapot-btn-sm"
                  onClick={() => setAddOpen(false)}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="btn btn-solid rapot-btn-sm"
                  disabled={adding}
                  aria-busy={adding}
                >
                  {adding ? 'Menyimpan...' : 'Simpan guru'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Edit Guru / Akun */}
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
            aria-labelledby="modal-edit-guru-title"
          >
            <div className="modal-head">
              <h2 id="modal-edit-guru-title">Edit data guru / akun</h2>
              <button
                type="button"
                className="wb-inline-btn"
                onClick={() => setEditUser(null)}
              >
                Tutup
              </button>
            </div>

            <form className="login-form" onSubmit={handleEditSubmit}>
              <div className="field">
                <label htmlFor="edit-guru-fullname">Nama lengkap dan gelar</label>
                <input
                  id="edit-guru-fullname"
                  type="text"
                  className="input"
                  required
                  minLength={2}
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  disabled={savingEdit}
                />
              </div>

              <div className="field-row">
                <div className="field">
                  <label htmlFor="edit-guru-username">Username login</label>
                  <input
                    id="edit-guru-username"
                    type="text"
                    className="input"
                    required
                    minLength={3}
                    value={editUsername}
                    onChange={(e) => setEditUsername(e.target.value)}
                    disabled={savingEdit}
                  />
                </div>
                <div className="field">
                  <label htmlFor="edit-guru-role">Peran akses</label>
                  <select
                    id="edit-guru-role"
                    className="input"
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value as UserRole)}
                    disabled={savingEdit || editUser.id === currentUserId}
                  >
                    <option value="guru">Guru kelas</option>
                    <option value="admin">Admin / Kepala</option>
                  </select>
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label htmlFor="edit-guru-status">Status akun</label>
                  <select
                    id="edit-guru-status"
                    className="input"
                    value={editIsActive ? 'active' : 'inactive'}
                    onChange={(e) => setEditIsActive(e.target.value === 'active')}
                    disabled={savingEdit || editUser.id === currentUserId}
                  >
                    <option value="active">Aktif (bisa masuk)</option>
                    <option value="inactive">Nonaktif (akses ditutup)</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="edit-guru-password">Kata sandi baru (opsional)</label>
                  <input
                    id="edit-guru-password"
                    type="password"
                    className="input"
                    autoComplete="new-password"
                    placeholder="Kosongkan jika tetap"
                    value={editPassword}
                    onChange={(e) => setEditPassword(e.target.value)}
                    disabled={savingEdit}
                  />
                </div>
              </div>

              {editUser.id === currentUserId && (
                <p className="field-hint">
                  Peran dan status akun Anda sendiri dikunci agar tidak terkunci keluar.
                </p>
              )}

              {editError && (
                <div className="form-status" data-tone="error" role="alert">
                  {editError}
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
                  disabled={savingEdit}
                  aria-busy={savingEdit}
                >
                  {savingEdit ? 'Menyimpan...' : 'Simpan perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Reset Sandi Cepat */}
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
            aria-labelledby="modal-reset-guru-title"
          >
            <div className="modal-head">
              <h2 id="modal-reset-guru-title">Reset kata sandi akun</h2>
              <button
                type="button"
                className="wb-inline-btn"
                onClick={() => setResetUser(null)}
              >
                Tutup
              </button>
            </div>

            <form className="login-form" onSubmit={handleResetSubmit}>
              <p className="field-hint">
                Menyetel ulang kata sandi untuk <strong>{resetUser.fullName}</strong> (
                {resetUser.username}). Semua sesi aktif akun tersebut akan keluar otomatis.
              </p>

              <div className="field">
                <label htmlFor="reset-guru-pwd">Kata sandi baru (minimal 6 karakter)</label>
                <input
                  id="reset-guru-pwd"
                  type="password"
                  className="input"
                  autoComplete="new-password"
                  placeholder="Masukkan kata sandi baru"
                  value={resetPassword}
                  onChange={(e) => setResetPassword(e.target.value)}
                  disabled={savingReset}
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
                  disabled={savingReset}
                  aria-busy={savingReset}
                >
                  {savingReset ? 'Menyimpan...' : 'Simpan sandi baru'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
