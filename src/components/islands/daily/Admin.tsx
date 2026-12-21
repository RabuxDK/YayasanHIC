import { useState } from 'react';
import type { Settings } from '../../../../server/src/daily/model';
import { TextField } from './editor';

export interface Usage {
  id: number; actor: string; reason: string; change: number; createdAt: string;
}

export function Admin({ config, usage, balance, submit, changed }: {
  config: Settings; usage: Usage[]; balance: number;
  submit: (data: Settings) => void;
  changed: () => void;
}) {
  const [value, set] = useState(config);
  const [error, setError] = useState('');
  const patch = (data: Partial<Settings>) => { changed(); set({ ...value, ...data }); };

  async function upload(file?: File) {
    if (!file) return;
    setError('');
    if (!['image/jpeg', 'image/png'].includes(file.type) || file.size > 3000000) {
      setError('Pilih gambar JPG atau PNG hingga 3 MB.');
      return;
    }
    try {
      const image = await createImageBitmap(file);
      const ratio = Math.min(1, 256 / Math.max(image.width, image.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.width * ratio));
      canvas.height = Math.max(1, Math.round(image.height * ratio));
      canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
      image.close();
      const logo = canvas.toDataURL('image/png');
      changed();
      set(prev => ({ ...prev, logo }));
    } catch {
      setError('Gambar tidak terbaca. Pilih berkas lain.');
    }
  }

  return <>
    <form className="dp-panel" onSubmit={e => { e.preventDefault(); submit(value); }}>
      <h2>Identitas sekolah</h2>
      <p>Logo dan kop berlaku untuk semua unduhan. Nama, kota, pilar, dan nilai menjadi isian awal rencana baru.</p>
      <div className="dp-grid">
        <TextField label="Sekolah" value={value.school} change={school => patch({ school })} />
        <TextField label="Kepala sekolah" value={value.head} change={head => patch({ head })} />
        <TextField label="Kota" value={value.city} change={city => patch({ city })} />
        <TextField label="Alamat di kop (opsional, maksimal 3 baris)" value={value.letterhead} multi optional limit={220}
          change={letterhead => patch({ letterhead })} />
      </div>
      <div className="dp-actions">
        <img width="70" height="70" src={value.logo || '/images/logo-hic-160.png'} alt="Pratinjau logo" />
        <label className="field">Ganti logo (PNG atau JPG, maks. 3 MB)
          <input className="input" type="file" accept="image/png,image/jpeg" onChange={e => upload(e.target.files?.[0])} />
        </label>
        {value.logo && <button className="btn btn-quiet" type="button" onClick={() => patch({ logo: '' })}>Gunakan logo HIC</button>}
      </div>
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="dp-grid">
        {(['pillars', 'values'] as const).map(key => <TextField key={key} multi limit={2420}
          label={(key === 'pillars' ? 'Pilar sekolah' : 'Nilai mulia') + ' (satu per baris)'}
          value={value[key].join('\n')} change={s => patch({ [key]: s.split('\n') })} />)}
      </div>
      <button className="btn btn-solid">Simpan pengaturan</button>
    </form>
    <section className="dp-panel">
      <h2>Kuota AI</h2>
      <p>Sisa kuota {balance} kali penyusunan dan tidak kedaluwarsa. Hubungi pengembang untuk menambah kuota.</p>
      <h3>Riwayat pemakaian</h3>
      {!usage.length && <p>Belum ada transaksi kuota.</p>}
      {usage.map(row => <div className="dp-row" key={row.id}>
        <div><strong>{row.reason}</strong><p>{row.actor} · {new Date(row.createdAt).toLocaleString('id-ID')}</p></div>
        <strong>{row.change > 0 ? '+' : ''}{row.change}</strong>
      </div>)}
    </section>
    <a className="btn btn-quiet" href="/rapot#teachers">Kelola akun guru di Portal Rapot Santri</a>
  </>;
}
