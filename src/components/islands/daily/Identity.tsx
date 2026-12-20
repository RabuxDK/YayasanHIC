import { useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, CalendarDays, Check, Clock3, GraduationCap, Minus, Plus, RotateCcw } from 'lucide-react';
import { fields, keys, totalMinutes, type Header, type Content } from '../../../../server/src/daily/model';
import { suggestedTimes } from '../../../services/dailyTiming';
import { TextField } from './editor';
import { ConfirmModal } from '../ConfirmModal';

const stages = [
  { title: 'Materi', items: ['subject', 'topic', 'theme'] },
  { title: 'Kelas', items: ['grade', 'year', 'semester', 'author', 'school'] },
  { title: 'Jadwal', items: ['week', 'allocation'] },
] as const;

function complete(header: Header, key: keyof typeof fields) {
  if (key === 'week' && /^(?:\s*\/|.*\/\s*$)/.test(header.week)) return false;
  if (key === 'allocation' && (!Number.isInteger(header.minutes) || header.minutes < 3 || header.minutes > 1440)) return false;
  return Boolean(header[key].trim());
}

export function missingIdentity(header: Header) {
  for (const [index, stage] of stages.entries()) {
    const key = stage.items.find(item => !complete(header, item));
    if (key) return { index, label: fields[key] };
  }
}

interface Props {
  header: Header;
  change: (next: Header) => void;
  subjects: string[];
  recent?: Header;
  logo: string;
  step: number;
  go: (step: number) => void;
  rebalance: () => void;
  content?: Content;
  readOnly: boolean;
  children: ReactNode;
}

function Choices({ label, options, value, select }: {
  label: string; options: string[]; value: string; select: (next: string) => void;
}) {
  return <div className="id-choices" role="group" aria-label={label}>
    {options.map(option => {
      const selected = value === option;
      return <button type="button" key={option} aria-pressed={selected} onClick={() => select(option)}>
        {selected && <Check size={15} aria-hidden />}{option}
      </button>;
    })}
  </div>;
}

function Counter({ label, value, max, set }: {
  label: string; value: number; max: number; set: (value: number) => void;
}) {
  return <div className="field">
    <span>{label}</span>
    <div className="id-counter">
      <button type="button" aria-label={'Kurangi ' + label} disabled={value <= 1} onClick={() => set(value - 1)}>
        <Minus size={17} aria-hidden />
      </button>
      <input aria-label={label} type="number" min={1} max={max} value={value || ''} required
        onChange={event => set(Math.max(0, Math.min(max, Math.trunc(Number(event.target.value)))))} />
      <button type="button" aria-label={'Tambah ' + label} disabled={value >= max} onClick={() => set(value + 1)}>
        <Plus size={17} aria-hidden />
      </button>
    </div>
  </div>;
}

function Schedule({ header, patch, content, rebalance }: Pick<Props, 'header' | 'content' | 'rebalance'> & {
  patch: (changes: Partial<Header>) => void;
}) {
  const weekMatch = header.week.match(/^(\d*)\s*\/\s*(\d*)$/);
  const allocation = header.allocation.match(/^(\d*) JP @(\d*) menit$/);
  const [manual, setManual] = useState(() => !weekMatch || !allocation ||
    Number(allocation[1]) * Number(allocation[2]) !== header.minutes);
  const [confirmJp, setConfirmJp] = useState(false);
  const week = Number(weekMatch?.[1] ?? 1);
  const meeting = Number(weekMatch?.[2] ?? 1);
  const jp = Number(allocation?.[1] ?? 2);
  const length = Number(allocation?.[2] ?? 30);
  const duration = (count: number, minutes: number) => ({
    allocation: (count || '') + ' JP @' + (minutes || '') + ' menit', minutes: count * minutes,
  });
  const schedule = (w: number, m: number) => ({ week: (w || '') + ' / ' + (m || '') });
  const actual = content && totalMinutes(content);
  return <>
    <div className="id-line">
      <h3>Waktu pertemuan</h3>
      <button type="button" className="id-link" onClick={() => {
        if (manual) {
          if (!weekMatch || !allocation) {
            setConfirmJp(true);
            return;
          }
          patch({ ...schedule(week, meeting), ...duration(jp, length) });
        }
        setManual(!manual);
      }}>{manual ? 'Gunakan hitungan JP' : 'Tulis sendiri'}</button>
    </div>
    {confirmJp && <ConfirmModal
      title="Gunakan jadwal JP?"
      message="Bagian yang tidak cocok dengan format JP akan kembali ke nilai awal."
      confirmLabel="Gunakan jadwal JP"
      cancelLabel="Batal"
      onCancel={() => setConfirmJp(false)}
      onConfirm={() => {
        setConfirmJp(false);
        patch({ ...schedule(week, meeting), ...duration(jp, length) });
        setManual(false);
      }}
    />}
    {manual ? <>
      <TextField label={fields.week} value={header.week} hint="17 / 1" change={week => patch({ week })} />
      <TextField label={fields.allocation} value={header.allocation} hint="2 JP @30 menit"
        change={value => {
          const match = value.match(/(\d+)\s*(?:JP|sesi)\s*[@x×]\s*(\d+)/i);
          patch({ allocation: value, minutes: match ? Number(match[1]) * Number(match[2]) : header.minutes });
        }} />
      <label className="field">Total waktu (menit)
        <input type="number" className="input" min={3} max={1440} required value={header.minutes || ''}
          onChange={e => patch({ minutes: Number(e.target.value) })} />
      </label>
    </> : <>
      <div className="id-pair">
        <Counter label="Pekan" value={week} max={99} set={n => patch(schedule(n, meeting))} />
        <Counter label="Pertemuan" value={meeting} max={99} set={n => patch(schedule(week, n))} />
        <Counter label="Jumlah JP" value={jp} max={48} set={n => patch(duration(n, length))} />
        <Counter label="Menit per JP" value={length} max={180} set={n => patch(duration(jp, n))} />
      </div>
      <Choices label="Durasi per JP" value={length + ' menit'} options={['30 menit', '35 menit', '40 menit', '45 menit']}
        select={value => patch(duration(jp, parseInt(value, 10)))} />
    </>}
    <div className="id-total">
      <Clock3 size={20} aria-hidden /> Total waktu
      <output>{header.minutes} menit</output>
    </div>
    {!complete(header, 'allocation') && <p className="field-error" role="alert">Isi alokasi waktu dengan total 3 hingga 1.440 menit.</p>}
    {content && actual !== header.minutes && complete(header, 'allocation') && (
      header.minutes < content.steps.length + 2
        ? <p className="field-error">Sediakan minimal satu menit untuk setiap kegiatan.</p>
        : <div className="id-group">
          <p>Kegiatan saat ini berjumlah {actual} menit. Anda bisa menyesuaikan durasi setiap kegiatan secara proporsional.</p>
          <button className="btn btn-quiet" type="button" onClick={rebalance}>
            Bagi ulang menjadi {header.minutes} menit
          </button>
        </div>
    )}
  </>;
}

function Preview({ header: h, content, logo, readOnly, go }: Pick<Props, 'header' | 'content' | 'logo' | 'readOnly' | 'go'>) {
  const times = content
    ? [content.opening.minutes, content.steps.reduce((sum, s) => sum + s.minutes, 0), content.closing.minutes]
    : suggestedTimes(h.minutes);
  const total = times.reduce((sum, n) => sum + n, 0);
  const rows = [
    { icon: BookOpen, title: h.subject || 'Mata pelajaran', detail: h.theme || 'Tema belum diisi' },
    { icon: GraduationCap, title: h.grade ? 'Kelas ' + h.grade : 'Kelas belum dipilih', detail: [h.year, h.semester].filter(Boolean).join(' · ') },
    { icon: CalendarDays, title: h.week ? (/^\d+\s*\/\s*\d+$/.test(h.week)
      ? 'Pekan ' + h.week.replace(/\s*\/\s*/, ' · Pertemuan ') : h.week) : 'Pekan belum diisi', detail: h.allocation },
  ];
  return <aside className="id-preview" id="id-preview" tabIndex={-1} aria-label="Pratinjau identitas">
    <div className="id-school">
      <img src={logo || '/images/logo-hic-160.png'} alt="" width="44" height="44" />
      <div><strong>{h.school || 'Nama sekolah'}</strong><span>{h.author || 'Penyusun'}</span></div>
    </div>
    <div className="id-paper">
      <div className="id-cover"><span>Daily Plan</span><h3>{h.topic.trim() || 'Topik pembelajaran'}</h3></div>
      {rows.map(({ icon: Icon, title, detail }, i) => <button key={i} type="button" disabled={readOnly}
        className="id-summary" onClick={() => go(i)} aria-label={'Buka ' + stages[i].title + ', ' + title + ', ' + detail}>
        <Icon size={20} aria-hidden />
        <span><strong>{title}</strong><small>{detail}</small></span>
        {!readOnly && <ArrowRight size={16} aria-hidden />}
      </button>)}
    </div>
    {complete(h, 'allocation') && <div className="id-timing">
      <div className="id-line"><strong>{content ? 'Waktu kegiatan' : 'Saran pembagian waktu'}</strong><span>{total} menit</span></div>
      <div className="id-bar" aria-hidden>{times.map((n, i) => <span style={{ flex: n }} key={i} />)}</div>
      <div className="id-legend">{['Pembuka', 'Inti', 'Penutup'].map((label, i) =>
        <span key={label}>{label}<strong>{times[i]} menit</strong></span>)}</div>
      {total !== h.minutes && <p role="alert" className="field-error">Sesuaikan kegiatan dengan alokasi {h.minutes} menit.</p>}
    </div>}
  </aside>;
}

export function Identity(props: Props) {
  const { header, change, step, go, recent, subjects, readOnly, content, children } = props;
  const patch = (changes: Partial<Header>) => change({ ...header, ...changes });
  const input = (key: keyof typeof fields, hint?: string) =>
    <TextField label={fields[key]} value={header[key]} hint={hint} change={next => patch({ [key]: next })} />;
  const filled = keys(fields).filter(key => complete(header, key)).length;
  const [expanded, setExpanded] = useState(false);
  const suggestions = [...new Set([recent?.subject, ...subjects].filter((s): s is string => !!s))];
  if (readOnly) return <Preview {...props} />;
  return <section className="id-workspace" aria-label="Identitas pembelajaran">
    <div className="dp-panel id-panel">
      <div className="id-line">
        <h2>Identitas pembelajaran</h2>
        <span className="id-progress" role="status">{filled} dari 10 terisi</span>
      </div>
      <nav className="id-stages" aria-label="Bagian identitas">
        {stages.map(({ title, items }, index) => {
          const done = items.every(item => complete(header, item));
          return <button type="button" key={title} aria-current={step === index ? 'step' : undefined}
            data-complete={done} onClick={() => go(index)}>
            <span>{done && step !== index ? <Check size={16} aria-label="Lengkap" /> : index + 1}</span>{title}
          </button>;
        })}
      </nav>
      {step === 0 && <>
        {recent && !content && <button type="button" className="id-reuse" onClick={() => {
          const { subject, grade, allocation, minutes } = recent;
          patch({ subject, grade, allocation, minutes });
        }}><RotateCcw size={17} aria-hidden />Pakai pelajaran, kelas dan durasi terakhir</button>}
        <div className="id-group">
          {input('subject', suggestions.length ? 'Pilih atau ketik sendiri' : 'Ketik mata pelajaran')}
          <Choices label="Pilihan mata pelajaran" options={expanded ? suggestions : suggestions.slice(0, 6)}
            value={header.subject} select={subject => patch({ subject })} />
          {suggestions.length > 6 && <button type="button" className="id-link" aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}>{expanded ? 'Tampilkan lebih sedikit' : 'Lihat semua pelajaran'}</button>}
        </div>
        {input('topic', 'Mis. norma dan aturan')}
        {input('theme', 'Mis. lingkungan sekolah')}
      </>}
      {step === 1 && <>
        <div className="id-group">
          {input('grade', 'Contoh, 5 / C')}
          <Choices label="Pilihan kelas dan fase" value={header.grade} select={grade => patch({ grade })}
            options={['1 / A', '2 / A', '3 / B', '4 / B', '5 / C', '6 / C']} />
        </div>
        <div className="id-pair">
          {input('year', '2026/2027')}
          <div className="id-group">
            {input('semester', 'Gasal')}
            <Choices label="Pilihan semester" options={['Gasal', 'Genap']} value={header.semester}
              select={semester => patch({ semester })} />
          </div>
        </div>
        {input('school')}{input('author')}
      </>}
      {step === 2 && <Schedule header={header} patch={patch} content={content} rebalance={props.rebalance} />}
      <div className="id-footer">
        {step > 0 && <button className="id-link" type="button" onClick={() => go(step - 1)}>
          <ArrowLeft size={17} aria-hidden /> Kembali</button>}
        <button type="button" className="id-link id-jump" onClick={() => {
          const preview = document.getElementById('id-preview');
          preview?.focus({ preventScroll: true });
          preview?.scrollIntoView({ block: 'start', behavior: 'instant' });
        }}>Pratinjau</button>
        {step < 2 ? <button type="button" className="btn btn-solid" onClick={event => {
          const invalid = event.currentTarget.closest('.id-panel')?.querySelector<HTMLInputElement>('input:invalid');
          if (invalid) invalid.reportValidity();
          else go(step + 1);
        }}>
          Lanjut ke {stages[step + 1].title.toLowerCase()}<ArrowRight size={18} aria-hidden />
        </button> : children}
      </div>
    </div>
    <Preview {...props} />
  </section>;
}
