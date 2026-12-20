import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import {
  Archive,
  Award,
  BookOpen,
  ClipboardEdit,
  FileText,
  KeyRound,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Printer,
  RefreshCw,
  School,
  Search,
  UserCircle2,
  UserCog,
  Users,
  X,
} from 'lucide-react';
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
  deleteClassRoom,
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
  updateOwnProfile,
  upsertClassRoom,
  upsertStudent,
} from '../../../services/rapotApi';
import { RapotDashboard } from './RapotDashboard';
import { StudentsManager } from './StudentsManager';
import { SettingsManager } from './SettingsManager';
import { SubjectsView } from './SubjectsView';
import { ScoresMatrixView } from './ScoresMatrixView';
import { AttitudeQuranView } from './AttitudeQuranView';
import { NotesAttendanceView } from './NotesAttendanceView';
import { BackupExportView } from './BackupExportView';
import { PrintCenterView } from './PrintCenterView';
import { ProfileView } from './ProfileView';
import { TeachersManager } from './TeachersManager';
import { RapotPrintSheet, type PrintableReportEntry } from './RapotPrintSheet';
import { LegerPrintSheet, type LegerPrintJob } from './LegerPrintSheet';
import { PrintBatchModal, type BatchPrintPreset } from './PrintBatchModal';

type AppTab =
  | 'dashboard'
  | 'institution'
  | 'teachers'
  | 'students'
  | 'subjects'
  | 'scores'
  | 'attitude'
  | 'notes'
  | 'backup'
  | 'profile'
  | 'print';

type ActivePrintJob =
  | { kind: 'rapot'; entries: PrintableReportEntry[]; term: AcademicTerm }
  | { kind: 'leger'; job: LegerPrintJob; term: AcademicTerm };

export function RapotApp() {
  const [data, setData] = useState<RapotBootstrapPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<AppTab>('dashboard');
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeTermId, setActiveTermId] = useState('');

  // State navigasi lintas menu
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [selectedClassFilter, setSelectedClassFilter] = useState('all');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | undefined>(undefined);
  const [scoresMode, setScoresMode] = useState<'matrix' | 'student'>('matrix');

  // Pencarian global di Topbar
  const [globalQuery, setGlobalQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  const [toast, setToast] = useState<{ tone: 'ok' | 'error' | 'note'; text: string } | null>(null);
  const [printJob, setPrintJob] = useState<ActivePrintJob | null>(null);
  const [batchPrintPreset, setBatchPrintPreset] = useState<BatchPrintPreset | null>(null);

  // Modal Ganti Kata Sandi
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
    const timer = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!menuOpen && !pwdModalOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (pwdModalOpen) setPwdModalOpen(false);
      else if (menuOpen) setMenuOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [menuOpen, pwdModalOpen]);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const payload = await fetchBootstrap();
      setData(payload);
      if (!isRefresh && location.hash === '#teachers' && payload.user.role === 'admin') {
        setTab('teachers');
      }
      setActiveTermId((prev) => {
        if (prev && payload.terms.some((t) => t.id === prev)) return prev;
        const activeTerm = payload.terms.find((t) => t.isActive) ?? payload.terms[0];
        return activeTerm?.id ?? '';
      });
      setSelectedStudentId((prev) => prev || payload.students[0]?.id || '');
      if (isRefresh) showToast('ok', 'Data terbaru berhasil dimuat dari server.');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal memuat data portal rapot.';
      if (message === 'UNAUTHENTICATED') {
        window.location.replace('/login');
        return;
      }
      setError(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

  useEffect(() => {
    if (!printJob) return;
    const handleAfterPrint = () => {
      setPrintJob(null);
    };
    window.addEventListener('afterprint', handleAfterPrint);
    const timer = window.setTimeout(() => {
      window.print();
    }, 90);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('afterprint', handleAfterPrint);
    };
  }, [printJob]);

  const activeTerm = useMemo<AcademicTerm | null>(() => {
    if (!data) return null;
    return data.terms.find((t) => t.id === activeTermId) ?? data.terms[0] ?? null;
  }, [data, activeTermId]);

  const globalResults = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q || !data) return { students: [] as StudentRecord[], subjects: [] as SubjectMaster[] };
    return {
      students: data.students
        .filter((s) => s.fullName.toLowerCase().includes(q) || s.nis.toLowerCase().includes(q))
        .slice(0, 5),
      subjects: data.subjects
        .filter((sub) => sub.name.toLowerCase().includes(q))
        .slice(0, 4),
    };
  }, [data, globalQuery]);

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

  async function handleSaveReport(report: ReportCardData, opts?: { silent?: boolean }) {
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
    if (!opts?.silent) {
      showToast(
        'ok',
        saved.status === 'final'
          ? 'Rapot disimpan dan ditandai siap cetak.'
          : 'Draft rapot berhasil disimpan.',
      );
    }
  }

  async function handleSaveReportsBatch(reportsToSave: ReportCardData[], successMessage: string) {
    const savedList: ReportCardData[] = [];
    for (const rep of reportsToSave) {
      const saved = await saveReportCard(rep);
      savedList.push(saved);
    }
    setData((prev) => {
      if (!prev) return prev;
      const nextReports = [...prev.reports];
      for (const saved of savedList) {
        const idx = nextReports.findIndex(
          (r) => r.studentId === saved.studentId && r.termId === saved.termId,
        );
        if (idx >= 0) nextReports[idx] = saved;
        else nextReports.push(saved);
      }
      return { ...prev, reports: nextReports };
    });
    showToast('ok', successMessage);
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
    setSelectedStudentId(saved.id);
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
    const added = await bulkImportStudents(items);
    if (added.length > 0) {
      setData((prev) => (prev ? { ...prev, students: [...prev.students, ...added] } : prev));
      showToast('ok', `${added.length} santri berhasil diimpor.`);
    }
    return added.length;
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
    showToast(
      'ok',
      payload.id
        ? `Kelas ${saved.name} berhasil diperbarui.`
        : `Kelas ${saved.name} tersimpan.`,
    );
  }

  async function handleDeleteClass(classId: string) {
    try {
      await deleteClassRoom(classId);
      setData((prev) =>
        prev ? { ...prev, classes: prev.classes.filter((c) => c.id !== classId) } : prev,
      );
      showToast('note', 'Kelas dihapus.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal menghapus kelas.');
    }
  }

  async function handleSaveSettings(
    nextSettings: InstitutionSettings,
    toastMessage = 'Pengaturan lembaga tersimpan.',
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
    showToast(
      'ok',
      payload.id ? 'Muatan pelajaran diperbarui.' : 'Muatan pelajaran baru ditambahkan.',
    );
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
    setData((prev) => {
      if (!prev) return prev;
      const updatedSelf = users.find((u) => u.id === prev.user.id);
      return { ...prev, users, user: updatedSelf ?? prev.user };
    });
    showToast('ok', payload.id ? 'Data akun berhasil diperbarui.' : 'Akun baru berhasil dibuat.');
  }

  async function handleUpdateOwnProfile(fullName: string) {
    const updatedUser = await updateOwnProfile(fullName);
    setData((prev) => {
      if (!prev) return prev;
      const nextUsers = prev.users.map((u) => (u.id === updatedUser.id ? updatedUser : u));
      return { ...prev, user: updatedUser, users: nextUsers };
    });
    showToast('ok', 'Profil akun berhasil diperbarui.');
  }

  async function handleProfileChangePassword(currentPassword: string, newPassword: string) {
    await changeOwnPassword(currentPassword, newPassword);
    showToast('ok', 'Kata sandi akun Anda berhasil diperbarui.');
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
                onClick={() => void loadData(false)}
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

  const primaryMenu: { id: AppTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    ...(data.user.role === 'admin'
      ? [
          { id: 'institution' as const, label: 'Data lembaga', icon: School },
          { id: 'teachers' as const, label: 'Data guru', icon: UserCog },
        ]
      : []),
    { id: 'students', label: 'Kelas & santri', icon: Users },
    { id: 'subjects', label: 'Mata pelajaran', icon: BookOpen },
    { id: 'scores', label: 'Input nilai & deskripsi', icon: ClipboardEdit },
    { id: 'attitude', label: "Sikap & Al-Qur'an", icon: Award },
    { id: 'notes', label: 'Catatan & kehadiran', icon: Layers },
    { id: 'backup', label: 'Backup & data', icon: Archive },
    { id: 'profile', label: 'Profil saya', icon: UserCircle2 },
  ];

  const hasSearchResults =
    globalResults.students.length > 0 || globalResults.subjects.length > 0;

  return (
    <div
      className="rapot-shell"
      data-print-kind={printJob?.kind ?? undefined}
    >
      <div className="rapot-layout rapot-no-print">
        {menuOpen && (
          <div
            className="rapot-drawer-backdrop"
            role="presentation"
            onClick={() => setMenuOpen(false)}
          />
        )}

        {/* SIDEBAR 280px ala E-Rapor HTML */}
        <aside
          id="rapot-sidemenu"
          className="rapot-sidebar"
          data-open={menuOpen ? 'true' : 'false'}
          aria-label="Navigasi Portal Rapot"
        >
          <div className="rapot-sidebar-top">
            <div className="rapot-sidebar-brand">
              {data.settings.logoUrl.trim() ? (
                <img src={data.settings.logoUrl.trim()} alt={`Logo ${data.settings.name}`} />
              ) : (
                <span className="rapot-sidebar-logo-fallback" aria-hidden="true">
                  <School size={20} />
                </span>
              )}
              <div className="rapot-sidebar-brand-text">
                <strong>Rapot Santri</strong>
                <span>Rumah Qur'an HIC</span>
              </div>
              <button
                type="button"
                className="rapot-sidebar-close"
                aria-label="Tutup menu navigasi"
                onClick={() => setMenuOpen(false)}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <nav className="rapot-sidenav" aria-label="Menu portal rapot">
              <a href="/login" className="rapot-nav-btn">
                <Layers size={18} aria-hidden="true" /> Pilih portal
              </a>
              {primaryMenu.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="rapot-nav-btn"
                    aria-current={tab === item.id ? 'page' : undefined}
                    onClick={() => selectTab(item.id)}
                  >
                    <Icon className="rapot-nav-icon" size={18} aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}

              <hr className="er-nav-sep" />

              <button
                type="button"
                className="rapot-nav-btn rapot-nav-btn--print"
                aria-current={tab === 'print' ? 'page' : undefined}
                onClick={() => selectTab('print')}
              >
                <Printer className="rapot-nav-icon" size={18} aria-hidden="true" />
                <span>Cetak rapot</span>
              </button>
            </nav>
          </div>

          <div className="er-sidebar-cta">
            <div className="er-sidebar-cta-icon">
              <FileText size={18} aria-hidden="true" />
            </div>
            <strong>Siap cetak rapot?</strong>
            <p>Buka modul untuk mencetak rapot A4 atau leger nilai.</p>
            <button
              type="button"
              className="btn btn-quiet rapot-btn-sm er-sidebar-cta-btn"
              onClick={() => selectTab('print')}
            >
              Buka modul cetak
            </button>
          </div>
        </aside>

        {/* AREA UTAMA: TOPBAR 64px + KONTEN SCROLLABLE */}
        <div className="rapot-main-col">
          <header className="er-topbar">
            <div className="er-topbar-left">
              <button
                type="button"
                className="btn btn-quiet rapot-btn-sm rapot-menu-trigger"
                aria-expanded={menuOpen}
                aria-controls="rapot-sidemenu"
                onClick={() => setMenuOpen((prev) => !prev)}
              >
                <Menu size={18} aria-hidden="true" />
                <span>Menu</span>
              </button>

              <div className="er-search-box">
                <Search className="er-search-icon" size={16} aria-hidden="true" />
                <input
                  type="search"
                  className="er-search-input"
                  aria-label="Cari santri atau muatan pelajaran"
                  placeholder="Cari santri, muatan pelajaran..."
                  value={globalQuery}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
                  onChange={(e) => setGlobalQuery(e.target.value)}
                />
                {searchFocused && globalQuery.trim() && (
                  <div className="er-search-dropdown" role="listbox" aria-label="Hasil pencarian cepat">
                    {!hasSearchResults ? (
                      <div className="er-search-empty">Tidak ada santri atau mapel yang cocok.</div>
                    ) : (
                      <>
                        {globalResults.students.map((st) => (
                          <button
                            key={st.id}
                            type="button"
                            className="er-search-item"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              setSelectedStudentId(st.id);
                              setScoresMode('student');
                              setGlobalQuery('');
                              selectTab('scores');
                            }}
                          >
                            <strong>{st.fullName}</strong>
                            <span className="num">Santri ({st.nis})</span>
                          </button>
                        ))}
                        {globalResults.subjects.map((sub) => (
                          <button
                            key={sub.id}
                            type="button"
                            className="er-search-item"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              setSelectedSubjectId(sub.id);
                              setScoresMode('matrix');
                              setGlobalQuery('');
                              selectTab('scores');
                            }}
                          >
                            <strong>{sub.name}</strong>
                            <span>Mapel (KKM {sub.kkmDefault})</span>
                          </button>
                        ))}
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="er-topbar-right">
              <div className="er-school-pill">
                <School size={15} aria-hidden="true" />
                <span className="er-school-pill-name">{data.settings.name}</span>
                <label className="sr-only" htmlFor="sidebar-term">
                  Semester aktif
                </label>
                <select
                  id="sidebar-term"
                  className="er-term-select"
                  value={activeTerm.id}
                  onChange={(e) => setActiveTermId(e.target.value)}
                >
                  {data.terms.map((t) => (
                    <option key={t.id} value={t.id}>
                      Sem {t.semester} ({t.academicYear})
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                className="rapot-icon-btn"
                aria-label="Muat ulang data dari server"
                title="Muat ulang data"
                disabled={refreshing}
                onClick={() => void loadData(true)}
              >
                <RefreshCw
                  size={17}
                  aria-hidden="true"
                  className={refreshing ? 'er-spin' : undefined}
                />
              </button>

              <span className="er-topbar-divider" aria-hidden="true" />

              <div className="er-topbar-user">
                <button
                  type="button"
                  className="er-user-profile-btn"
                  aria-label="Buka profil akun dan ubah kata sandi"
                  onClick={() => selectTab('profile')}
                >
                  <strong>{data.user.fullName}</strong>
                  <span>{data.user.role === 'admin' ? 'Admin lembaga' : 'Guru kelas'}</span>
                </button>
                <div className="rapot-foot-actions">
                  <button
                    type="button"
                    className="rapot-icon-btn"
                    aria-label="Ganti kata sandi"
                    title="Ganti kata sandi"
                    onClick={openChangePassword}
                  >
                    <KeyRound size={17} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="rapot-logout-btn"
                    aria-label="Keluar dari portal"
                    title="Keluar"
                    onClick={() => void handleLogout()}
                  >
                    <LogOut size={17} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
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
                onOpenScores={(opts) => {
                  if (opts?.studentId) setSelectedStudentId(opts.studentId);
                  if (opts?.classId) setSelectedClassFilter(opts.classId);
                  else setSelectedClassFilter('all');
                  setScoresMode(opts?.mode ?? 'matrix');
                  selectTab('scores');
                }}
                onOpenStudents={() => selectTab('students')}
                onOpenInstitution={() => selectTab('institution')}
                onOpenSubjects={() => selectTab('subjects')}
                onOpenPrintCenter={() => selectTab('print')}
                onOpenBatchPrint={(preset) => setBatchPrintPreset(preset ?? {})}
              />
            )}

            {tab === 'institution' && data.user.role === 'admin' && (
              <SettingsManager
                settings={data.settings}
                terms={data.terms}
                subjects={data.subjects}
                users={data.users}
                classes={data.classes}
                currentUserId={data.user.id}
                hideSubjectsSection={true}
                hideUsersSection={true}
                onSaveSettings={handleSaveSettings}
                onSaveTerm={handleSaveTerm}
                onSaveSubject={handleSaveSubject}
                onDeleteSubject={handleDeleteSubject}
                onSaveUser={handleSaveUser}
              />
            )}

            {tab === 'teachers' && data.user.role === 'admin' && (
              <TeachersManager
                users={data.users}
                classes={data.classes}
                currentUserId={data.user.id}
                onSaveUser={handleSaveUser}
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
                onDeleteClass={handleDeleteClass}
                onOpenStudentReport={(studentId, targetTermId) => {
                  if (targetTermId) setActiveTermId(targetTermId);
                  setSelectedStudentId(studentId);
                  setSelectedClassFilter('all');
                  setScoresMode('student');
                  selectTab('scores');
                }}
                onPrintArchiveReport={(entry, docTerm) =>
                  setPrintJob({ kind: 'rapot', entries: [entry], term: docTerm })
                }
                onOpenBatchPrint={(preset) => setBatchPrintPreset(preset ?? {})}
              />
            )}

            {tab === 'subjects' && (
              <SubjectsView
                user={data.user}
                settings={data.settings}
                subjects={data.subjects}
                sampleStudentName={data.students[0]?.fullName || 'Rasya Hafidz Aurino'}
                onSaveSubject={handleSaveSubject}
                onDeleteSubject={handleDeleteSubject}
                onSaveTemplates={handleSaveTemplates}
              />
            )}

            {tab === 'scores' && (
              <ScoresMatrixView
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
                initialSubjectId={selectedSubjectId}
                initialMode={scoresMode}
                onSelectStudentId={setSelectedStudentId}
                onSaveReport={handleSaveReport}
                onSaveReportsBatch={handleSaveReportsBatch}
                onPrintEntries={(entries) =>
                  setPrintJob({ kind: 'rapot', entries, term: activeTerm })
                }
                onOpenBatchPrint={(preset) => setBatchPrintPreset(preset ?? {})}
                onOpenStudentsTab={() => selectTab('students')}
              />
            )}

            {tab === 'attitude' && (
              <AttitudeQuranView
                user={data.user}
                settings={data.settings}
                term={activeTerm}
                users={data.users}
                classes={data.classes}
                students={data.students}
                subjects={data.subjects}
                reports={data.reports}
                onSaveReportsBatch={handleSaveReportsBatch}
              />
            )}

            {tab === 'notes' && (
              <NotesAttendanceView
                user={data.user}
                settings={data.settings}
                term={activeTerm}
                users={data.users}
                classes={data.classes}
                students={data.students}
                subjects={data.subjects}
                reports={data.reports}
                onSaveReportsBatch={handleSaveReportsBatch}
              />
            )}

            {tab === 'backup' && (
              <BackupExportView
                user={data.user}
                settings={data.settings}
                term={activeTerm}
                terms={data.terms}
                classes={data.classes}
                students={data.students}
                subjects={data.subjects}
                reports={data.reports}
              />
            )}

            {tab === 'profile' && (
              <ProfileView
                user={data.user}
                terms={data.terms}
                classes={data.classes}
                students={data.students}
                onUpdateProfile={handleUpdateOwnProfile}
                onChangePassword={handleProfileChangePassword}
              />
            )}

            {tab === 'print' && (
              <PrintCenterView
                user={data.user}
                settings={data.settings}
                term={activeTerm}
                terms={data.terms}
                users={data.users}
                classes={data.classes}
                students={data.students}
                subjects={data.subjects}
                reports={data.reports}
                onPrintRapot={(entries, targetTerm) =>
                  setPrintJob({ kind: 'rapot', entries, term: targetTerm })
                }
                onPrintLeger={(job, targetTerm) =>
                  setPrintJob({ kind: 'leger', job, term: targetTerm })
                }
                onOpenBatchPrint={(preset) => setBatchPrintPreset(preset ?? {})}
              />
            )}
          </main>
        </div>
      </div>

      {/* Kontainer cetak khusus A4 (hanya muncul saat window.print) */}
      {printJob && (
        <div
          className={`rapot-print-only ${printJob.kind === 'leger' ? 'rapot-print-leger' : ''}`}
          aria-hidden="true"
        >
          {printJob.kind === 'rapot' ? (
            <RapotPrintSheet
              entries={printJob.entries}
              settings={data.settings}
              term={printJob.term}
            />
          ) : (
            <LegerPrintSheet
              job={printJob.job}
              settings={data.settings}
              term={printJob.term}
            />
          )}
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
          onPrintEntries={(entries) =>
            setPrintJob({ kind: 'rapot', entries, term: activeTerm })
          }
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

              <label className="pwd-show-toggle">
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
                  className="btn rapot-btn-primary rapot-btn-sm"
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
        <div className="rapot-toast rapot-no-print" data-tone={toast.tone} role="status">
          <span>{toast.text}</span>
          <button
            type="button"
            className="rapot-toast-close"
            aria-label="Tutup pemberitahuan"
            onClick={() => setToast(null)}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
