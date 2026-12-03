import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  AcademicTerm,
  ClassRoom,
  InstitutionSettings,
  RapotUser,
  ReportCardData,
  ReportDisplayStatus,
  StudentRecord,
  SubjectMaster,
} from '../../../types/rapot';
import {
  calculateTotals,
  createEmptyReportCard,
  getReportDisplayStatus,
  getReportStatusLabel,
} from '../../../services/rapotLogic';
import type { PrintableReportEntry } from './RapotPrintSheet';

export interface BatchPrintPreset {
  classId?: string;
  status?: 'all' | ReportDisplayStatus;
}

interface Props {
  user: RapotUser;
  settings: InstitutionSettings;
  term: AcademicTerm;
  users: RapotUser[];
  classes: ClassRoom[];
  students: StudentRecord[];
  subjects: SubjectMaster[];
  reports: ReportCardData[];
  preset?: BatchPrintPreset;
  onClose: () => void;
  onPrintEntries: (entries: PrintableReportEntry[]) => void;
}

export function PrintBatchModal({
  user,
  settings,
  term,
  users,
  classes,
  students,
  subjects,
  reports,
  preset,
  onClose,
  onPrintEntries,
}: Props) {
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState(preset?.classId || 'all');
  const [statusFilter, setStatusFilter] = useState<'all' | ReportDisplayStatus>(
    preset?.status || 'all',
  );
  const [onlySelected, setOnlySelected] = useState(false);

  const classMap = useMemo(() => new Map(classes.map((c) => [c.id, c])), [classes]);
  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);

  const visibleClasses = useMemo(() => {
    const termClasses = classes.filter((c) => c.termId === term.id);
    const source = termClasses.length > 0 ? termClasses : classes;
    return user.role === 'admin' ? source : source.filter((c) => c.teacherId === user.id);
  }, [classes, term.id, user]);

  const visibleClassIds = useMemo(
    () => new Set(visibleClasses.map((c) => c.id)),
    [visibleClasses],
  );

  const reportByStudent = useMemo(() => {
    const map = new Map<string, ReportCardData>();
    for (const rep of reports) {
      if (rep.termId === term.id) map.set(rep.studentId, rep);
    }
    return map;
  }, [reports, term.id]);

  const accessibleStudents = useMemo(() => {
    return students
      .filter((s) => s.status === 'active')
      .filter((s) => (user.role === 'admin' ? true : visibleClassIds.has(s.classId)))
      .sort((a, b) => {
        const ca = classMap.get(a.classId)?.name || '';
        const cb = classMap.get(b.classId)?.name || '';
        if (ca !== cb) return ca.localeCompare(cb);
        return a.nis.localeCompare(b.nis);
      });
  }, [students, user.role, visibleClassIds, classMap]);

  // Default pilihan awal: centang santri berstatus Siap cetak pada cakupan filter awal.
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => {
    const initial = new Set<string>();
    const targetClass = preset?.classId || 'all';
    const targetStatus = preset?.status || 'all';
    for (const s of accessibleStudents) {
      if (targetClass !== 'all' && s.classId !== targetClass) continue;
      const st = getReportDisplayStatus(reportByStudent.get(s.id));
      if (targetStatus === 'all' ? st === 'final' : st === targetStatus) {
        initial.add(s.id);
      }
    }
    return initial;
  });

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return accessibleStudents.filter((student) => {
      if (onlySelected && !selectedIds.has(student.id)) return false;
      if (classFilter !== 'all' && student.classId !== classFilter) return false;
      const st = getReportDisplayStatus(reportByStudent.get(student.id));
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (!q) return true;
      return (
        student.fullName.toLowerCase().includes(q) ||
        student.nis.toLowerCase().includes(q)
      );
    });
  }, [accessibleStudents, onlySelected, selectedIds, classFilter, reportByStudent, statusFilter, search]);

  const readyInScope = useMemo(
    () =>
      filteredStudents.filter(
        (s) => getReportDisplayStatus(reportByStudent.get(s.id)) === 'final',
      ),
    [filteredStudents, reportByStudent],
  );

  const selectedInViewCount = useMemo(
    () => filteredStudents.filter((s) => selectedIds.has(s.id)).length,
    [filteredStudents, selectedIds],
  );

  const allVisibleSelected =
    filteredStudents.length > 0 && selectedInViewCount === filteredStudents.length;
  const someVisibleSelected =
    selectedInViewCount > 0 && selectedInViewCount < filteredStudents.length;

  const masterCheckRef = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    if (masterCheckRef.current) {
      masterCheckRef.current.indeterminate = someVisibleSelected;
    }
  }, [someVisibleSelected]);

  const nonFinalSelectedCount = useMemo(() => {
    let count = 0;
    for (const s of accessibleStudents) {
      if (!selectedIds.has(s.id)) continue;
      if (getReportDisplayStatus(reportByStudent.get(s.id)) !== 'final') {
        count += 1;
      }
    }
    return count;
  }, [accessibleStudents, selectedIds, reportByStudent]);

  function toggleStudent(studentId: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(studentId)) next.delete(studentId);
      else next.add(studentId);
      return next;
    });
  }

  function toggleAllVisible() {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        for (const s of filteredStudents) next.delete(s.id);
      } else {
        for (const s of filteredStudents) next.add(s.id);
      }
      return next;
    });
  }

  function selectReadyInScope() {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const s of readyInScope) next.add(s.id);
      return next;
    });
  }

  function selectAllVisible() {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const s of filteredStudents) next.add(s.id);
      return next;
    });
  }

  function clearSelection() {
    setSelectedIds(new Set());
    setOnlySelected(false);
  }

  function handleConfirmPrint() {
    if (selectedIds.size === 0) return;
    const entries: PrintableReportEntry[] = [];
    for (const student of accessibleStudents) {
      if (!selectedIds.has(student.id)) continue;
      const cls = classMap.get(student.classId);
      const teacherName = (cls && userMap.get(cls.teacherId)?.fullName) || user.fullName;
      const report =
        reportByStudent.get(student.id) ??
        createEmptyReportCard({
          student,
          termId: term.id,
          subjects,
          teacherName,
          settings,
        });
      entries.push({ student, report, teacherName });
    }
    if (entries.length === 0) return;
    onClose();
    onPrintEntries(entries);
  }

  return (
    <div
      className="modal-backdrop rapot-no-print"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal-card modal-card--wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-batch-print-title"
      >
        <div className="modal-head">
          <div>
            <h2 id="modal-batch-print-title">Kelola daftar cetak rapot A4</h2>
            <p className="field-hint">
              Semester {term.semester}, Tahun Ajaran {term.academicYear}. Pilih santri yang akan
              dicetak (urut per kelas, 2 halaman A4 per santri).
            </p>
          </div>
          <button type="button" className="wb-inline-btn" onClick={onClose}>
            Tutup
          </button>
        </div>

        <div className="mgr-filter-row">
          <div className="field">
            <label htmlFor="bp-search">Cari nama atau nomor induk</label>
            <input
              id="bp-search"
              type="search"
              className="input"
              placeholder="Ketik nama santri atau NIS"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="bp-class">Filter kelas</label>
            <select
              id="bp-class"
              className="input"
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
            >
              <option value="all">Semua kelas</option>
              {visibleClasses.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="bp-status">Filter status</label>
            <select
              id="bp-status"
              className="input"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | ReportDisplayStatus)
              }
            >
              <option value="all">Semua status</option>
              <option value="final">Siap cetak</option>
              <option value="draft">Draft</option>
              <option value="ungraded">Belum dinilai</option>
            </select>
          </div>
        </div>

        <div className="print-select-bar">
          <div className="print-select-summary num">
            <strong>{selectedIds.size} santri dipilih</strong> ({selectedIds.size * 2} halaman A4)
          </div>
          <div className="mgr-row-actions">
            <button
              type="button"
              className="wb-inline-btn"
              disabled={readyInScope.length === 0}
              onClick={selectReadyInScope}
            >
              Pilih siap cetak ({readyInScope.length})
            </button>
            <button
              type="button"
              className="wb-inline-btn"
              disabled={filteredStudents.length === 0}
              onClick={selectAllVisible}
            >
              Pilih tampilan ({filteredStudents.length})
            </button>
            <button
              type="button"
              className="wb-inline-btn"
              aria-pressed={onlySelected}
              disabled={selectedIds.size === 0 && !onlySelected}
              onClick={() => setOnlySelected((prev) => !prev)}
            >
              {onlySelected ? 'Tampilkan semua' : `Lihat dipilih (${selectedIds.size})`}
            </button>
            <button
              type="button"
              className="wb-inline-btn"
              disabled={selectedIds.size === 0}
              onClick={clearSelection}
            >
              Kosongkan
            </button>
          </div>
        </div>

        {filteredStudents.length === 0 ? (
          <div className="state-box">
            <h3>Tidak ada santri pada filter saat ini</h3>
            <p>Ubah filter pencarian, kelas, atau status untuk memilih santri yang ingin dicetak.</p>
            {onlySelected && (
              <button
                type="button"
                className="btn btn-quiet rapot-btn-sm"
                onClick={() => setOnlySelected(false)}
              >
                Tampilkan semua santri
              </button>
            )}
          </div>
        ) : (
          <div className="mgr-table-wrap print-table-wrap">
            <table className="mgr-table">
              <thead>
                <tr>
                  <th className="print-check-col">
                    <label className="print-check-label">
                      <input
                        ref={masterCheckRef}
                        type="checkbox"
                        className="print-checkbox"
                        checked={allVisibleSelected}
                        onChange={toggleAllVisible}
                        aria-label="Pilih semua santri yang ditampilkan"
                      />
                    </label>
                  </th>
                  <th>Nomor Induk</th>
                  <th>Nama santri</th>
                  <th>Kelas</th>
                  <th>Status</th>
                  <th>Mapel terisi</th>
                  <th>Rata-rata</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map((student) => {
                  const rep = reportByStudent.get(student.id);
                  const st = getReportDisplayStatus(rep);
                  const totals = rep
                    ? calculateTotals(rep.scores)
                    : { filledCount: 0, formattedAverage: '-' };
                  const clsName = classMap.get(student.classId)?.name || '-';
                  const checked = selectedIds.has(student.id);

                  return (
                    <tr
                      key={student.id}
                      className="print-select-row"
                      data-selected={checked ? 'true' : undefined}
                      onClick={(e) => {
                        const tag = (e.target as HTMLElement).tagName;
                        if (tag === 'INPUT' || tag === 'LABEL' || tag === 'BUTTON') return;
                        toggleStudent(student.id);
                      }}
                    >
                      <td className="print-check-col">
                        <label className="print-check-label">
                          <input
                            type="checkbox"
                            className="print-checkbox"
                            checked={checked}
                            onChange={() => toggleStudent(student.id)}
                            aria-label={`Pilih ${student.fullName} untuk dicetak`}
                          />
                        </label>
                      </td>
                      <td className="num">{student.nis}</td>
                      <td>
                        <strong>{student.fullName}</strong>
                      </td>
                      <td>{clsName}</td>
                      <td>
                        <span className="status-tag" data-status={st}>
                          {getReportStatusLabel(st)}
                        </span>
                      </td>
                      <td className="num">
                        {totals.filledCount} / {subjects.length}
                      </td>
                      <td className="num">
                        {totals.filledCount > 0 ? totals.formattedAverage : '-'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {nonFinalSelectedCount > 0 && (
          <div className="form-status" data-tone="note" role="status">
            Catatan: {nonFinalSelectedCount} santri yang dipilih belum berstatus Siap cetak (masih
            Draft atau Belum dinilai).
          </div>
        )}

        <div className="form-actions form-actions-end">
          <button type="button" className="btn btn-quiet rapot-btn-sm" onClick={onClose}>
            Batal
          </button>
          <button
            type="button"
            className="btn btn-solid rapot-btn-sm"
            disabled={selectedIds.size === 0}
            onClick={handleConfirmPrint}
          >
            {selectedIds.size > 0
              ? `Cetak ${selectedIds.size} rapot (${selectedIds.size * 2} hal.)`
              : 'Pilih minimal 1 santri'}
          </button>
        </div>
      </div>
    </div>
  );
}
