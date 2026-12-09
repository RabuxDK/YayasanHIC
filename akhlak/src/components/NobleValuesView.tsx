import { useMemo, useState, type FormEvent } from 'react';
import { Edit3, Plus, Save, Trash2, X } from 'lucide-react';
import { akhlakApi } from '../services/akhlakApi';
import type { NobleValue, ValueAspect } from '../types/akhlak';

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
  const sortedValues = useMemo(
    () => [...nobleValues].sort((a, b) => a.sortOrder - b.sortOrder),
    [nobleValues],
  );
  const [selectedValueId, setSelectedValueId] = useState<string>(sortedValues[0]?.id ?? '');

  // Nilai Mulia form
  const [editingNvId, setEditingNvId] = useState<string | null>(null);
  const [nvTitle, setNvTitle] = useState('');
  const [nvOrder, setNvOrder] = useState<number>(sortedValues.length + 1);
  const [savingNv, setSavingNv] = useState(false);

  // Aspek form
  const [editingAspectId, setEditingAspectId] = useState<string | null>(null);
  const [aspectText, setAspectText] = useState('');
  const [applies12, setApplies12] = useState(true);
  const [applies34, setApplies34] = useState(true);
  const [applies56, setApplies56] = useState(true);
  const [savingAspect, setSavingAspect] = useState(false);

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

  function startEditNv(nv: NobleValue) {
    setEditingNvId(nv.id);
    setNvTitle(nv.title);
    setNvOrder(nv.sortOrder);
    setError('');
    setMessage('');
  }

  function resetNvForm() {
    setEditingNvId(null);
    setNvTitle('');
    setNvOrder(sortedValues.length + 1);
  }

  async function handleSaveNv(e: FormEvent) {
    e.preventDefault();
    setError('');
    setMessage('');
    setSavingNv(true);
    try {
      if (editingNvId) {
        await akhlakApi.updateNobleValue(editingNvId, {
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
      resetNvForm();
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan Nilai Mulia.');
    } finally {
      setSavingNv(false);
    }
  }

  async function handleDeleteNv(nv: NobleValue) {
    if (!window.confirm(`Hapus Nilai Mulia "${nv.title}" beserta seluruh aspek dan skornya?`)) {
      return;
    }
    setError('');
    setMessage('');
    try {
      await akhlakApi.deleteNobleValue(nv.id);
      if (selectedValueId === nv.id) setSelectedValueId('');
      await onRefresh();
      setMessage(`Nilai Mulia "${nv.title}" dihapus.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus Nilai Mulia.');
    }
  }

  function startEditAspect(asp: ValueAspect) {
    setEditingAspectId(asp.id);
    setAspectText(asp.text);
    setApplies12(asp.applies12);
    setApplies34(asp.applies34);
    setApplies56(asp.applies56);
    setError('');
    setMessage('');
  }

  function resetAspectForm() {
    setEditingAspectId(null);
    setAspectText('');
    setApplies12(true);
    setApplies34(true);
    setApplies56(true);
  }

  async function handleSaveAspect(e: FormEvent) {
    e.preventDefault();
    if (!activeValueId) return;
    setError('');
    setMessage('');
    setSavingAspect(true);
    try {
      if (editingAspectId) {
        await akhlakApi.updateAspect(editingAspectId, {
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
      resetAspectForm();
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan aspek indikator.');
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

  async function handleDeleteAspect(asp: ValueAspect) {
    if (!window.confirm(`Hapus aspek "${asp.text}"?`)) return;
    setError('');
    setMessage('');
    try {
      await akhlakApi.deleteAspect(asp.id);
      if (editingAspectId === asp.id) resetAspectForm();
      await onRefresh();
      setMessage('Aspek indikator berhasil dihapus.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus aspek.');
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

      {/* Tabel 13 Nilai Mulia */}
      <section className="ak-surface ak-stack">
        <div>
          <h2>Daftar Nilai Mulia ({sortedValues.length})</h2>
          <p className="ak-muted">
            Klik tombol "Kelola aspek" pada baris Nilai Mulia untuk mengatur daftar indikator dan jenjang kelasnya.
          </p>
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
                          onClick={() => {
                            setSelectedValueId(nv.id);
                            resetAspectForm();
                          }}
                        >
                          Kelola aspek
                        </button>
                        <button
                          type="button"
                          className="ak-btn ak-btn-sm"
                          onClick={() => startEditNv(nv)}
                        >
                          <Edit3 size={15} />
                          Edit
                        </button>
                        <button
                          type="button"
                          className="ak-btn ak-btn-sm ak-btn-danger"
                          onClick={() => handleDeleteNv(nv)}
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

        <form className="ak-row" onSubmit={handleSaveNv}>
          <label className="ak-label" style={{ flex: 2, minWidth: '220px' }}>
            {editingNvId ? 'Edit nama Nilai Mulia' : 'Tambah Nilai Mulia baru'}
            <input
              className="ak-input"
              placeholder="Contoh: Taqwa kepada Allah/Tuhan Yang Maha Esa"
              value={nvTitle}
              onChange={(e) => setNvTitle(e.target.value)}
              required
            />
          </label>
          <label className="ak-label" style={{ width: '110px' }}>
            Urutan
            <input
              className="ak-input"
              type="number"
              min={1}
              value={nvOrder}
              onChange={(e) => setNvOrder(Number(e.target.value))}
              required
            />
          </label>
          <div className="ak-row" style={{ alignSelf: 'end' }}>
            <button type="submit" className="ak-btn ak-btn-primary" disabled={savingNv}>
              {editingNvId ? <Save size={16} /> : <Plus size={16} />}
              {editingNvId ? 'Simpan' : 'Tambah'}
            </button>
            {editingNvId && (
              <button type="button" className="ak-btn" onClick={resetNvForm}>
                <X size={16} />
                Batal
              </button>
            )}
          </div>
        </form>
      </section>

      {/* Tabel Aspek untuk Nilai Mulia Terpilih */}
      {activeValue && (
        <section className="ak-surface ak-stack">
          <div>
            <h2>
              Aspek Indikator: {activeValue.sortOrder}. {activeValue.title}
            </h2>
            <p className="ak-muted">
              Centang jenjang kelas tempat aspek ini dinilai. Pada lembar cetak Rapor Akhlak, lingkaran jenjang hanya tampil pada kolom yang dicentang.
            </p>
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
                  <th style={{ width: '170px' }}>Tindakan</th>
                </tr>
              </thead>
              <tbody>
                {aspectsForSelected.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="ak-muted">
                      Belum ada aspek pada Nilai Mulia ini. Tambahkan aspek di bawah.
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
                        <div className="ak-row">
                          <button
                            type="button"
                            className="ak-btn ak-btn-sm"
                            onClick={() => startEditAspect(asp)}
                          >
                            <Edit3 size={15} />
                            Edit
                          </button>
                          <button
                            type="button"
                            className="ak-btn ak-btn-sm ak-btn-danger"
                            onClick={() => handleDeleteAspect(asp)}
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

          <form className="ak-stack-sm" onSubmit={handleSaveAspect}>
            <div className="ak-row-between">
              <h3>{editingAspectId ? 'Edit Aspek Indikator' : 'Tambah Aspek Baru'}</h3>
              {editingAspectId && (
                <button type="button" className="ak-btn ak-btn-sm" onClick={resetAspectForm}>
                  <X size={15} />
                  Batal edit
                </button>
              )}
            </div>
            <label className="ak-label">
              Kalimat aspek yang diamati setiap bulan
              <input
                className="ak-input"
                placeholder="Contoh: Rajin berdoa, sebelum & sesudah kegiatan."
                value={aspectText}
                onChange={(e) => setAspectText(e.target.value)}
                required
              />
            </label>
            <div className="ak-row">
              <label className="ak-check-label">
                <input
                  type="checkbox"
                  checked={applies12}
                  onChange={(e) => setApplies12(e.target.checked)}
                />
                Berlaku di Kelas 1-2
              </label>
              <label className="ak-check-label">
                <input
                  type="checkbox"
                  checked={applies34}
                  onChange={(e) => setApplies34(e.target.checked)}
                />
                Berlaku di Kelas 3-4
              </label>
              <label className="ak-check-label">
                <input
                  type="checkbox"
                  checked={applies56}
                  onChange={(e) => setApplies56(e.target.checked)}
                />
                Berlaku di Kelas 5-6
              </label>
            </div>
            <div className="ak-row">
              <button type="submit" className="ak-btn ak-btn-primary" disabled={savingAspect}>
                {editingAspectId ? <Save size={16} /> : <Plus size={16} />}
                {savingAspect
                  ? 'Menyimpan...'
                  : editingAspectId
                    ? 'Simpan perubahan aspek'
                    : 'Tambah aspek'}
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
