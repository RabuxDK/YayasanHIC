import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Building2,
  ClipboardCheck,
  Database,
  LayoutDashboard,
  LogOut,
  Menu,
  Printer,
  RefreshCw,
  UserCircle2,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { akhlakApi } from './services/akhlakApi';
import { calculateStudentSummary } from './services/akhlakLogic';
import type { AkhlakBootstrap, PeriodMode } from './types/akhlak';
import { BackupView } from './components/BackupView';
import { ClassesStudentsView } from './components/ClassesStudentsView';
import { DashboardView } from './components/DashboardView';
import { LoginView } from './components/LoginView';
import { MonthlyGradingView } from './components/MonthlyGradingView';
import { NobleValuesView } from './components/NobleValuesView';
import { PrintCenterView, type PrintDocumentMode } from './components/PrintCenterView';
import { ProfileView } from './components/ProfileView';
import { SettingsView } from './components/SettingsView';
import { TeachersView } from './components/TeachersView';
import { AkhlakDetailSheet } from './components/print/AkhlakDetailSheet';
import { AkhlakSummaryChartSheet } from './components/print/AkhlakSummaryChartSheet';

type TabKey =
  | 'dashboard'
  | 'grading'
  | 'print'
  | 'classes'
  | 'values'
  | 'teachers'
  | 'settings'
  | 'backup'
  | 'profile';

const TAB_TITLES: Record<TabKey, string> = {
  dashboard: 'Dashboard Rapor Akhlak',
  grading: 'Input Nilai Bulanan',
  print: 'Cetak Rapor & Grafik',
  classes: 'Kelas & Siswa',
  values: '13 Nilai Mulia & Aspek',
  teachers: 'Data Guru & Fasilitator',
  settings: 'Data Lembaga & Tahun Ajaran',
  backup: 'Backup & Ekspor',
  profile: 'Profil Saya',
};

export function App() {
  const [data, setData] = useState<AkhlakBootstrap | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<TabKey>('dashboard');
  const [selectedYearId, setSelectedYearId] = useState('');
  const [period, setPeriod] = useState<PeriodMode>('sem1');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Jump-to-grade handoff
  const [gradeStudentId, setGradeStudentId] = useState<string | undefined>(undefined);
  const [gradeClassId, setGradeClassId] = useState<string | undefined>(undefined);

  // Print stage state
  const [printStudentIds, setPrintStudentIds] = useState<string[]>([]);
  const [printDocMode, setPrintDocMode] = useState<PrintDocumentMode>('both');

  const loadBootstrap = useCallback(async () => {
    try {
      const boot = await akhlakApi.bootstrap();
      setData(boot);
      setSelectedYearId((prev) => {
        if (prev && boot.academicYears.some((y) => y.id === prev)) return prev;
        const active = boot.academicYears.find((y) => y.isActive) ?? boot.academicYears[0];
        if (active) {
          setPeriod(active.activeSemester === 2 ? 'sem2' : 'sem1');
          return active.id;
        }
        return '';
      });
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBootstrap();
  }, [loadBootstrap]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && mobileNavOpen) {
        setMobileNavOpen(false);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileNavOpen]);

  const activeYear = useMemo(() => {
    if (!data) return undefined;
    return (
      data.academicYears.find((y) => y.id === selectedYearId) ??
      data.academicYears.find((y) => y.isActive) ??
      data.academicYears[0]
    );
  }, [data, selectedYearId]);

  const handleLogout = async () => {
    await akhlakApi.logout().catch(() => undefined);
    setData(null);
    setTab('dashboard');
  };

  const handleTriggerPrint = useCallback((studentIds: string[], docMode: PrintDocumentMode) => {
    if (studentIds.length === 0) return;
    setPrintStudentIds(studentIds);
    setPrintDocMode(docMode);
    window.setTimeout(() => {
      window.print();
    }, 120);
  }, []);

  const printItems = useMemo(() => {
    if (!data || !activeYear || printStudentIds.length === 0) return [];
    const classesById = new Map(data.classes.map((c) => [c.id, c]));
    const usersById = new Map(data.users.map((u) => [u.id, u]));
    return printStudentIds
      .map((sid) => {
        const student = data.students.find((s) => s.id === sid);
        if (!student) return null;
        const cls = classesById.get(student.classId);
        if (!cls) return null;
        const summary = calculateStudentSummary({
          student,
          classItem: cls,
          academicYearId: activeYear.id,
          nobleValues: data.nobleValues,
          aspects: data.aspects,
          scores: data.scores,
          period,
        });
        return {
          summary,
          fac1: usersById.get(cls.facilitator1Id)?.fullName ?? '-',
          fac2: cls.facilitator2Id ? (usersById.get(cls.facilitator2Id)?.fullName ?? null) : null,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [data, activeYear, printStudentIds, period]);

  if (loading) {
    return (
      <main className="ak-login-page">
        <div className="ak-surface">
          <p className="ak-muted">Memuat Portal Rapor Akhlak...</p>
        </div>
      </main>
    );
  }

  if (!data) {
    return (
      <LoginView
        onSuccess={() => {
          setLoading(true);
          void loadBootstrap();
        }}
      />
    );
  }

  const isAdmin = data.user.role === 'admin';

  function navigateTo(next: TabKey) {
    setTab(next);
    setMobileNavOpen(false);
  }

  return (
    <>
      <div className="ak-shell ak-no-print">
        <div
          className="ak-backdrop"
          data-open={mobileNavOpen ? 'true' : 'false'}
          onClick={() => setMobileNavOpen(false)}
        />

        <aside
          className="ak-sidebar"
          data-open={mobileNavOpen ? 'true' : 'false'}
          aria-label="Navigasi Portal Rapor Akhlak"
        >
          <div className="ak-sidebar-head">
            <div className="ak-brand-mini">
              {data.settings.logoUrl && (
                <img src={data.settings.logoUrl} alt="Logo lembaga" />
              )}
              <div>
                <strong>Rapor Akhlak</strong>
                <span>akhlak.hicgroup.or.id</span>
              </div>
            </div>
            <button
              type="button"
              className="ak-sidebar-close"
              aria-label="Tutup menu navigasi"
              onClick={() => setMobileNavOpen(false)}
            >
              <X size={20} />
            </button>
          </div>

          <nav className="ak-nav">
            <div className="ak-nav-section">Utama</div>
            <button
              type="button"
              className="ak-nav-item"
              aria-current={tab === 'dashboard' ? 'page' : undefined}
              onClick={() => navigateTo('dashboard')}
            >
              <LayoutDashboard size={18} />
              Dashboard
            </button>
            <button
              type="button"
              className="ak-nav-item"
              aria-current={tab === 'grading' ? 'page' : undefined}
              onClick={() => navigateTo('grading')}
            >
              <ClipboardCheck size={18} />
              Input nilai bulanan
            </button>
            <button
              type="button"
              className="ak-nav-item"
              aria-current={tab === 'print' ? 'page' : undefined}
              onClick={() => navigateTo('print')}
            >
              <Printer size={18} />
              Cetak rapor akhlak
            </button>
            <button
              type="button"
              className="ak-nav-item"
              aria-current={tab === 'classes' ? 'page' : undefined}
              onClick={() => navigateTo('classes')}
            >
              <Users size={18} />
              Kelas & siswa
            </button>

            {isAdmin && (
              <>
                <div className="ak-nav-section">Administrasi</div>
                <button
                  type="button"
                  className="ak-nav-item"
                  aria-current={tab === 'values' ? 'page' : undefined}
                  onClick={() => navigateTo('values')}
                >
                  <BookOpen size={18} />
                  13 Nilai mulia & aspek
                </button>
                <button
                  type="button"
                  className="ak-nav-item"
                  aria-current={tab === 'teachers' ? 'page' : undefined}
                  onClick={() => navigateTo('teachers')}
                >
                  <UserCog size={18} />
                  Data guru
                </button>
                <button
                  type="button"
                  className="ak-nav-item"
                  aria-current={tab === 'settings' ? 'page' : undefined}
                  onClick={() => navigateTo('settings')}
                >
                  <Building2 size={18} />
                  Data lembaga
                </button>
                <button
                  type="button"
                  className="ak-nav-item"
                  aria-current={tab === 'backup' ? 'page' : undefined}
                  onClick={() => navigateTo('backup')}
                >
                  <Database size={18} />
                  Backup & ekspor
                </button>
              </>
            )}

            <div className="ak-nav-section">Akun</div>
            <button
              type="button"
              className="ak-nav-item"
              aria-current={tab === 'profile' ? 'page' : undefined}
              onClick={() => navigateTo('profile')}
            >
              <UserCircle2 size={18} />
              Profil saya
            </button>
          </nav>

          <div className="ak-sidebar-foot">
            <div className="ak-user-chip">
              <strong>{data.user.fullName}</strong>
              {isAdmin ? 'Kepala Sekolah / Admin' : 'Guru / Fasilitator'}
            </div>
            <button type="button" className="ak-nav-item" onClick={handleLogout}>
              <LogOut size={18} />
              Keluar
            </button>
          </div>
        </aside>

        <div className="ak-main-wrap">
          <header className="ak-topbar">
            <div className="ak-row">
              <button
                type="button"
                className="ak-btn ak-menu-toggle"
                aria-label="Buka menu navigasi"
                onClick={() => setMobileNavOpen(true)}
              >
                <Menu size={18} />
                Menu
              </button>
              <div className="ak-topbar-title">
                <h1>{TAB_TITLES[tab]}</h1>
              </div>
            </div>

            <div className="ak-row">
              <select
                className="ak-select"
                style={{ width: 'auto' }}
                aria-label="Pilih tahun ajaran"
                value={activeYear?.id ?? ''}
                onChange={(e) => setSelectedYearId(e.target.value)}
              >
                {data.academicYears.map((yr) => (
                  <option key={yr.id} value={yr.id}>
                    TA {yr.name}
                  </option>
                ))}
              </select>

              <select
                className="ak-select"
                style={{ width: 'auto' }}
                aria-label="Pilih periode penilaian"
                value={period}
                onChange={(e) => setPeriod(e.target.value as PeriodMode)}
              >
                <option value="sem1">Semester 1 (Jul-Des)</option>
                <option value="sem2">Semester 2 (Jan-Jun)</option>
                <option value="year">1 Tahun (Jul-Jun)</option>
              </select>

              <button
                type="button"
                className="ak-btn"
                aria-label="Muat ulang data"
                onClick={() => void loadBootstrap()}
              >
                <RefreshCw size={16} />
              </button>
            </div>
          </header>

          <main className="ak-content">
            {tab === 'dashboard' && (
              <DashboardView
                data={data}
                activeYear={activeYear}
                period={period}
                onNavigate={(next) => navigateTo(next as TabKey)}
              />
            )}

            {tab === 'grading' && (
              <MonthlyGradingView
                data={data}
                activeYear={activeYear}
                period={period}
                initialStudentId={gradeStudentId}
                initialClassId={gradeClassId}
                onRefresh={loadBootstrap}
              />
            )}

            {tab === 'print' && (
              <PrintCenterView
                data={data}
                activeYear={activeYear}
                period={period}
                onChangePeriod={setPeriod}
                onTriggerPrint={handleTriggerPrint}
              />
            )}

            {tab === 'classes' && (
              <ClassesStudentsView
                currentUser={data.user}
                activeYear={activeYear}
                users={data.users}
                classes={data.classes}
                students={data.students}
                onRefresh={loadBootstrap}
                onJumpToGrade={(studentId, classId) => {
                  setGradeStudentId(studentId);
                  setGradeClassId(classId);
                  navigateTo('grading');
                }}
              />
            )}

            {tab === 'values' && isAdmin && (
              <NobleValuesView
                nobleValues={data.nobleValues}
                aspects={data.aspects}
                onRefresh={loadBootstrap}
              />
            )}

            {tab === 'teachers' && isAdmin && (
              <TeachersView
                currentUser={data.user}
                users={data.users}
                onRefresh={loadBootstrap}
              />
            )}

            {tab === 'settings' && isAdmin && (
              <SettingsView
                settings={data.settings}
                academicYears={data.academicYears}
                onRefresh={loadBootstrap}
              />
            )}

            {tab === 'backup' && isAdmin && (
              <BackupView data={data} activeYear={activeYear} period={period} />
            )}

            {tab === 'profile' && (
              <ProfileView user={data.user} onRefresh={loadBootstrap} />
            )}
          </main>
        </div>
      </div>

      {/* Area khusus cetak A4 Portrait */}
      <div className="ak-print-stage" aria-hidden="true">
        {printItems.map(({ summary, fac1, fac2 }) => (
          <div key={summary.student.id}>
            {(printDocMode === 'both' || printDocMode === 'detail') && (
              <AkhlakDetailSheet
                student={summary.student}
                classItem={summary.classItem}
                settings={data.settings}
                academicYear={activeYear}
                nobleValues={data.nobleValues}
                aspects={data.aspects}
                scores={data.scores}
                period={period}
              />
            )}
            {(printDocMode === 'both' || printDocMode === 'chart') && (
              <AkhlakSummaryChartSheet
                summary={summary}
                settings={data.settings}
                academicYear={activeYear}
                period={period}
                facilitator1Name={fac1}
                facilitator2Name={fac2}
              />
            )}
          </div>
        ))}
      </div>
    </>
  );
}
