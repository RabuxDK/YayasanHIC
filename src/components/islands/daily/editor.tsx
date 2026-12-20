import { Plus, Trash2 } from 'lucide-react';
import { suggestedTimes } from '../../../services/dailyTiming';
import {
  aspects, checkLabels, fixedOptions, keys, levels, today, totalMinutes,
  type Content, type Header, type Plan, type Settings,
} from '../../../../server/src/daily/model';

export function blankPlan(header: Header, config: Settings): Plan {
  const [opening, core, closing] = suggestedTimes(header.minutes);
  return {
    header, labels: { pillars: config.pillars, values: config.values },
    city: config.city, head: config.head, signature: header.author, date: today(),
    content: {
      pillars: [], values: [], targets: [], methods: [], assessment: [], intelligence: [],
      equipment: [''], aims: ['', '', ''], outcomes: [''], meaning: '', questions: ['', '', ''],
      opening: { minutes: opening, actions: [''] }, closing: { minutes: closing, actions: [''] },
      steps: [{ minutes: core, title: '', description: '' }],
      rubric: aspects.map(() => ({ improving: '', good: '', excellent: '', formative: '' })),
      reflection: ['', '', '', ''], materials: [''],
    },
  };
}

export function TextField({ label, value, change, multi = false, hint, optional = false, limit }: {
  label: string; value: string; change: (value: string) => void; multi?: boolean;
  hint?: string; optional?: boolean; limit?: number;
}) {
  return <label className="field">{label}
    {multi
      ? <textarea className="input" rows={Math.max(3, value.split('\n').length + 1)} maxLength={limit ?? 700}
          value={value} required={!optional} onChange={e => change(e.target.value)} />
      : <input className="input" placeholder={hint} value={value} required={!optional}
          maxLength={limit ?? 120} onChange={e => change(e.target.value)} />}
  </label>;
}

function Duration({ value, change, min = 1, label = 'Durasi (menit)' }: {
  value: number; change: (value: number) => void; min?: number; label?: string;
}) {
  return <label className="field">{label}
    <input className="input" type="number" min={min} max={1440} required value={value || ''}
      onChange={e => change(Number(e.target.value))} />
  </label>;
}

export function Editor({ plan, update }: { plan: Plan; update: (value: Plan) => void }) {
  const c = plan.content;
  const options = { ...fixedOptions, ...plan.labels };
  const edit = (patch: Partial<Content>) => update({ ...plan, content: { ...c, ...patch } });
  const points = (key: 'equipment' | 'outcomes' | 'materials', label: string) =>
    <TextField multi label={label + ' (satu per baris)'} value={c[key].join('\n')} limit={7000}
      change={value => edit({ [key]: value.split('\n') })} />;
  const activity = (key: 'opening' | 'closing', title: string) => <div className="dp-stack">
    <h3>{title}</h3>
    <Duration value={c[key].minutes} change={minutes => edit({ [key]: { ...c[key], minutes } })} />
    <TextField multi label="Kegiatan (satu per baris)" limit={7000} value={c[key].actions.join('\n')}
      change={value => edit({ [key]: { ...c[key], actions: value.split('\n') } })} />
  </div>;
  const numbered = (key: 'aims' | 'questions' | 'reflection', title: string) => c[key].map((value, i) =>
    <TextField key={key + i} multi label={title + ' ' + (key === 'aims' ? aspects[i] : (i + 1))} value={value}
      change={next => edit({ [key]: c[key].map((item, j) => j === i ? next : item) })} />);
  const total = totalMinutes(c);
  return <>
    <section className="dp-panel">
      <h2 id="dp-focus" tabIndex={-1}>Fokus pembelajaran</h2>
      <p>Pilih setidaknya satu opsi di setiap kelompok.</p>
      {keys(checkLabels).map(key => <fieldset className="dp-options" key={key}>
        <legend>{checkLabels[key]}</legend>
        {options[key].map(item => <label key={item}>
          <input type="checkbox" checked={c[key].includes(item)} onChange={e =>
            edit({ [key]: e.target.checked ? [...c[key], item] : c[key].filter(s => s !== item) })} />
          {item}
        </label>)}
      </fieldset>)}
      {points('equipment', 'Sarana dan prasarana')}
    </section>
    <section className="dp-panel">
      <h2>Tujuan dan manfaat</h2>
      {numbered('aims', 'Tujuan')}
      {points('outcomes', 'Manfaat pembelajaran')}
      <TextField multi label="Pemahaman bermakna" value={c.meaning} change={meaning => edit({ meaning })} />
      {numbered('questions', 'Pertanyaan pemantik')}
    </section>
    <section className="dp-panel">
      <h2>Kegiatan pembelajaran</h2>
      <p role="status" className={total === plan.header.minutes ? '' : 'field-error'}>
        Total kegiatan {total} dari {plan.header.minutes} menit.
      </p>
      {activity('opening', 'Pendahuluan')}
      <h3>Kegiatan inti</h3>
      {c.steps.map((step, index) => {
        const patch = (value: Partial<typeof step>) =>
          edit({ steps: c.steps.map((s, i) => i === index ? { ...s, ...value } : s) });
        return <div className="dp-stack" key={index}>
          <div className="dp-grid">
            <TextField label={'Langkah ' + (index + 1)} value={step.title} change={title => patch({ title })} />
            <Duration value={step.minutes} change={minutes => patch({ minutes })} />
          </div>
          <TextField multi label="Uraian" value={step.description} change={description => patch({ description })} />
          {c.steps.length > 1 && <button type="button" className="btn btn-quiet"
            onClick={() => edit({ steps: c.steps.filter((_, i) => i !== index) })}>
            <Trash2 size={16} aria-hidden /> Hapus langkah {index + 1}
          </button>}
        </div>;
      })}
      {c.steps.length < 10 && <button type="button" className="btn btn-quiet"
        onClick={() => edit({ steps: [...c.steps, { title: '', description: '', minutes: 1 }] })}>
        <Plus size={18} aria-hidden /> Tambah langkah
      </button>}
      {activity('closing', 'Penutup')}
    </section>
    <section className="dp-panel">
      <h2>Rubrik penilaian</h2>
      {c.rubric.map((row, index) => <div className="dp-stack" key={index}>
        <h3>{aspects[index]}</h3>
        <div className="dp-grid">{keys(levels).map(key =>
          <TextField key={key} multi label={levels[key]} value={row[key]}
            change={value => edit({ rubric: c.rubric.map((r, i) => i === index ? { ...r, [key]: value } : r) })} />
        )}</div>
      </div>)}
    </section>
    <section className="dp-panel">
      <h2>Refleksi dan bahan ajar</h2>
      {numbered('reflection', 'Pertanyaan refleksi')}
      {points('materials', 'Materi dan media')}
    </section>
    <section className="dp-panel">
      <h2>Tanda tangan</h2>
      <div className="dp-grid">
        <TextField label="Kota" value={plan.city} change={city => update({ ...plan, city })} />
        <label className="field">Tanggal<input className="input" type="date" required value={plan.date}
          onChange={e => update({ ...plan, date: e.target.value })} /></label>
        <TextField label="Kepala sekolah" value={plan.head} change={head => update({ ...plan, head })} />
        <TextField label="Fasilitator" value={plan.signature} change={signature => update({ ...plan, signature })} />
      </div>
    </section>
  </>;
}
