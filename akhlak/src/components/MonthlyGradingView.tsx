import { useEffect, useMemo, useState } from 'react';
import { CheckCheck, RotateCcw, Save } from 'lucide-react';
import { akhlakApi } from '../services/akhlakApi';
import {
  AKHLAK_MONTHS,
  GRADE_BAND_LABELS,
  aspectAppliesToBand,
  getPeriodMonths,
} from '../services/akhlakLogic';
import type {
  AcademicYear,
  AkhlakBootstrap,
  PeriodMode,
  ScoreValue,
} from '../types/akhlak';

interface MonthlyGradingViewProps {
  data: AkhlakBootstrap;
  activeYear: AcademicYear | undefined;
  period: PeriodMode;
  initialStudentId?: string;
  initialClassId?: string;
  onRefresh: () => Promise<void>;
}

type GradingMode = 'student' | 'bulk';

function draftKey(studentId: string, aspectId: string, monthIndex: number): string {
  return `${studentId}::${aspectId}::${monthIndex}`;
}

export function MonthlyGradingView({
  data,
  activeYear,
  period,
  initialStudentId,
  initialClassId,
  onRefresh,
}: MonthlyGradingViewProps) {
  const [mode, setMode] = useState<GradingMode>('student');
  const [selectedClassId, setSelectedClassId] = useState(
    initialClassId || data.classes[0]?.id || '',
  );
  const [selectedStudentId, setSelectedStudentId] = useState(initialStudentId || '');
  const [selectedValueFilter, setSelectedValueFilter] = useState<string>('');
  const [selectedMonthIndex, setSelectedMonthIndex] = useState<number>(
    period === 'sem2' ? 7 : 1,
  );
  const [bulkValueId, setBulkValueId] = useState<string>(
    data.nobleValues.find((v) => v.isActive)?.id ?? '',
  );

  // Pending unsaved changes: key -> ScoreValue | null
  const [draft, setDraft] = useState<Map<string, ScoreValue | null>>(() => new Map());
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (initialClassId) setSelectedClassId(initialClassId);
    if (initialStudentId) {
      setSelectedStudentId(initialStudentId);
      setMode('student');
    }
  }, [initialClassId, initialStudentId]);

  const activeClassId = selectedClassId || data.classes[0]?.id || '';
  const activeClass = data.classes.find((c) => c.id === activeClassId);

  const studentsInClass = useMemo(
    () =>
      data.students
        .filter((s) => s.classId === activeClassId && s.status === 'active')
        .sort((a, b) => a.fullName.localeCompare(b.fullName)),
    [data.students, activeClassId],
  );

  const activeStudentId =
    studentsInClass.some((s) => s.id === selectedStudentId)
      ? selectedStudentId
      : (studentsInClass[0]?.id ?? '');

  const visibleMonths = useMemo(() => {
    const allowed = new Set(getPeriodMonths(period));
    return AKHLAK_MONTHS.filter((m) => allowed.has(m.index));
  }, [period]);

  const sortedValues = useMemo(
    () =>
      data.nobleValues
        .filter((nv) => nv.isActive)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [data.nobleValues],
  );

  const activeBulkValueId =
    sortedValues.some((v) => v.id === bulkValueId)
      ? bulkValueId
      : (sortedValues[0]?.id ?? '');

  const savedLookup = useMemo(() => {
    const map = new Map<string, ScoreValue>();
    if (!activeYear) return map;
    for (const sc of data.scores) {
      if (sc.academicYearId === activeYear.id) {
        map.set(draftKey(sc.studentId, sc.aspectId, sc.monthIndex), sc.score);
      }
    }
    return map;
  }, [data.scores, activeYear]);

  function getCellScore(studentId: string, aspectId: string, monthIndex: number): ScoreValue | null {
    const k = draftKey(studentId, aspectId, monthIndex);
    if (draft.has(k)) return draft.get(k) ?? null;
    return savedLookup.get(k) ?? null;
  }

  function setCellScore(
    studentId: string,
    aspectId: string,
    monthIndex: number,
    next: ScoreValue | null,
  ) {
    const k = draftKey(studentId, aspectId, monthIndex);
    const saved = savedLookup.get(k) ?? null;
    setDraft((prev) => {
      const copy = new Map(prev);
      if (next === saved) {
        copy.delete(k);
      } else {
        copy.set(k, next);
      }
      return copy;
    });
  }

  function cycleScore(studentId: string, aspectId: string, monthIndex: number) {
    const current = getCellScore(studentId, aspectId, monthIndex);
    const next: ScoreValue | null =
      current === null ? 3 : current === 3 ? 2 : current === 2 ? 1 : null;
    setCellScore(studentId, aspectId, monthIndex, next);
  }

  function fillRowMonths(studentId: string, aspectId: string, score: ScoreValue) {
    setDraft((prev) => {
      const copy = new Map(prev);
      for (const m of visibleMonths) {
        const k = draftKey(studentId, aspectId, m.index);
        const saved = savedLookup.get(k) ?? null;
        if (score === saved) copy.delete(k);
        else copy.set(k, score);
      }
      return copy;
    });
  }

  function fillBulkColumn(aspectId: string, score: ScoreValue) {
    setDraft((prev) => {
      const copy = new Map(prev);
      for (const stu of studentsInClass) {
        const k = draftKey(stu.id, aspectId, selectedMonthIndex);
        const saved = savedLookup.get(k) ?? null;
        if (score === saved) copy.delete(k);
        else copy.set(k, score);
      }
      return copy;
    });
  }

  async function handleSaveAll() {
    if (!activeYear || draft.size === 0) return;
    setError('');
    setMessage('');
    setSaving(true);
    try {
      const entries = Array.from(draft.entries()).map(([k, score]) => {
        const [studentId, aspectId, monthStr] = k.split('::');
        return {
          studentId,
          academicYearId: activeYear.id,
          aspectId,
          monthIndex: Number(monthStr),
          score,
        };
      });
      const res = await akhlakApi.saveScoresBatch(entries);
      setDraft(new Map());
      await onRefresh();
      setMessage(
        `Nilai bulanan tersimpan (${res.saved} sel disimpan${res.deleted > 0 ? `, ${res.deleted} dikosongkan` : ''}).`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan nilai bulanan.');
    } finally {
      setSaving(false);
    }
  }

  const studentModeGroups = useMemo(() => {
    if (!activeClass) return [];
    const values = selectedValueFilter
      ? sortedValues.filter((nv) => nv.id === selectedValueFilter)
      : sortedValues;
    return values
      .map((nv) => ({
        nobleValue: nv,
        aspects: data.aspects
          .filter(
            (a) =>
              a.nobleValueId === nv.id &&
              a.isActive &&
              aspectAppliesToBand(a, activeClass.gradeBand),
          )
          .sort((a, b) => a.sortOrder - b.sortOrder),
      }))
      .filter((g) => g.aspects.length > 0);
  }, [activeClass, sortedValues, selectedValueFilter, data.aspects]);

  const bulkAspects = useMemo(() => {
    if (!activeClass || !activeBulkValueId) return [];
    return data.aspects
      .filter(
        (a) =>
          a.nobleValueId === activeBulkValueId &&
          a.isActive &&
          aspectAppliesToBand(a, activeClass.gradeBand),
      )
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [activeClass, activeBulkValueId, data.aspects]);

  if (data.classes.length === 0) {
    return (
      <section className="ak-surface">
        <p className="ak-muted">
          Belum ada kelas terdaftar. Tambahkan kelas dan siswa terlebih dahulu pada menu Kelas & siswa.
        </p>
      </section>
    );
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

      {/* Toolbar atas */}
      <section className="ak-surface ak-stack-sm">
        <div className="ak-row-between">
          <div className="ak-segmented" role="group" aria-label="Mode input nilai">
            <button
              type="button"
              className="ak-seg-btn"
              aria-pressed={mode === 'student'}
              onClick={() => setMode('student')}
            >
              Matriks per siswa
            </button>
            <button
              type="button"
              className="ak-seg-btn"
              aria-pressed={mode === 'bulk'}
              onClick={() => setMode('bulk')}
            >
              Input massal per bulan
            </button>
          </div>

          <div className="ak-row">
            {draft.size > 0 && (
              <button
                type="button"
                className="ak-btn"
                onClick={() => setDraft(new Map())}
                disabled={saving}
              >
                <RotateCcw size={16} />
                Batalkan ({draft.size})
              </button>
            )}
            <button
              type="button"
              className="ak-btn ak-btn-primary"
              disabled={saving || draft.size === 0}
              onClick={handleSaveAll}
            >
              <Save size={16} />
              {saving
                ? 'Menyimpan...'
                : draft.size > 0
                  ? `Simpan ${draft.size} perubahan`
                  : 'Semua tersimpan'}
            </button>
          </div>
        </div>

        {mode === 'student' ? (
          <div className="ak-grid-3">
            <label className="ak-label">
              Kelas
              <select
                className="ak-select"
                value={activeClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
              >
                {data.classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name} ({GRADE_BAND_LABELS[cls.gradeBand]})
                  </option>
                ))}
              </select>
            </label>
            <label className="ak-label">
              Siswa ({studentsInClass.length})
              <select
                className="ak-select"
                value={activeStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
              >
                {studentsInClass.map((stu) => (
                  <option key={stu.id} value={stu.id}>
                    {stu.fullName} ({stu.nis})
                  </option>
                ))}
              </select>
            </label>
            <label className="ak-label">
              Filter Nilai Mulia
              <select
                className="ak-select"
                value={selectedValueFilter}
                onChange={(e) => setSelectedValueFilter(e.target.value)}
              >
                <option value="">Tampilkan semua 13 Nilai Mulia</option>
                {sortedValues.map((nv) => (
                  <option key={nv.id} value={nv.id}>
                    {nv.sortOrder}. {nv.title}
                  </option>
                ))}
              </select>
            </label>
          </div>
        ) : (
          <div className="ak-grid-3">
            <label className="ak-label">
              Kelas
              <select
                className="ak-select"
                value={activeClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
              >
                {data.classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name} ({GRADE_BAND_LABELS[cls.gradeBand]})
                  </option>
                ))}
              </select>
            </label>
            <label className="ak-label">
              Bulan penilaian
              <select
                className="ak-select"
                value={selectedMonthIndex}
                onChange={(e) => setSelectedMonthIndex(Number(e.target.value))}
              >
                {AKHLAK_MONTHS.map((m) => (
                  <option key={m.index} value={m.index}>
                    {m.name} (Semester {m.semester})
                  </option>
                ))}
              </select>
            </label>
            <label className="ak-label">
              Nilai Mulia
              <select
                className="ak-select"
                value={activeBulkValueId}
                onChange={(e) => setBulkValueId(e.target.value)}
              >
                {sortedValues.map((nv) => (
                  <option key={nv.id} value={nv.id}>
                    {nv.sortOrder}. {nv.title}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}

        <div className="ak-row">
          <span className="ak-badge ak-badge-warning">1 = Mulai berkembang</span>
          <span className="ak-badge">2 = Berkembang baik</span>
          <span className="ak-badge ak-badge-success">3 = Konsisten / membudaya</span>
          <span className="ak-muted">
            {mode === 'student'
              ? 'Klik sel bulan untuk mengganti nilai (kosong -> 3 -> 2 -> 1 -> kosong).'
              : 'Klik angka 1, 2, atau 3 pada tiap aspek; klik lagi angka aktif untuk mengosongkan.'}
          </span>
        </div>
      </section>

      {/* Tabel Input */}
      {studentsInClass.length === 0 ? (
        <section className="ak-surface">
          <p className="ak-muted">
            Belum ada siswa aktif di kelas {activeClass?.name ?? ''}. Tambahkan siswa terlebih dahulu.
          </p>
        </section>
      ) : mode === 'student' ? (
        <section className="ak-surface ak-stack-sm">
          <div className="ak-table-wrap">
            <table className="ak-table">
              <thead>
                <tr>
                  <th style={{ minWidth: '280px' }}>
                    Aspek Penilaian ({activeClass ? GRADE_BAND_LABELS[activeClass.gradeBand] : '-'})
                  </th>
                  {visibleMonths.map((m) => (
                    <th key={m.index} style={{ textAlign: 'center', width: '56px' }}>
                      {m.short}
                    </th>
                  ))}
                  <th style={{ width: '132px', textAlign: 'center' }}>Isi Cepat</th>
                </tr>
              </thead>
              <tbody>
                {studentModeGroups.map((group) => (
                  <FragmentGroup
                    key={group.nobleValue.id}
                    title={`${group.nobleValue.sortOrder}. ${group.nobleValue.title}`}
                    colSpan={visibleMonths.length + 2}
                    aspects={group.aspects}
                    visibleMonths={visibleMonths}
                    studentId={activeStudentId}
                    getCellScore={getCellScore}
                    onCycle={cycleScore}
                    onFillRow={fillRowMonths}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className="ak-surface ak-stack-sm">
          <div className="ak-table-wrap">
            <table className="ak-table">
              <thead>
                <tr>
                  <th style={{ minWidth: '200px' }}>Siswa ({studentsInClass.length})</th>
                  {bulkAspects.map((asp, idx) => (
                    <th key={asp.id} style={{ minWidth: '170px' }}>
                      <div>
                        Aspek {idx + 1}: {asp.text}
                      </div>
                      <button
                        type="button"
                        className="ak-btn ak-btn-sm"
                        style={{ marginTop: '6px' }}
                        onClick={() => fillBulkColumn(asp.id, 3)}
                      >
                        <CheckCheck size={14} />
                        Semua 3
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {studentsInClass.map((stu) => (
                  <tr key={stu.id}>
                    <td>
                      <strong>{stu.fullName}</strong>
                      <div className="ak-muted">{stu.nis}</div>
                    </td>
                    {bulkAspects.map((asp) => {
                      const val = getCellScore(stu.id, asp.id, selectedMonthIndex);
                      return (
                        <td key={asp.id}>
                          <div className="ak-score-btn-group">
                            {([1, 2, 3] as ScoreValue[]).map((num) => (
                              <button
                                key={num}
                                type="button"
                                className="ak-score-btn"
                                data-score={val === num ? String(num) : ''}
                                aria-pressed={val === num}
                                onClick={() =>
                                  setCellScore(
                                    stu.id,
                                    asp.id,
                                    selectedMonthIndex,
                                    val === num ? null : num,
                                  )
                                }
                              >
                                {num}
                              </button>
                            ))}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

interface FragmentGroupProps {
  title: string;
  colSpan: number;
  aspects: { id: string; text: string }[];
  visibleMonths: { index: number; name: string; short: string }[];
  studentId: string;
  getCellScore: (studentId: string, aspectId: string, monthIndex: number) => ScoreValue | null;
  onCycle: (studentId: string, aspectId: string, monthIndex: number) => void;
  onFillRow: (studentId: string, aspectId: string, score: ScoreValue) => void;
}

function FragmentGroup({
  title,
  colSpan,
  aspects,
  visibleMonths,
  studentId,
  getCellScore,
  onCycle,
  onFillRow,
}: FragmentGroupProps) {
  return (
    <>
      <tr className="ak-table-group-row">
        <td colSpan={colSpan}>{title}</td>
      </tr>
      {aspects.map((asp) => (
        <tr key={asp.id}>
          <td>{asp.text}</td>
          {visibleMonths.map((m) => {
            const val = getCellScore(studentId, asp.id, m.index);
            return (
              <td key={m.index} className="ak-score-cell">
                <button
                  type="button"
                  className="ak-score-btn"
                  data-score={val ? String(val) : ''}
                  aria-label={`${asp.text} bulan ${m.name}, nilai ${val ?? 'kosong'}`}
                  onClick={() => onCycle(studentId, asp.id, m.index)}
                >
                  {val ?? '-'}
                </button>
              </td>
            );
          })}
          <td className="ak-score-cell">
            <div className="ak-score-btn-group">
              <button
                type="button"
                className="ak-btn ak-btn-sm"
                title="Isi 2 semua bulan"
                onClick={() => onFillRow(studentId, asp.id, 2)}
              >
                2
              </button>
              <button
                type="button"
                className="ak-btn ak-btn-sm"
                title="Isi 3 semua bulan"
                onClick={() => onFillRow(studentId, asp.id, 3)}
              >
                3
              </button>
            </div>
          </td>
        </tr>
      ))}
    </>
  );
}
