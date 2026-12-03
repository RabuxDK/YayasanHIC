import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import type {
  AcademicTerm,
  ClassRoom,
  InstitutionSettings,
  RapotBootstrapPayload,
  ReportCardData,
  StudentRecord,
  SubjectMaster,
  UserRole,
} from '../../../types/rapot';
import {
  bulkImportStudents,
  changeOwnPassword,
  deleteStudent,
  deleteSubjectMaster,
  fetchBootstrap,
  logoutRapot,
  saveAcademicTerm,
  saveReportCard,
  saveSettings,
  saveSubjectMaster,
  saveTemplates,
  saveUserAccount,
  upsertClassRoom,
  upsertStudent,
} from '../../../services/rapotApi';
import { RapotDashboard } from './RapotDashboard';
import { RapotWorkbench } from './RapotWorkbench';
import { StudentsManager } from './StudentsManager';
import { TemplateManager } from './TemplateManager';
import { SettingsManager } from './SettingsManager';
import { RapotPrintSheet, type PrintableReportEntry } from './RapotPrintSheet';
import { PrintBatchModal, type BatchPrintPreset } from './PrintBatchModal';

type AppTab = 'dashboard' | 'workbench' | 'students' | 'templates' | 'settings';

const TAB_TITLES: Record<AppTab, string> = {
  dashboard: 'Dashboard',
  workbench: 'Penilaian dan cetak',
  students: 'Santri dan kelas',
  templates: 'Template deskripsi',
  settings: 'Kop dan pengaturan',
};

function NavIcon({ kind }: { kind: AppTab }) {
  switch (kind) {
    case 'dashboard':
      return (
        <svg className="rapot-nav-icon" width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
          <rect x="2.5" y="2.5" width="6" height="6" rx="1.2" fill="none" stroke="currentColor" strokeWidth="1.7" />
          <rect x="11.5" y="2.5" width="6" height="6" rx="1.2" fill="none" stroke="currentColor" strokeWidth="1.7" />
          <rect x="2.5" y="11.5" width="6" height="6" rx="1.2" fill="none" stroke="currentColor" strokeWidth="1.7" />
          <rect x="11.5" y="11.5" width="6" height="6" rx="1.2" fill="none" stroke="currentColor" strokeWidth="1.7" />
        </svg>
      );
    case 'workbench':
      return (
        <svg className="rapot-nav-icon" width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
          <path
            d="M4.5 2.5h8l3 3v12h-11v-15Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path d="M7.5 9.5h5M7.5 13h5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
      );
    case 'students':
      return (
        <svg className="rapot-nav-icon" width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
          <circle cx="8" cy="6.5" r="2.8" fill="none" stroke="currentColor" strokeWidth="1.7" />
          <path
            d="M3 16.5c.6-2.8 2.4-4.2 5-4.2s4.4 1.4 5 4.2"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <path
            d="M14 9.5c1.7.4 2.8 1.6 3.2 3.8"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'templates':
      return (
        <svg className="rapot-nav-icon" width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
          <rect x="3" y="3" width="14" height="14" rx="2" fill="none" stroke="currentColor" strokeWidth="1.7" />
          <path d="M6.5 7.5h7M6.5 10.5h7M6.5 13.5h4.5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
      );
    case 'settings':
      return (
        <svg className="rapot-nav-icon" width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
          <circle cx="10" cy="10" r="2.7" fill="none" stroke="currentColor" strokeWidth="1.7" />
          <path
            d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M15.3 4.7l-1.4 1.4M6.1 13.9l-1.4 1.4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
      );
  }
}

export function RapotApp() {
  const [data, setData] = useState<RapotBootstrapPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<AppTab>('dashboard');
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeTermId, setActiveTermId] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [selectedClassFilter, setSelectedClassFilter] = useState('all');
  const [toast, setToast] = useState<{ tone: 'ok' | 'error' | 'note'; text: string } | null>(null);
  const [printJob, setPrintJob] = useState<{
    entries: PrintableReportEntry[];
    term: AcademicTerm;
  } | null>(null);
  const [batchPrintPreset, setBatchPrintPreset] = useState<BatchPrintPreset | null>(null);
  const [pwdModalOpen, setPwdModalOpen] = useState(false);
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [showPwdFields, setShowPwdFields] = useState(false);
  const [pwdError, setPwdError] = useState('');
  const [pwdSaving, setPwdSaving] = useState(false);

  const showToast = useCallback((tone: 'ok' | 'error' | 'note', text: string) => {
    setToast({ tone, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(id);
  }, [toast]);

  useEffect(() => {
    if (!menuOpen && !pwdModalOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      if (pwdModalOpen) setPwdModalOpen(false);
      else if (menuOpen) setMenuOpen(false);
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [menuOpen, pwdModalOpen]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const payload = await fetchBootstrap();
      setData(payload);
      const currentTerm = payload.terms.find((t) => t.isActive) ?? payload.terms[0];
      if (currentTerm) setActiveTermId((prev) => prev || currentTerm.id);
      if (payload.students[0]) setSelectedStudentId((prev) => prev || payload.students[0].id);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal memuat data portal rapot.';
      if (/sesi|401|masuk/i.test(message)) {
        window.location.replace('/login');
        return;
      }
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!printJob) return;
    const handleAfterPrint = () => {
      setPrintJob(null);
    };
    window.addEventListener('afterprint', handleAfterPrint);
    const timer = window.setTimeout(() => {
      window.print();
    }, 80);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('afterprint', handleAfterPrint);
    };
  }, [printJob]);

  const activeTerm = useMemo<AcademicTerm | null>(() => {
    if (!data) return null;
    return data.terms.find((t) => t.id === activeTermId) ?? data.terms[0] ?? null;
  }, [data, activeTermId]);

  function selectTab(nextTab: AppTab) {
    setTab(nextTab);
    setMenuOpen(false);
  }

  async function handleLogout() {
    await logoutRapot();
    window.location.replace('/login');
  }

  function openChangePassword() {
    setCurrentPwd('');
    setNewPwd('');
    setConfirmPwd('');
    setShowPwdFields(false);
    setPwdError('');
    setMenuOpen(false);
    setPwdModalOpen(true);
  }

  async function handleChangePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPwdError('');
    if (!currentPwd || !newPwd || !confirmPwd) {
      setPwdError('Semua kolom kata sandi wajib diisi.');
      return;
    }
    if (newPwd.length < 6) {
      setPwdError('Kata sandi baru minimal 6 karakter.');
      return;
    }
    if (newPwd !== confirmPwd) {
      setPwdError('Konfirmasi kata sandi baru tidak cocok.');
      return;
    }
    if (newPwd === currentPwd) {
      setPwdError('Kata sandi baru tidak boleh sama dengan kata sandi saat ini.');
      return;
    }

    setPwdSaving(true);
    try {
      await changeOwnPassword(currentPwd, newPwd);
      setPwdModalOpen(false);
      showToast('ok', 'Kata sandi berhasil diperbarui.');
    } catch (err) {
      setPwdError(err instanceof Error ? err.message : 'Gagal memperbarui kata sandi.');
    } finally {
      setPwdSaving(false);
    }
  }

  async function handleSaveReport(report: ReportCardData) {
    const saved = await saveReportCard(report);
    setData((prev) => {
      if (!prev) return prev;
      const idx = prev.reports.findIndex(
        (r) => r.studentId === saved.studentId && r.termId === saved.termId,
      );
      const nextReports = [...prev.reports];
      if (idx >= 0) nextReports[idx] = saved;
      else nextReports.push(saved);
      return { ...prev, reports: nextReports };
    });
    showToast(
      'ok',
      saved.status === 'final'
        ? 'Rapot disimpan dan ditandai siap cetak.'
        : 'Draft rapot berhasil disimpan.',
    );
  }

  async function handleUpsertStudent(payload: Omit<StudentRecord, 'id'> & { id?: string }) {
    const saved = await upsertStudent(payload);
    setData((prev) => {
      if (!prev) return prev;
      const idx = prev.students.findIndex((s) => s.id === saved.id);
      const nextStudents = [...prev.students];
      if (idx >= 0) nextStudents[idx] = saved;
      else nextStudents.push(saved);
      return { ...prev, students: nextStudents };
    });
    showToast('ok', `Data santri ${saved.fullName} tersimpan.`);
  }

  async function handleDeleteStudent(studentId: string) {
    await deleteStudent(studentId);
    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        students: prev.students.filter((s) => s.id !== studentId),
        reports: prev.reports.filter((r) => r.studentId !== studentId),
      };
    });
    showToast('note', 'Data santri dihapus.');
  }

  async function handleBulkImport(
    items: { nis: string; fullName: string; classId: string; defaultJilid: string }[],
  ): Promise<number> {
    const created = await bulkImportStudents(items);
    if (created.length > 0) {
      setData((prev) => (prev ? { ...prev, students: [...prev.students, ...created] } : prev));
      showToast('ok', `${created.length} santri berhasil diimpor.`);
    }
    return created.length;
  }

  async function handleUpsertClass(payload: Omit<ClassRoom, 'id'> & { id?: string }) {
    const saved = await upsertClassRoom(payload);
    setData((prev) => {
      if (!prev) return prev;
      const idx = prev.classes.findIndex((c) => c.id === saved.id);
      const nextClasses = [...prev.classes];
      if (idx >= 0) nextClasses[idx] = saved;
      else nextClasses.push(saved);
      return { ...prev, classes: nextClasses };
    });
    showToast('ok', `Kelas ${saved.name} tersimpan.`);
  }

  async function handleSaveSettings(
    nextSettings: InstitutionSettings,
    toastMessage = 'Pengaturan kop dan kepala lembaga tersimpan.',
  ) {
    const saved = await saveSettings(nextSettings);
    setData((prev) => (prev ? { ...prev, settings: saved } : prev));
    showToast('ok', toastMessage);
  }

  async function handleSaveTemplates(params: {
    settings: InstitutionSettings;
    subjects: SubjectMaster[];
  }) {
    const saved = await saveTemplates(params);
    setData((prev) =>
      prev ? { ...prev, settings: saved.settings, subjects: saved.subjects } : prev,
    );
    showToast('ok', 'Seluruh template deskripsi berhasil disimpan.');
  }

  async function handleSaveTerm(payload: Omit<AcademicTerm, 'id'> & { id?: string }) {
    const terms = await saveAcademicTerm(payload);
    setData((prev) => (prev ? { ...prev, terms } : prev));
    const active = terms.find((t) => t.isActive);
    if (active) setActiveTermId(active.id);
    showToast('ok', 'Data semester diperbarui.');
  }

  async function handleSaveSubject(payload: Omit<SubjectMaster, 'id'> & { id?: string }) {
    const subjects = await saveSubjectMaster(payload);
    setData((prev) => (prev ? { ...prev, subjects } : prev));
    showToast('ok', payload.id ? 'Muatan pelajaran diperbarui.' : 'Muatan pelajaran baru ditambahkan.');
  }

  async function handleDeleteSubject(subjectId: string) {
    try {
      const subjects = await deleteSubjectMaster(subjectId);
      setData((prev) => (prev ? { ...prev, subjects } : prev));
      showToast('note', 'Muatan pelajaran dihapus.');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Gagal menghapus muatan pelajaran.',
      );
    }
  }

  async function handleSaveUser(payload: {
    id?: string;
    username: string;
    fullName: string;
    role: UserRole;
    password?: string;
    isActive: boolean;
  }) {
    const users = await saveUserAccount(payload);
    setData((prev) => (prev ? { ...prev, users } : prev));
    showToast('ok', 'Akun pengguna tersimpan.');
  }

  if (loading) {
    return (
      <div className="rapot-shell">
        <div className="rapot-content">
          <div className="state-box" role="status" aria-live="polite">
            <h1>Memuat portal rapot...</h1>
            <p>Sedang menyiapkan data semester, kelas, dan daftar santri.</p>
          </div>
        </div>
      </div>
    );
  }

  if (error || !data || !activeTerm) {
    return (
      <div className="rapot-shell">
        <div className="rapot-content">
          <div className="state-box" role="alert">
            <h1>Portal rapot belum dapat dimuat</h1>
            <p>{error || 'Data semester aktif tidak tersedia.'}</p>
            <div className="mgr-actions">
              <button
                type="button"
                className="btn rapot-btn-primary rapot-btn-sm"
                onClick={() => void loadData()}
              >
                Coba muat ulang
              </button>
              <a className="btn btn-quiet rapot-btn-sm" href="/login">
                Kembali ke halaman masuk
              </a>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const navItems: { id: AppTab; label: string }[] = [
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'workbench', label: 'Penilaian dan cetak' },
    { id: 'students', label: 'Santri dan kelas' },
    { id: 'templates', label: 'Template deskripsi' },
    ...(data.user.role === 'admin'
      ? [{ id: 'settings' as const, label: 'Kop dan pengaturan' }]
      : []),
  ];

  return (
    <div className="rapot-shell">
      <div className="rapot-layout rapot-no-print">
        {menuOpen && (
          <div
            className="rapot-drawer-backdrop"
            aria-hidden="true"
            onClick={() => setMenuOpen(false)}
          />
        )}

        <aside
          id="rapot-sidemenu"
          className="rapot-sidebar"
          data-open={menuOpen ? 'true' : undefined}
          aria-label="Navigasi samping portal rapot"
        >
          <div className="rapot-sidebar-top">
            <div className="rapot-sidebar-brandrow">
              <a className="rapot-brand" href="/">
                <img src={data.settings.logoUrl} width="38" height="38" alt="" />
                <div>
                  <span className="rapot-brand-title">Rapot Santri HIC</span>
                  <span className="rapot-brand-sub">Portal internal lembaga</span>
                </div>
              </a>
              <button
                type="button"
                className="wb-inline-btn rapot-sidebar-close"
                aria-label="Tutup menu samping"
                onClick={() => setMenuOpen(false)}
              >
                Tutup
              </button>
            </div>

            <div className="field">
              <label htmlFor="sidebar-term">Semester aktif</label>
              <select
                id="sidebar-term"
                className="input rapot-sidebar-select"
                value={activeTerm.id}
                onChange={(e) => setActiveTermId(e.target.value)}
              >
                {data.terms.map((term) => (
                  <option key={term.id} value={term.id}>
                    Sem {term.semester} ({term.academicYear})
                  </option>
                ))}
              </select>
            </div>

            <nav className="rapot-sidenav" aria-label="Menu portal rapot">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="rapot-nav-btn"
                  aria-current={tab === item.id ? 'page' : undefined}
                  onClick={() => selectTab(item.id)}
                >
                  <NavIcon kind={item.id} />
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>
          </div>

          <div className="rapot-sidebar-foot">
            <div className="rapot-sidebar-user">
              <strong>{data.user.fullName}</strong>
              <span>{data.user.role === 'admin' ? 'Admin lembaga' : 'Guru kelas'}</span>
            </div>
            <div className="rapot-foot-actions">
              <button
                type="button"
                className="rapot-icon-btn"
                aria-label="Ganti kata sandi"
                title="Ganti kata sandi"
                onClick={openChangePassword}
              >
                <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
                  <circle
                    cx="7.2"
                    cy="10"
                    r="3.3"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                  />
                  <path
                    d="M10.5 10H17M14.5 10v2.5M17 10v2"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
              <button
                type="button"
                className="rapot-logout-btn"
                aria-label="Keluar dari portal"
                title="Keluar"
                onClick={() => void handleLogout()}
              >
                <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
                  <path
                    d="M8 3.5H4.8A1.3 1.3 0 0 0 3.5 4.8v10.4a1.3 1.3 0 0 0 1.3 1.3H8"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M12.5 6.5 16 10l-3.5 3.5M15.8 10H8"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </div>
          </div>
        </aside>

        <div className="rapot-main-col">
          <header className="rapot-mobilebar">
            <button
              type="button"
              className="nav-toggle rapot-menu-trigger"
              aria-expanded={menuOpen}
              aria-controls="rapot-sidemenu"
              onClick={() => setMenuOpen((prev) => !prev)}
            >
              <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
                <path
                  d="M3 5h14M3 10h14M3 15h14"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </svg>
              <span>Menu</span>
            </button>
            <span className="rapot-mobilebar-title">{TAB_TITLES[tab]}</span>
            <span className="rapot-mobilebar-term">
              Sem {activeTerm.semester} ({activeTerm.academicYear})
            </span>
          </header>

          <main id="konten" className="rapot-content">
            {tab === 'dashboard' && (
              <RapotDashboard
                user={data.user}
                settings={data.settings}
                term={activeTerm}
                users={data.users}
                classes={data.classes}
                students={data.students}
                subjects={data.subjects}
                reports={data.reports}
                onOpenWorkbench={(opts) => {
                  if (opts?.studentId) setSelectedStudentId(opts.studentId);
                  if (opts?.classId) setSelectedClassFilter(opts.classId);
                  else setSelectedClassFilter('all');
                  selectTab('workbench');
                }}
                onOpenStudents={() => selectTab('students')}
                onOpenSettings={() => selectTab('settings')}
                onOpenBatchPrint={(preset) => setBatchPrintPreset(preset ?? {})}
              />
            )}

            {tab === 'workbench' && (
              <RapotWorkbench
                user={data.user}
                settings={data.settings}
                term={activeTerm}
                users={data.users}
                classes={data.classes}
                students={data.students}
                subjects={data.subjects}
                reports={data.reports}
                initialStudentId={selectedStudentId}
                initialClassFilter={selectedClassFilter}
                onSelectStudentId={setSelectedStudentId}
                onSaveReport={handleSaveReport}
                onPrintEntries={(entries) => setPrintJob({ entries, term: activeTerm })}
                onOpenBatchPrint={(preset) => setBatchPrintPreset(preset ?? {})}
                onOpenStudentsTab={() => selectTab('students')}
              />
            )}

            {tab === 'students' && (
              <StudentsManager
                user={data.user}
                settings={data.settings}
                term={activeTerm}
                terms={data.terms}
                users={data.users}
                classes={data.classes}
                students={data.students}
                reports={data.reports}
                onUpsertStudent={handleUpsertStudent}
                onDeleteStudent={handleDeleteStudent}
                onBulkImport={handleBulkImport}
                onUpsertClass={handleUpsertClass}
                onOpenStudentReport={(studentId, targetTermId) => {
                  if (targetTermId) setActiveTermId(targetTermId);
                  setSelectedStudentId(studentId);
                  setSelectedClassFilter('all');
                  selectTab('workbench');
                }}
                onPrintArchiveReport={(entry, docTerm) =>
                  setPrintJob({ entries: [entry], term: docTerm })
                }
                onOpenBatchPrint={(preset) => setBatchPrintPreset(preset ?? {})}
              />
            )}

            {tab === 'templates' && (
              <TemplateManager
                settings={data.settings}
                subjects={data.subjects}
                sampleStudentName={data.students[0]?.fullName || 'Rasya Hafidz Aurino'}
                onSaveTemplates={handleSaveTemplates}
              />
            )}

            {tab === 'settings' && data.user.role === 'admin' && (
              <SettingsManager
                settings={data.settings}
                terms={data.terms}
                subjects={data.subjects}
                users={data.users}
                onSaveSettings={handleSaveSettings}
                onSaveTerm={handleSaveTerm}
                onSaveSubject={handleSaveSubject}
                onDeleteSubject={handleDeleteSubject}
                onSaveUser={handleSaveUser}
              />
            )}
          </main>
        </div>
      </div>

      {/* Kontainer cetak khusus A4 (hanya muncul saat window.print) */}
      {printJob && (
        <div className="rapot-print-only" aria-hidden="true">
          <RapotPrintSheet
            entries={printJob.entries}
            settings={data.settings}
            term={printJob.term}
          />
        </div>
      )}

      {batchPrintPreset && (
        <PrintBatchModal
          user={data.user}
          settings={data.settings}
          term={activeTerm}
          users={data.users}
          classes={data.classes}
          students={data.students}
          subjects={data.subjects}
          reports={data.reports}
          preset={batchPrintPreset}
          onClose={() => setBatchPrintPreset(null)}
          onPrintEntries={(entries) => setPrintJob({ entries, term: activeTerm })}
        />
      )}

      {pwdModalOpen && (
        <div
          className="modal-backdrop rapot-no-print"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPwdModalOpen(false);
          }}
        >
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-pwd-title"
          >
            <div className="modal-head">
              <h2 id="modal-pwd-title">Ganti kata sandi</h2>
              <button
                type="button"
                className="wb-inline-btn"
                onClick={() => setPwdModalOpen(false)}
              >
                Tutup
              </button>
            </div>

            <form className="login-form" onSubmit={handleChangePasswordSubmit}>
              <p className="field-hint">
                Akun: <strong>{data.user.fullName}</strong> ({data.user.username}). Perangkat lain
                yang masih masuk dengan sandi lama akan otomatis keluar.
              </p>

              <div className="field">
                <label htmlFor="pwd-current">Kata sandi saat ini</label>
                <input
                  id="pwd-current"
                  type={showPwdFields ? 'text' : 'password'}
                  className="input"
                  autoComplete="current-password"
                  value={currentPwd}
                  onChange={(e) => setCurrentPwd(e.target.value)}
                  disabled={pwdSaving}
                />
              </div>

              <div className="field">
                <label htmlFor="pwd-new">Kata sandi baru (minimal 6 karakter)</label>
                <input
                  id="pwd-new"
                  type={showPwdFields ? 'text' : 'password'}
                  className="input"
                  autoComplete="new-password"
                  value={newPwd}
                  onChange={(e) => setNewPwd(e.target.value)}
                  disabled={pwdSaving}
                />
              </div>

              <div className="field">
                <label htmlFor="pwd-confirm">Ulangi kata sandi baru</label>
                <input
                  id="pwd-confirm"
                  type={showPwdFields ? 'text' : 'password'}
                  className="input"
                  autoComplete="new-password"
                  value={confirmPwd}
                  onChange={(e) => setConfirmPwd(e.target.value)}
                  disabled={pwdSaving}
                />
              </div>

              <label className="check">
                <input
                  type="checkbox"
                  checked={showPwdFields}
                  onChange={(e) => setShowPwdFields(e.target.checked)}
                />
                <span>Tampilkan kata sandi</span>
              </label>

              {pwdError && (
                <div className="form-status" data-tone="error" role="alert">
                  {pwdError}
                </div>
              )}

              <div className="form-actions form-actions-end">
                <button
                  type="button"
                  className="btn btn-quiet rapot-btn-sm"
                  onClick={() => setPwdModalOpen(false)}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="btn btn-solid rapot-btn-sm"
                  disabled={pwdSaving}
                  aria-busy={pwdSaving}
                >
                  {pwdSaving ? 'Menyimpan...' : 'Simpan kata sandi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {toast && (
        <div className="rapot-toast rapot-no-print" data-tone={toast.tone} role="status" aria-live="polite">
          <span>{toast.text}</span>
          <button
            type="button"
            className="rapot-toast-close"
            aria-label="Tutup pemberitahuan"
            onClick={() => setToast(null)}
          >
            &times;
          </button>
        </div>
      )}
    </div>
  );
}
