import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Calendar, Check, Edit3, Image as ImageIcon, Plus, Save, Trash2, Upload } from 'lucide-react';
import { akhlakApi } from '../services/akhlakApi';
import type { AcademicYear, AkhlakSettings } from '../types/akhlak';
import { AkhlakModal } from './AkhlakModal';

interface SettingsViewProps {
  settings: AkhlakSettings;
  academicYears: AcademicYear[];
  onRefresh: () => Promise<void>;
}

export function SettingsView({
  settings,
  academicYears,
  onRefresh,
}: SettingsViewProps) {
  const [form, setForm] = useState<AkhlakSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Modal Tahun Ajaran (Tambah / Edit)
  const [yearModalOpen, setYearModalOpen] = useState(false);
  const [editingYear, setEditingYear] = useState<AcademicYear | null>(null);
  const [yearName, setYearName] = useState('');
  const [sem1Date, setSem1Date] = useState('20 Desember 2025');
  const [sem2Date, setSem2Date] = useState('20 Juni 2026');
  const [activeSem, setActiveSem] = useState<1 | 2>(1);
  const [yearActive, setYearActive] = useState(true);
  const [savingYear, setSavingYear] = useState(false);
  const [yearModalError, setYearModalError] = useState('');

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    setError('');
    setMessage('');
    setSaving(true);
    try {
      await akhlakApi.saveSettings(form);
      await onRefresh();
      setMessage('Pengaturan lembaga dan logo/watermark berhasil disimpan.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setSaving(false);
    }
  }

  function handleUploadImage(field: 'logoUrl' | 'watermarkUrl') {
    return (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (file.size > 1_500_000) {
        setError('Ukuran gambar maksimal 1,5 MB agar cetak PDF tetap ringan.');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setForm((prev) => ({ ...prev, [field]: reader.result as string }));
          setError('');
        }
      };
      reader.readAsDataURL(file);
    };
  }

  function openAddYearModal() {
    setEditingYear(null);
    setYearName('');
    setSem1Date('20 Desember 2026');
    setSem2Date('20 Juni 2027');
    setActiveSem(1);
    setYearActive(false);
    setYearModalError('');
    setYearModalOpen(true);
  }

  function openEditYearModal(year: AcademicYear) {
    setEditingYear(year);
    setYearName(year.name);
    setSem1Date(year.sem1ReportDate);
    setSem2Date(year.sem2ReportDate);
    setActiveSem(year.activeSemester);
    setYearActive(year.isActive);
    setYearModalError('');
    setYearModalOpen(true);
  }

  async function handleSubmitYear(e: FormEvent) {
    e.preventDefault();
    setYearModalError('');
    setError('');
    setMessage('');
    setSavingYear(true);
    try {
      if (editingYear) {
        await akhlakApi.updateAcademicYear(editingYear.id, {
          name: yearName,
          sem1ReportDate: sem1Date,
          sem2ReportDate: sem2Date,
          activeSemester: activeSem,
          isActive: yearActive,
        });
        setMessage('Tahun ajaran berhasil diperbarui.');
      } else {
        await akhlakApi.createAcademicYear({
          name: yearName,
          sem1ReportDate: sem1Date,
          sem2ReportDate: sem2Date,
          activeSemester: activeSem,
          isActive: yearActive,
        });
        setMessage('Tahun ajaran baru berhasil ditambahkan.');
      }
      setYearModalOpen(false);
      await onRefresh();
    } catch (err) {
      setYearModalError(err instanceof Error ? err.message : 'Gagal menyimpan tahun ajaran.');
    } finally {
      setSavingYear(false);
    }
  }

  async function handleActivateYear(year: AcademicYear) {
    setError('');
    setMessage('');
    try {
      await akhlakApi.updateAcademicYear(year.id, { isActive: true });
      await onRefresh();
      setMessage(`Tahun ajaran ${year.name} ditetapkan sebagai tahun aktif.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengaktifkan tahun ajaran.');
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

      <section className="ak-surface ak-stack">
        <div>
          <h2>Identitas Lembaga & Tanda Tangan Cetak</h2>
          <p className="ak-muted">
            Data ini tampil pada lembar Rapor Akhlak dan Grafik Pencapaian Siswa saat dicetak.
          </p>
        </div>

        <form className="ak-stack" onSubmit={handleSaveSettings}>
          <div className="ak-grid-2">
            <label className="ak-label">
              Nama lembaga / sekolah
              <input
                className="ak-input"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </label>
            <label className="ak-label">
              Kota (untuk baris tanggal rapor)
              <input
                className="ak-input"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                required
              />
            </label>
            <label className="ak-label">
              Label jabatan pimpinan (kolom tanda tangan kanan)
              <input
                className="ak-input"
                value={form.headTitle}
                onChange={(e) => setForm({ ...form, headTitle: e.target.value })}
                placeholder="Contoh: Kepala Sekolah"
                required
              />
            </label>
            <label className="ak-label">
              Nama Kepala Sekolah
              <input
                className="ak-input"
                value={form.headName}
                onChange={(e) => setForm({ ...form, headName: e.target.value })}
                required
              />
            </label>
            <label className="ak-label">
              Label pembimbing kelas (kolom tanda tangan kiri)
              <input
                className="ak-input"
                value={form.facilitatorLabel}
                onChange={(e) => setForm({ ...form, facilitatorLabel: e.target.value })}
                placeholder="Contoh: Fasilitator atau Wali Kelas"
                required
              />
            </label>
          </div>

          <div className="ak-grid-2">
            <div className="ak-stack-sm">
              <strong>Logo Portal (Opsional)</strong>
              <p className="ak-muted">
                Unggah gambar, isi tautan URL, atau kosongkan bila tidak ingin menampilkan logo.
              </p>
              <div className="ak-row">
                <div className="ak-img-preview">
                  {form.logoUrl ? (
                    <img src={form.logoUrl} alt="Pratinjau logo" />
                  ) : (
                    <ImageIcon size={24} className="ak-muted" />
                  )}
                </div>
                <div className="ak-stack-sm" style={{ flex: 1 }}>
                  <input
                    className="ak-input"
                    value={form.logoUrl}
                    onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
                    placeholder="Kosongkan atau masukkan URL gambar"
                  />
                  <div className="ak-row">
                    <label className="ak-btn ak-btn-sm">
                      <Upload size={15} />
                      Unggah file
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/svg+xml"
                        hidden
                        onChange={handleUploadImage('logoUrl')}
                      />
                    </label>
                    <button
                      type="button"
                      className="ak-btn ak-btn-sm"
                      onClick={() => setForm({ ...form, logoUrl: '' })}
                    >
                      <Trash2 size={15} />
                      Kosongkan
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="ak-stack-sm">
              <strong>Watermark Grafik Tanda Tangan (Opsional)</strong>
              <p className="ak-muted">
                Tampil transparan di tengah kotak tanda tangan lembar Grafik Pencapaian Siswa.
              </p>
              <div className="ak-row">
                <div className="ak-img-preview">
                  {form.watermarkUrl ? (
                    <img src={form.watermarkUrl} alt="Pratinjau watermark" />
                  ) : (
                    <ImageIcon size={24} className="ak-muted" />
                  )}
                </div>
                <div className="ak-stack-sm" style={{ flex: 1 }}>
                  <input
                    className="ak-input"
                    value={form.watermarkUrl}
                    onChange={(e) => setForm({ ...form, watermarkUrl: e.target.value })}
                    placeholder="Kosongkan atau masukkan URL watermark"
                  />
                  <div className="ak-row">
                    <label className="ak-btn ak-btn-sm">
                      <Upload size={15} />
                      Unggah file
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/svg+xml"
                        hidden
                        onChange={handleUploadImage('watermarkUrl')}
                      />
                    </label>
                    <button
                      type="button"
                      className="ak-btn ak-btn-sm"
                      onClick={() => setForm({ ...form, watermarkUrl: '' })}
                    >
                      <Trash2 size={15} />
                      Kosongkan
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="ak-row">
            <button type="submit" className="ak-btn ak-btn-primary" disabled={saving}>
              <Save size={16} />
              {saving ? 'Menyimpan...' : 'Simpan data lembaga'}
            </button>
          </div>
        </form>
      </section>

      <section className="ak-surface ak-stack">
        <div className="ak-row-between">
          <div>
            <h2>Tahun Ajaran & Tanggal Rapor ({academicYears.length})</h2>
            <p className="ak-muted">
              Atur tanggal pembagian rapor Semester 1 (Juli s.d. Desember) dan Semester 2 (Januari s.d. Juni).
            </p>
          </div>
          <button type="button" className="ak-btn ak-btn-primary" onClick={openAddYearModal}>
            <Plus size={16} />
            Tambah tahun ajaran
          </button>
        </div>

        <div className="ak-table-wrap">
          <table className="ak-table">
            <thead>
              <tr>
                <th>Tahun Ajaran</th>
                <th>Tanggal Rapor Sem 1</th>
                <th>Tanggal Rapor Sem 2</th>
                <th>Semester Default</th>
                <th>Status</th>
                <th>Tindakan</th>
              </tr>
            </thead>
            <tbody>
              {academicYears.map((yr) => (
                <tr key={yr.id}>
                  <td>
                    <strong>{yr.name}</strong>
                  </td>
                  <td>{yr.sem1ReportDate}</td>
                  <td>{yr.sem2ReportDate}</td>
                  <td>Semester {yr.activeSemester}</td>
                  <td>
                    {yr.isActive ? (
                      <span className="ak-badge ak-badge-success">Aktif</span>
                    ) : (
                      <span className="ak-badge ak-badge-muted">Arsip</span>
                    )}
                  </td>
                  <td>
                    <div className="ak-row" style={{ flexWrap: 'nowrap' }}>
                      <button
                        type="button"
                        className="ak-btn ak-btn-sm"
                        onClick={() => openEditYearModal(yr)}
                      >
                        <Edit3 size={15} />
                        Edit
                      </button>
                      {!yr.isActive && (
                        <button
                          type="button"
                          className="ak-btn ak-btn-sm"
                          onClick={() => handleActivateYear(yr)}
                        >
                          <Check size={15} />
                          Aktifkan
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal Tambah / Edit Tahun Ajaran */}
      <AkhlakModal
        open={yearModalOpen}
        title={editingYear ? 'Edit Tahun Ajaran' : 'Tambah Tahun Ajaran Baru'}
        subtitle="Tanggal rapor tampil di atas kolom tanda tangan pada lembar Grafik Pencapaian Siswa."
        onClose={() => setYearModalOpen(false)}
      >
        <form className="ak-stack-sm" onSubmit={handleSubmitYear}>
          {yearModalError && (
            <div className="ak-alert ak-alert-error" role="alert">
              {yearModalError}
            </div>
          )}
          <label className="ak-label">
            Tahun ajaran
            <input
              className="ak-input"
              placeholder="Contoh: 2026/2027"
              value={yearName}
              onChange={(e) => setYearName(e.target.value)}
              required
            />
          </label>
          <label className="ak-label">
            Tanggal rapor Semester 1
            <input
              className="ak-input"
              placeholder="20 Desember 2026"
              value={sem1Date}
              onChange={(e) => setSem1Date(e.target.value)}
              required
            />
          </label>
          <label className="ak-label">
            Tanggal rapor Semester 2
            <input
              className="ak-input"
              placeholder="20 Juni 2027"
              value={sem2Date}
              onChange={(e) => setSem2Date(e.target.value)}
              required
            />
          </label>
          <label className="ak-label">
            Semester aktif default
            <select
              className="ak-select"
              value={activeSem}
              onChange={(e) => setActiveSem(Number(e.target.value) === 2 ? 2 : 1)}
            >
              <option value={1}>Semester 1</option>
              <option value={2}>Semester 2</option>
            </select>
          </label>
          <label className="ak-check-label">
            <input
              type="checkbox"
              checked={yearActive}
              onChange={(e) => setYearActive(e.target.checked)}
            />
            Jadikan tahun ajaran aktif sekarang
          </label>
          <div className="ak-row" style={{ justifyContent: 'flex-end', marginTop: '8px' }}>
            <button
              type="button"
              className="ak-btn"
              onClick={() => setYearModalOpen(false)}
              disabled={savingYear}
            >
              Batal
            </button>
            <button type="submit" className="ak-btn ak-btn-primary" disabled={savingYear}>
              {editingYear ? <Calendar size={16} /> : <Plus size={16} />}
              {savingYear ? 'Menyimpan...' : editingYear ? 'Simpan perubahan' : 'Tambah tahun ajaran'}
            </button>
          </div>
        </form>
      </AkhlakModal>
    </div>
  );
}
