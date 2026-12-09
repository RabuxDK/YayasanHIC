import { useMemo, useRef, useState, type FormEvent } from 'react';
import { Edit3, Plus, Save, Trash2 } from 'lucide-react';
import { akhlakApi } from '../services/akhlakApi';
import type { NobleValue, ValueAspect } from '../types/akhlak';
import { AkhlakModal, ConfirmDeleteModal } from './AkhlakModal';

interface NobleValuesViewProps {
  nobleValues: NobleValue[];
  aspects: ValueAspect[];
  onRefresh: () => Promise<void>;
}

export function NobleValuesView({
  nobleValues,
  aspects,
  onRefresh,
}: NobleValuesViewProps) {
  const aspectsSectionRef = useRef<HTMLElement | null>(null);
  const sortedValues = useMemo(
    () => [...nobleValues].sort((a, b) => a.sortOrder - b.sortOrder),
    [nobleValues],
  );
  const [selectedValueId, setSelectedValueId] = useState<string>(sortedValues[0]?.id ?? '');

  // Modal Nilai Mulia (Tambah / Edit)
  const [nvModalOpen, setNvModalOpen] = useState(false);
  const [editingNv, setEditingNv] = useState<NobleValue | null>(null);
  const [nvTitle, setNvTitle] = useState('');
  const [nvOrder, setNvOrder] = useState<number>(sortedValues.length + 1);
  const [savingNv, setSavingNv] = useState(false);
  const [nvModalError, setNvModalError] = useState('');

  // Modal Konfirmasi Hapus Nilai Mulia
  const [deletingNv, setDeletingNv] = useState<NobleValue | null>(null);
  const [deletingNvBusy, setDeletingNvBusy] = useState(false);
  const [deletingNvError, setDeletingNvError] = useState('');

  // Modal Aspek (Tambah / Edit)
  const [aspectModalOpen, setAspectModalOpen] = useState(false);
  const [editingAspect, setEditingAspect] = useState<ValueAspect | null>(null);
  const [aspectText, setAspectText] = useState('');
  const [applies12, setApplies12] = useState(true);
  const [applies34, setApplies34] = useState(true);
  const [applies56, setApplies56] = useState(true);
  const [savingAspect, setSavingAspect] = useState(false);
  const [aspectModalError, setAspectModalError] = useState('');

  // Modal Konfirmasi Hapus Aspek
  const [deletingAspect, setDeletingAspect] = useState<ValueAspect | null>(null);
  const [deletingAspectBusy, setDeletingAspectBusy] = useState(false);
  const [deletingAspectError, setDeletingAspectError] = useState('');

  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const activeValueId = selectedValueId || sortedValues[0]?.id || '';
  const activeValue = sortedValues.find((v) => v.id === activeValueId);

  const aspectsForSelected = useMemo(
    () =>
      aspects
        .filter((a) => a.nobleValueId === activeValueId)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [aspects, activeValueId],
  );

  function openAddNvModal() {
    setEditingNv(null);
    setNvTitle('');
    setNvOrder(sortedValues.length + 1);
    setNvModalError('');
    setNvModalOpen(true);
  }

  function openEditNvModal(nv: NobleValue) {
    setEditingNv(nv);
    setNvTitle(nv.title);
    setNvOrder(nv.sortOrder);
    setNvModalError('');
    setNvModalOpen(true);
  }

  async function handleSaveNv(e: FormEvent) {
    e.preventDefault();
    setNvModalError('');
    setError('');
    setMessage('');
    setSavingNv(true);
    try {
      if (editingNv) {
        await akhlakApi.updateNobleValue(editingNv.id, {
          title: nvTitle,
          sortOrder: Number(nvOrder) || 1,
        });
        setMessage('Nilai Mulia berhasil diperbarui.');
      } else {
        const res = await akhlakApi.createNobleValue({
          title: nvTitle,
          sortOrder: Number(nvOrder) || sortedValues.length + 1,
        });
        if (res.nobleValue) setSelectedValueId(res.nobleValue.id);
        setMessage('Nilai Mulia baru berhasil ditambahkan.');
      }
      setNvModalOpen(false);
      await onRefresh();
    } catch (err) {
      setNvModalError(err instanceof Error ? err.message : 'Gagal menyimpan Nilai Mulia.');
    } finally {
      setSavingNv(false);
    }
  }

  async function handleConfirmDeleteNv() {
    if (!deletingNv) return;
    setDeletingNvError('');
    setDeletingNvBusy(true);
    try {
      const removedTitle = deletingNv.title;
      await akhlakApi.deleteNobleValue(deletingNv.id);
      if (selectedValueId === deletingNv.id) setSelectedValueId('');
      setDeletingNv(null);
      await onRefresh();
      setMessage(`Nilai Mulia "${removedTitle}" berhasil dihapus.`);
    } catch (err) {
      setDeletingNvError(err instanceof Error ? err.message : 'Gagal menghapus Nilai Mulia.');
    } finally {
      setDeletingNvBusy(false);
    }
  }

  function openAddAspectModal() {
    setEditingAspect(null);
    setAspectText('');
    setApplies12(true);
    setApplies34(true);
    setApplies56(true);
    setAspectModalError('');
    setAspectModalOpen(true);
  }

  function openEditAspectModal(asp: ValueAspect) {
    setEditingAspect(asp);
    setAspectText(asp.text);
    setApplies12(asp.applies12);
    setApplies34(asp.applies34);
    setApplies56(asp.applies56);
    setAspectModalError('');
    setAspectModalOpen(true);
  }

  async function handleSaveAspect(e: FormEvent) {
    e.preventDefault();
    if (!activeValueId) return;
    setAspectModalError('');
    setError('');
    setMessage('');
    setSavingAspect(true);
    try {
      if (editingAspect) {
        await akhlakApi.updateAspect(editingAspect.id, {
          text: aspectText,
          applies12,
          applies34,
          applies56,
        });
        setMessage('Aspek indikator berhasil diperbarui.');
      } else {
        await akhlakApi.createAspect({
          nobleValueId: activeValueId,
          text: aspectText,
          applies12,
          applies34,
          applies56,
          sortOrder: aspectsForSelected.length + 1,
        });
        setMessage('Aspek indikator baru berhasil ditambahkan.');
      }
      setAspectModalOpen(false);
      await onRefresh();
    } catch (err) {
      setAspectModalError(err instanceof Error ? err.message : 'Gagal menyimpan aspek indikator.');
    } finally {
      setSavingAspect(false);
    }
  }

  async function handleToggleBand(asp: ValueAspect, field: 'applies12' | 'applies34' | 'applies56') {
    const next = {
      applies12: field === 'applies12' ? !asp.applies12 : asp.applies12,
      applies34: field === 'applies34' ? !asp.applies34 : asp.applies34,
      applies56: field === 'applies56' ? !asp.applies56 : asp.applies56,
    };
    if (!next.applies12 && !next.applies34 && !next.applies56) {
      setError('Setiap aspek minimal harus berlaku untuk 1 jenjang kelas.');
      return;
    }
    setError('');
    try {
      await akhlakApi.updateAspect(asp.id, next);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui jenjang aspek.');
    }
  }

  async function handleConfirmDeleteAspect() {
    if (!deletingAspect) return;
    setDeletingAspectError('');
    setDeletingAspectBusy(true);
    try {
      await akhlakApi.deleteAspect(deletingAspect.id);
      setDeletingAspect(null);
      await onRefresh();
      setMessage('Aspek indikator berhasil dihapus.');
    } catch (err) {
      setDeletingAspectError(err instanceof Error ? err.message : 'Gagal menghapus aspek.');
    } finally {
      setDeletingAspectBusy(false);
    }
  }

  function handleSelectValueForAspects(id: string) {
    setSelectedValueId(id);
    window.setTimeout(() => {
      aspectsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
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

      {/* Tabel 13 Nilai Mulia */}
      <section className="ak-surface ak-stack">
        <div className="ak-row-between">
          <div>
            <h2>Daftar Nilai Mulia ({sortedValues.length})</h2>
            <p className="ak-muted">
              Klik "Kelola aspek" untuk mengatur daftar butir perilaku dan jenjang kelas di bawah Nilai Mulia tersebut.
            </p>
          </div>
          <button type="button" className="ak-btn ak-btn-primary" onClick={openAddNvModal}>
            <Plus size={16} />
            Tambah Nilai Mulia
          </button>
        </div>

        <div className="ak-table-wrap">
          <table className="ak-table">
            <thead>
              <tr>
                <th style={{ width: '64px' }}>Urut</th>
                <th>Nama Nilai Mulia</th>
                <th style={{ width: '120px' }}>Jumlah Aspek</th>
                <th style={{ width: '300px' }}>Tindakan</th>
              </tr>
            </thead>
            <tbody>
              {sortedValues.map((nv) => {
                const count = aspects.filter((a) => a.nobleValueId === nv.id).length;
                const isSelected = nv.id === activeValueId;
                return (
                  <tr key={nv.id}>
                    <td>{nv.sortOrder}</td>
                    <td>
                      <strong>{nv.title}</strong>
                      {isSelected && (
                        <span className="ak-badge" style={{ marginLeft: '8px' }}>
                          Sedang dikelola
                        </span>
                      )}
                    </td>
                    <td>{count} aspek</td>
                    <td>
                      <div className="ak-row" style={{ flexWrap: 'nowrap' }}>
                        <button
                          type="button"
                          className={`ak-btn ak-btn-sm ${isSelected ? 'ak-btn-primary' : ''}`}
                          onClick={() => handleSelectValueForAspects(nv.id)}
                        >
                          Kelola aspek
                        </button>
                        <button
                          type="button"
                          className="ak-btn ak-btn-sm"
                          onClick={() => openEditNvModal(nv)}
                        >
                          <Edit3 size={15} />
                          Edit
                        </button>
                        <button
                          type="button"
                          className="ak-btn ak-btn-sm ak-btn-danger"
                          aria-label={`Hapus ${nv.title}`}
                          onClick={() => {
                            setDeletingNvError('');
                            setDeletingNv(nv);
                          }}
                        >
                          <Trash2 size={15} />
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

      {/* Tabel Aspek untuk Nilai Mulia Terpilih */}
      {activeValue && (
        <section className="ak-surface ak-stack" ref={aspectsSectionRef}>
          <div className="ak-row-between">
            <div>
              <h2>
                Aspek Indikator: {activeValue.sortOrder}. {activeValue.title}
              </h2>
              <p className="ak-muted">
                Centang jenjang kelas tempat aspek ini dinilai. Lingkaran jenjang di PDF Rapor Akhlak mengikuti centang di tabel ini.
              </p>
            </div>
            <button type="button" className="ak-btn ak-btn-primary" onClick={openAddAspectModal}>
              <Plus size={16} />
              Tambah aspek
            </button>
          </div>

          <div className="ak-table-wrap">
            <table className="ak-table">
              <thead>
                <tr>
                  <th style={{ width: '56px' }}>No</th>
                  <th>Uraian Aspek yang Dinilai</th>
                  <th style={{ width: '100px', textAlign: 'center' }}>Kelas 1-2</th>
                  <th style={{ width: '100px', textAlign: 'center' }}>Kelas 3-4</th>
                  <th style={{ width: '100px', textAlign: 'center' }}>Kelas 5-6</th>
                  <th style={{ width: '190px' }}>Tindakan</th>
                </tr>
              </thead>
              <tbody>
                {aspectsForSelected.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="ak-muted">
                      Belum ada aspek pada Nilai Mulia ini. Klik tombol "Tambah aspek" untuk menambahkan.
                    </td>
                  </tr>
                ) : (
                  aspectsForSelected.map((asp, idx) => (
                    <tr key={asp.id}>
                      <td>{idx + 1}</td>
                      <td>{asp.text}</td>
                      <td style={{ textAlign: 'center' }}>
                        <input
                          type="checkbox"
                          aria-label={`Kelas 1-2 untuk ${asp.text}`}
                          checked={asp.applies12}
                          onChange={() => handleToggleBand(asp, 'applies12')}
                          style={{ width: '20px', height: '20px', cursor: 'pointer' }}
                        />
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <input
                          type="checkbox"
                          aria-label={`Kelas 3-4 untuk ${asp.text}`}
                          checked={asp.applies34}
                          onChange={() => handleToggleBand(asp, 'applies34')}
                          style={{ width: '20px', height: '20px', cursor: 'pointer' }}
                        />
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <input
                          type="checkbox"
                          aria-label={`Kelas 5-6 untuk ${asp.text}`}
                          checked={asp.applies56}
                          onChange={() => handleToggleBand(asp, 'applies56')}
                          style={{ width: '20px', height: '20px', cursor: 'pointer' }}
                        />
                      </td>
                      <td>
                        <div className="ak-row" style={{ flexWrap: 'nowrap' }}>
                          <button
                            type="button"
                            className="ak-btn ak-btn-sm"
                            onClick={() => openEditAspectModal(asp)}
                          >
                            <Edit3 size={15} />
                            Edit
                          </button>
                          <button
                            type="button"
                            className="ak-btn ak-btn-sm ak-btn-danger"
                            aria-label={`Hapus aspek ${asp.text}`}
                            onClick={() => {
                              setDeletingAspectError('');
                              setDeletingAspect(asp);
                            }}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Modal Tambah / Edit Nilai Mulia */}
      <AkhlakModal
        open={nvModalOpen}
        title={editingNv ? 'Edit Nilai Mulia' : 'Tambah Nilai Mulia Baru'}
        subtitle="Nama Nilai Mulia akan tampil sebagai judul kelompok pada PDF Rapor Akhlak dan label batang Grafik Pencapaian."
        onClose={() => setNvModalOpen(false)}
      >
        <form className="ak-stack-sm" onSubmit={handleSaveNv}>
          {nvModalError && (
            <div className="ak-alert ak-alert-error" role="alert">
              {nvModalError}
            </div>
          )}
          <label className="ak-label">
            Nama Nilai Mulia
            <input
              className="ak-input"
              placeholder="Contoh: Taqwa kepada Allah/Tuhan Yang Maha Esa"
              value={nvTitle}
              onChange={(e) => setNvTitle(e.target.value)}
              required
            />
          </label>
          <label className="ak-label">
            Nomor urutan tampil
            <input
              className="ak-input"
              type="number"
              min={1}
              value={nvOrder}
              onChange={(e) => setNvOrder(Number(e.target.value))}
              required
            />
          </label>
          <div className="ak-row" style={{ justifyContent: 'flex-end', marginTop: '8px' }}>
            <button
              type="button"
              className="ak-btn"
              onClick={() => setNvModalOpen(false)}
              disabled={savingNv}
            >
              Batal
            </button>
            <button type="submit" className="ak-btn ak-btn-primary" disabled={savingNv}>
              {editingNv ? <Save size={16} /> : <Plus size={16} />}
              {savingNv ? 'Menyimpan...' : editingNv ? 'Simpan perubahan' : 'Tambah Nilai Mulia'}
            </button>
          </div>
        </form>
      </AkhlakModal>

      {/* Modal Konfirmasi Hapus Nilai Mulia */}
      <ConfirmDeleteModal
        open={Boolean(deletingNv)}
        title="Hapus Nilai Mulia"
        description={
          deletingNv
            ? `Yakin ingin menghapus Nilai Mulia "${deletingNv.title}"? Seluruh aspek indikator dan skor bulanan yang terkait dengan Nilai Mulia ini juga akan ikut terhapus.`
            : ''
        }
        busy={deletingNvBusy}
        error={deletingNvError}
        onClose={() => setDeletingNv(null)}
        onConfirm={() => void handleConfirmDeleteNv()}
      />

      {/* Modal Tambah / Edit Aspek */}
      <AkhlakModal
        open={aspectModalOpen}
        title={editingAspect ? 'Edit Aspek Indikator' : 'Tambah Aspek Indikator Baru'}
        subtitle={activeValue ? `Nilai Mulia: ${activeValue.sortOrder}. ${activeValue.title}` : undefined}
        onClose={() => setAspectModalOpen(false)}
      >
        <form className="ak-stack-sm" onSubmit={handleSaveAspect}>
          {aspectModalError && (
            <div className="ak-alert ak-alert-error" role="alert">
              {aspectModalError}
            </div>
          )}
          <label className="ak-label">
            Uraian perilaku yang dinilai setiap bulan
            <textarea
              className="ak-textarea"
              placeholder="Contoh: Rajin berdoa, sebelum & sesudah kegiatan."
              value={aspectText}
              onChange={(e) => setAspectText(e.target.value)}
              required
            />
          </label>
          <div className="ak-stack-sm">
            <span className="ak-label">Jenjang kelas yang dinilai:</span>
            <div className="ak-row">
              <label className="ak-check-label">
                <input
                  type="checkbox"
                  checked={applies12}
                  onChange={(e) => setApplies12(e.target.checked)}
                />
                Kelas 1-2
              </label>
              <label className="ak-check-label">
                <input
                  type="checkbox"
                  checked={applies34}
                  onChange={(e) => setApplies34(e.target.checked)}
                />
                Kelas 3-4
              </label>
              <label className="ak-check-label">
                <input
                  type="checkbox"
                  checked={applies56}
                  onChange={(e) => setApplies56(e.target.checked)}
                />
                Kelas 5-6
              </label>
            </div>
          </div>
          <div className="ak-row" style={{ justifyContent: 'flex-end', marginTop: '8px' }}>
            <button
              type="button"
              className="ak-btn"
              onClick={() => setAspectModalOpen(false)}
              disabled={savingAspect}
            >
              Batal
            </button>
            <button type="submit" className="ak-btn ak-btn-primary" disabled={savingAspect}>
              {editingAspect ? <Save size={16} /> : <Plus size={16} />}
              {savingAspect ? 'Menyimpan...' : editingAspect ? 'Simpan perubahan' : 'Tambah aspek'}
            </button>
          </div>
        </form>
      </AkhlakModal>

      {/* Modal Konfirmasi Hapus Aspek */}
      <ConfirmDeleteModal
        open={Boolean(deletingAspect)}
        title="Hapus Aspek Indikator"
        description={
          deletingAspect
            ? `Yakin ingin menghapus aspek "${deletingAspect.text}"? Semua nilai bulanan pada aspek ini akan ikut terhapus.`
            : ''
        }
        busy={deletingAspectBusy}
        error={deletingAspectError}
        onClose={() => setDeletingAspect(null)}
        onConfirm={() => void handleConfirmDeleteAspect()}
      />
    </div>
  );
}
