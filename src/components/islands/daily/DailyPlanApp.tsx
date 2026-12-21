import { useEffect, useState } from 'react';
import { CalendarDays, Download, Eye, History, Layers, LogOut, Settings2 } from 'lucide-react';
import { apiFetch, logoutRapot } from '../../../services/rapotApi';
import { redistribute } from '../../../services/dailyTiming';
import type { RapotUser } from '../../../types/rapot';
import { checkLabels, keys, totalMinutes, type Header, type Plan, type Settings } from '../../../../server/src/daily/model';
import { blankPlan, Editor } from './editor';
import { Identity, missingIdentity } from './Identity';
import { Admin, type Usage } from './Admin';
import { PdfPreviewModal } from './PdfPreviewModal';
import { GenerateProgress } from './GenerateProgress';
import { ConfirmModal, type ConfirmDialogOptions } from '../ConfirmModal';

type RecordRow = { id: string; ownerId: string; plan: Plan };
interface Workspace {
  user: RapotUser;
  config: Settings;
  aiReady: boolean;
  subjectNames?: string[];
  term?: { year: string; semester: number };
  balance: number;
  history: { id: string; owner: string; ownerId: string; header: Header; createdAt: string }[];
  usage: Usage[];
}
const tabs = { create: 'Buat Daily Plan', history: 'Riwayat', settings: 'Pengaturan' };
type Tab = keyof typeof tabs;
const icons = { create: CalendarDays, history: History, settings: Settings2 };
const base = '/daily-plan/';
const fetchWorkspace = () => apiFetch<Workspace>(base);
const getPlan = (id: string) => apiFetch<RecordRow>(base + 'plans/' + id);
const newHeader = (data: Workspace): Header => ({
  author: data.user.fullName, school: data.config.school, subject: '', topic: '',
  grade: '', week: '1 / 1', allocation: '2 JP @30 menit', year: data.term?.year ?? '',
  semester: data.term ? (data.term.semester === 1 ? 'Gasal' : 'Genap') : '', theme: '', minutes: 60,
});

export function DailyPlanApp() {
  const [data, setData] = useState<Workspace>();
  const [tab, setTab] = useState<Tab>('create');
  const [header, setHeader] = useState<Header>();
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<RecordRow>();
  const [dirty, setDirty] = useState(false);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState('');
  const [generating, setGenerating] = useState<'idle' | 'running' | 'done'>('idle');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [preview, setPreview] = useState<{ plan: Plan; subtitle?: string } | null>(null);
  const [confirmState, setConfirmState] = useState<(ConfirmDialogOptions & { onConfirm: () => void }) | null>(null);

  useEffect(() => {
    let active = true;
    fetchWorkspace().then(result => {
      if (!active) return;
      setData(result);
      setHeader(newHeader(result));
    }).catch(err => { if (active) setError(err.message); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = true; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  if (!data || !header) return <main id="konten" className="rapot-content">
    {error ? <div role="alert" className="state-box">{error}<button className="btn btn-quiet"
      onClick={() => location.reload()}>Coba lagi</button></div> : <p role="status">Memuat Daily Plan...</p>}
  </main>;

  const { user, balance, config, aiReady } = data;
  const teacherOwns = !draft || draft.ownerId === user.id;
  const isAdmin = user.role === 'admin';
  const matches = data.history.filter(({ header: h, owner }) =>
    [h.subject, h.topic, h.grade, h.week, owner].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  const current = draft ? { ...draft.plan, header } : undefined;
  const top = () => window.scrollTo({ top: 0, behavior: 'instant' });
  const recent = data.history.find(row => row.ownerId === user.id)?.header;

  function askConfirm(options: ConfirmDialogOptions, onConfirm: () => void) {
    setConfirmState({ ...options, onConfirm });
  }

  function confirmLeave(proceed: () => void) {
    if (!dirty) {
      proceed();
      return;
    }
    askConfirm({
      title: 'Tinggalkan perubahan yang belum disimpan?',
      message: 'Perubahan yang belum disimpan akan hilang jika Anda meninggalkan halaman ini.',
      confirmLabel: 'Tinggalkan',
      cancelLabel: 'Tetap di sini',
      tone: 'danger',
    }, proceed);
  }

  function go(next: number) {
    setStep(next);
    setError('');
    requestAnimationFrame(() => {
      const panel = document.querySelector<HTMLElement>('.id-panel');
      panel?.querySelector<HTMLElement>('[aria-current="step"]')?.focus({ preventScroll: true });
      panel?.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
  }

  function validIdentity() {
    if (!header) return false;
    const missing = missingIdentity(header);
    if (!missing) return true;
    go(missing.index);
    setError('Periksa isian ' + missing.label + '.');
    return false;
  }

  function changeTab(next: Tab) {
    if (!data) return;
    confirmLeave(() => {
      setError(''); setMessage(''); setDirty(false);
      setDraft(undefined); setHeader(newHeader(data)); setStep(0); setTab(next);
      top();
    });
  }

  async function run(label: string, work: () => Promise<void>) {
    if (busy) return;
    setBusy(label); setError(''); setMessage('');
    try {
      await work();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Permintaan gagal. Coba lagi.');
    } finally {
      setBusy('');
    }
  }

  function open(row: RecordRow) {
    setTab('create'); setDraft(row); setHeader(row.plan.header); setDirty(false); setStep(0);
    top();
  }

  async function download(plan: Plan) {
    const { downloadPlan } = await import('../../../services/dailyPdf');
    await downloadPlan(plan, config);
  }

  async function executeGenerate() {
    if (!balance || !aiReady || !header || !validIdentity()) return;
    setGenerating('running');
    try {
      await run('AI sedang menyusun kegiatan dan rubrik.', async () => {
        const row = await apiFetch<RecordRow>(base + 'generate', { method: 'POST', body: JSON.stringify(header) })
          .catch(async err => {
            const latest = await fetchWorkspace().catch(() => null);
            if (latest) setData(latest);
            throw err;
          });
        setGenerating('done');
        await new Promise(resolve => window.setTimeout(resolve, 300));
        open(row);
        setPreview({
          plan: row.plan,
          subtitle: 'Hasil AI tersimpan di riwayat. Periksa pratinjau sebelum mengunduh atau tutup untuk mengedit.',
        });
        setMessage('Hasil AI tersimpan di riwayat. Periksa isi dan waktu sebelum mengunduh.');
        setData(await fetchWorkspace());
      });
    } finally {
      setGenerating('idle');
    }
  }

  function generate() {
    if (!balance || !aiReady || !header || !validIdentity()) return;
    if (draft) {
      askConfirm({
        title: 'Susun ulang Daily Plan?',
        message: 'Buat versi baru dengan 1 kuota AI? Versi tersimpan tetap ada, tetapi perubahan yang belum disimpan akan hilang.',
        confirmLabel: 'Susun ulang',
        cancelLabel: 'Batal',
      }, () => { void executeGenerate(); });
      return;
    }
    void executeGenerate();
  }

  async function save(pdf: boolean) {
    if (!current || !draft || !validIdentity()) return;
    const { labels, ...plan } = current;
    const missing = keys(checkLabels).find(key => !plan.content[key].length);
    if (missing) { setError('Pilih minimal satu opsi pada ' + checkLabels[missing] + '.'); return; }
    if (totalMinutes(plan.content) !== plan.header.minutes) {
      setError('Sesuaikan total kegiatan menjadi ' + plan.header.minutes + ' menit.'); return;
    }
    await run(pdf ? 'Menyiapkan PDF...' : 'Menyimpan...', async () => {
      const saved = await apiFetch<RecordRow>(base + 'save', {
        method: 'POST', body: JSON.stringify({ id: draft.id || undefined, plan }),
      });
      setDraft(saved); setHeader(saved.plan.header); setDirty(false);
      setMessage('Daily Plan tersimpan.');
      if (pdf) await download(saved.plan);
      setData(await fetchWorkspace());
    });
  }

  return <div className="rapot-shell dp-shell">
    <div className="rapot-layout">
      <aside className="rapot-sidebar dp-sidebar">
        <div className="rapot-sidebar-top">
          <div className="rapot-sidebar-brand">
            <img src={config.logo || '/images/logo-hic-160.png'} alt="" />
            <div className="rapot-sidebar-brand-text"><strong>Daily Plan</strong><span>{config.school}</span></div>
          </div>
          <nav className="rapot-sidenav" aria-label="Menu Daily Plan">
            <a href="/login" className="rapot-nav-btn" onClick={event => {
              if (!dirty) return;
              event.preventDefault();
              confirmLeave(() => {
                setDirty(false);
                location.assign('/login');
              });
            }}><Layers size={18} aria-hidden />Pilih portal</a>
            {keys(tabs).filter(key => key !== 'settings' || isAdmin).map(key => {
              const Icon = icons[key];
              return <button key={key} className="rapot-nav-btn" aria-current={key === tab ? 'page' : undefined}
                disabled={!!busy} onClick={() => changeTab(key)}><Icon size={18} aria-hidden />{tabs[key]}</button>;
            })}
          </nav>
        </div>
        <button className="rapot-nav-btn" disabled={!!busy} onClick={() => {
          confirmLeave(() => {
            setDirty(false);
            void run('Keluar...', async () => {
              await logoutRapot();
              location.replace('/login');
            });
          });
        }}><LogOut size={18} aria-hidden />Keluar</button>
      </aside>
      <main className="rapot-content dp-stack" id="konten">
        <div className="dp-row">
          <div><p>{user.fullName} · {isAdmin ? 'Kepala sekolah' : 'Fasilitator'}</p>
            <h1>{tab === 'create' && draft ? (teacherOwns ? 'Edit Daily Plan' : 'Lihat Daily Plan') : tabs[tab]}</h1>
          </div>
          <strong>Kuota AI tersisa {balance} kali</strong>
        </div>
        {generating !== 'idle'
          ? <GenerateProgress done={generating === 'done'} />
          : (busy || error || message) && <div className="form-status dp-status" role={error ? 'alert' : 'status'}
              data-tone={error ? 'error' : 'note'}>{error || busy || message}</div>}
        <fieldset className="dp-stack" disabled={!!busy}>
          {tab === 'create' && <form className="dp-stack" onSubmit={event => {
            event.preventDefault();
            if (!draft && step < 2) go(step + 1);
            else if (!draft) void generate();
            else void save((event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'pdf');
          }}>
            {teacherOwns && ((!aiReady && step === 2) || balance === 0) && <p className="form-status" data-tone="note">
              {!balance ? 'Kuota AI habis. Hubungi pengembang untuk menambah kuota.' : 'AI belum aktif di server.'}
              {' '}Anda tetap bisa mengisi manual dan mengunduh PDF.
            </p>}
            <fieldset disabled={!teacherOwns} className="dp-stack">
              <Identity header={header} logo={config.logo} subjects={data.subjectNames ?? []} recent={recent}
                step={step} go={go} readOnly={!teacherOwns} content={current?.content}
                rebalance={() => {
                  if (!current || !draft || !teacherOwns) return;
                  const content = redistribute(current.content, current.header.minutes);
                  setDraft({ ...draft, plan: { ...current, content } });
                  setDirty(true); setError(''); setMessage('Durasi kegiatan sudah disesuaikan. Simpan untuk menerapkan perubahan.');
                }}
                change={next => { setHeader(next); setDirty(true); setMessage(''); setError(''); }}>
                {!draft && <>
                  <button type="button" className={aiReady && balance ? 'btn btn-quiet' : 'btn btn-solid'} onClick={event => {
                    if (!validIdentity() || !event.currentTarget.form?.reportValidity()) return;
                    setDraft({ id: '', ownerId: user.id, plan: blankPlan(header, config) });
                    setDirty(true);
                    requestAnimationFrame(() => {
                      const section = document.getElementById('dp-focus');
                      section?.focus({ preventScroll: true });
                      section?.scrollIntoView({ block: 'start', behavior: 'instant' });
                    });
                  }}>Isi manual</button>
                  <button className="btn btn-solid" disabled={!aiReady || !balance}>Susun dengan AI (1 kuota)</button>
                </>}
              </Identity>
              {current && draft && <Editor plan={current} update={plan => {
                setDraft({ ...draft, plan }); setDirty(true); setMessage(''); setError('');
              }} />}
            </fieldset>
            {draft && <div className="dp-actions dp-controls">
              {teacherOwns ? <>
                <button className="btn btn-solid">Simpan</button>
                <button type="button" className="btn btn-quiet"
                  onClick={() => current && setPreview({ plan: current })}>
                  <Eye size={18} aria-hidden />Pratinjau PDF
                </button>
                <button className="btn btn-quiet" value="pdf"><Download size={18} aria-hidden />Simpan dan unduh PDF</button>
                <button type="button" disabled={!balance || !aiReady} className="btn btn-quiet"
                  onClick={() => generate()}>Susun ulang (1 kuota)</button>
              </> : <>
                <button type="button" className="btn btn-quiet"
                  onClick={() => setPreview({ plan: draft.plan })}>
                  <Eye size={18} aria-hidden />Pratinjau PDF
                </button>
                <button type="button" className="btn btn-solid"
                  onClick={() => run('Menyiapkan PDF...', () => download(draft.plan))}>Unduh PDF</button>
              </>}
            </div>}
          </form>}
          {tab === 'history' && <section className="dp-panel">
            <label className="field">Cari topik, mata pelajaran, kelas, atau pekan
              <input type="search" className="input" value={query} onChange={e => setQuery(e.target.value)} />
            </label>
            {!matches.length && <p>{query ? 'Tidak ada rencana yang cocok.' : 'Belum ada Daily Plan tersimpan.'}</p>}
            {matches.map(({ id, header: h, createdAt, owner, ownerId }) => <article className="dp-row" key={id}>
              <div><h2>{h.topic}</h2>
                <p>{h.subject} · Kelas {h.grade} · Week {h.week}</p>
                <p>{owner} · {new Date(createdAt).toLocaleDateString('id-ID', { dateStyle: 'long' })}</p>
              </div>
              <div className="dp-actions">
                <button className="btn btn-quiet" onClick={() => run('Membuka...', async () => open(await getPlan(id)))}>Buka</button>
                <button className="btn btn-quiet" onClick={() => run('Membuka pratinjau...', async () =>
                  setPreview({ plan: (await getPlan(id)).plan }))}>Pratinjau PDF</button>
                <button className="btn btn-quiet" onClick={() => run('Menyiapkan PDF...', async () =>
                  download((await getPlan(id)).plan))}>Unduh PDF</button>
                {user.id === ownerId && <button className="btn btn-quiet" onClick={() => {
                  askConfirm({
                    title: 'Hapus Daily Plan?',
                    message: 'Hapus Daily Plan "' + h.topic + '" dari riwayat? Tindakan ini tidak dapat dibatalkan.',
                    confirmLabel: 'Hapus',
                    cancelLabel: 'Batal',
                    tone: 'danger',
                  }, () => {
                    void run('Menghapus...', async () => {
                      await apiFetch(base + 'plans/' + id, { method: 'DELETE' });
                      setData(await fetchWorkspace()); setMessage('Daily Plan dihapus.');
                    });
                  });
                }}>Hapus</button>}
              </div>
            </article>)}
          </section>}
          {tab === 'settings' && isAdmin && <Admin config={config} usage={data.usage} balance={balance}
            changed={() => { setDirty(true); setMessage(''); }}
            submit={body => run('Menyimpan...', async () => {
              await apiFetch(base + 'settings', { method: 'PUT', body: JSON.stringify(body) });
              setDirty(false);
              setData(await fetchWorkspace());
              setMessage('Pengaturan disimpan.');
            })} />}
        </fieldset>
      </main>
    </div>
    {preview && <PdfPreviewModal plan={preview.plan} settings={config} subtitle={preview.subtitle}
      onClose={() => setPreview(null)} />}
    {confirmState && <ConfirmModal
      title={confirmState.title}
      message={confirmState.message}
      confirmLabel={confirmState.confirmLabel}
      cancelLabel={confirmState.cancelLabel}
      tone={confirmState.tone}
      onCancel={() => setConfirmState(null)}
      onConfirm={() => {
        const action = confirmState.onConfirm;
        setConfirmState(null);
        action();
      }}
    />}
  </div>;
}
