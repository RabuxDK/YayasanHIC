import type {
  AttitudeLevel,
  InstitutionSettings,
  PredicateGrade,
  ReportCardData,
  ReportDisplayStatus,
  ReportStatus,
  SocialRatings,
  SpiritualRatings,
  StudentRecord,
  SubjectMaster,
} from '../../../types/rapot';
import {
  ATTITUDE_LEVELS,
  PREDICATE_OPTIONS,
  buildDefaultTeacherNote,
  buildSocialDescription,
  buildSpiritualDescription,
  buildSubjectDescription,
  calculatePredicate,
  calculateTotals,
  formatPredicateRangeSummary,
  getPredicateThresholds,
  getReportDisplayStatus,
  getReportStatusLabel,
} from '../../../services/rapotLogic';

interface Props {
  student: StudentRecord;
  report: ReportCardData;
  hasSavedReport?: boolean;
  savedStatus?: ReportDisplayStatus;
  subjects: SubjectMaster[];
  settings: InstitutionSettings;
  dirty: boolean;
  saving: boolean;
  validationError: string;
  onChange: (next: ReportCardData) => void;
  onSave: (status: ReportStatus) => void;
}

const SPIRITUAL_FIELDS: { key: keyof SpiritualRatings; label: string }[] = [
  { key: 'ibadah', label: 'Rutinitas beribadah' },
  { key: 'bersyukur', label: 'Sikap bersyukur' },
  { key: 'berdoa', label: 'Kebiasaan berdoa' },
  { key: 'toleransi', label: 'Toleransi beribadah' },
];

const SOCIAL_FIELDS: { key: keyof SocialRatings; label: string }[] = [
  { key: 'santun', label: 'Sikap santun' },
  { key: 'jujur', label: 'Sikap jujur' },
  { key: 'disiplin', label: 'Sikap disiplin' },
  { key: 'responsif', label: 'Sikap responsif' },
  { key: 'peduli', label: 'Sikap peduli' },
  { key: 'tanggungJawab', label: 'Tanggung jawab' },
];

export function RapotEditorForm({
  student,
  report,
  hasSavedReport = true,
  savedStatus,
  subjects,
  settings,
  dirty,
  saving,
  validationError,
  onChange,
  onSave,
}: Props) {
  const totals = calculateTotals(report.scores);
  const currentStatus = savedStatus ?? getReportDisplayStatus(report);
  const thresholds = getPredicateThresholds(settings);
  const subjectTemplateMap = new Map(subjects.map((s) => [s.id, s.competencyTemplate]));
  const hasOutdatedPredicates = report.scores.some(
    (item) =>
      item.score !== null &&
      item.predicate !== calculatePredicate(item.score, item.kkm, thresholds),
  );
  const sortedScores = [...report.scores].sort((a, b) => a.sortOrder - b.sortOrder);

  function updateSpiritual(key: keyof SpiritualRatings, value: AttitudeLevel) {
    const nextRatings = { ...report.spiritualRatings, [key]: value };
    onChange({
      ...report,
      spiritualRatings: nextRatings,
      spiritualDesc: report.spiritualManual
        ? report.spiritualDesc
        : buildSpiritualDescription(student.fullName, nextRatings, settings.spiritualTemplate),
    });
  }

  function updateSocial(key: keyof SocialRatings, value: AttitudeLevel) {
    const nextRatings = { ...report.socialRatings, [key]: value };
    onChange({
      ...report,
      socialRatings: nextRatings,
      socialDesc: report.socialManual
        ? report.socialDesc
        : buildSocialDescription(student.fullName, nextRatings, settings.socialTemplate),
    });
  }

  function updateScore(subjectId: string, rawValue: string) {
    const parsed = rawValue === '' ? null : Number(rawValue);
    const clamped =
      parsed === null || Number.isNaN(parsed)
        ? null
        : Math.max(0, Math.min(100, Math.round(parsed)));

    const nextScores = report.scores.map((item) => {
      if (item.subjectId !== subjectId) return item;
      const predicate = calculatePredicate(clamped, item.kkm, thresholds);
      const template = subjectTemplateMap.get(subjectId) ?? '';
      return {
        ...item,
        score: clamped,
        predicate,
        description: item.isManualDesc
          ? item.description
          : buildSubjectDescription(
              student.fullName,
              predicate,
              template,
              settings.subjectPatternTemplate,
            ),
      };
    });

    onChange({ ...report, scores: nextScores });
  }

  function updateKkm(subjectId: string, rawValue: string) {
    const parsed = Number(rawValue);
    const nextKkm = Number.isNaN(parsed) ? 70 : Math.max(1, Math.min(100, Math.round(parsed)));
    const nextScores = report.scores.map((item) => {
      if (item.subjectId !== subjectId) return item;
      const predicate = calculatePredicate(item.score, nextKkm, thresholds);
      const template = subjectTemplateMap.get(subjectId) ?? '';
      return {
        ...item,
        kkm: nextKkm,
        predicate,
        description: item.isManualDesc
          ? item.description
          : buildSubjectDescription(
              student.fullName,
              predicate,
              template,
              settings.subjectPatternTemplate,
            ),
      };
    });
    onChange({ ...report, scores: nextScores });
  }

  function recalculateAllPredicates() {
    const nextScores = report.scores.map((item) => {
      if (item.score === null) return item;
      const predicate = calculatePredicate(item.score, item.kkm, thresholds);
      const template = subjectTemplateMap.get(item.subjectId) ?? '';
      return {
        ...item,
        predicate,
        description: item.isManualDesc
          ? item.description
          : buildSubjectDescription(
              student.fullName,
              predicate,
              template,
              settings.subjectPatternTemplate,
            ),
      };
    });
    onChange({ ...report, scores: nextScores });
  }

  function updateScoreDesc(subjectId: string, text: string, manual: boolean) {
    const template = subjectTemplateMap.get(subjectId) ?? '';
    const nextScores = report.scores.map((item) => {
      if (item.subjectId !== subjectId) return item;
      return {
        ...item,
        isManualDesc: manual,
        description: manual
          ? text
          : buildSubjectDescription(
              student.fullName,
              item.predicate,
              template,
              settings.subjectPatternTemplate,
            ),
      };
    });
    onChange({ ...report, scores: nextScores });
  }

  function parseNonNegativeInt(raw: string): number {
    const n = Number(raw);
    if (raw === '' || Number.isNaN(n) || n < 0) return 0;
    return Math.floor(n);
  }

  return (
    <div className="wb-panel" aria-label={`Formulir penilaian ${student.fullName}`}>
      {/* C. Pengetahuan & Keterampilan (Tabel Nilai Utama di bagian atas) */}
      <section className="wb-section" aria-labelledby="sec-nilai">
        <div className="wb-section-head">
          <div>
            <h2 id="sec-nilai">C. Pengetahuan dan Keterampilan</h2>
            <p>
              Rentang predikat: {formatPredicateRangeSummary(thresholds)}. Isi nilai 0 sampai 100
              untuk menyusun predikat dan deskripsi secara otomatis.
            </p>
          </div>
          {hasOutdatedPredicates && (
            <button
              type="button"
              className="wb-inline-btn"
              onClick={recalculateAllPredicates}
            >
              Sesuaikan predikat ke batas terbaru
            </button>
          )}
        </div>

        <div className="mgr-table-wrap">
          <table className="mgr-table er-sheet-table">
            <thead>
              <tr>
                <th style={{ width: '44px' }}>No</th>
                <th style={{ minWidth: '180px' }}>Muatan pelajaran</th>
                <th style={{ width: '88px' }}>KKM</th>
                <th style={{ width: '96px' }}>Nilai</th>
                <th style={{ width: '80px' }}>Predikat</th>
                <th style={{ minWidth: '300px' }}>Deskripsi capaian</th>
              </tr>
            </thead>
            <tbody>
              {sortedScores.map((item, idx) => (
                <tr key={item.subjectId}>
                  <td className="num">{idx + 1}</td>
                  <td>
                    <strong>{item.subjectName}</strong>
                    <div className="er-cell-sub">
                      {item.isManualDesc ? 'Deskripsi manual' : 'Deskripsi otomatis'}
                    </div>
                  </td>
                  <td>
                    <input
                      id={`kkm-${item.subjectId}`}
                      type="number"
                      min={1}
                      max={100}
                      aria-label={`KKM ${item.subjectName}`}
                      className="input num er-cell-input er-cell-score"
                      value={item.kkm}
                      onChange={(e) => updateKkm(item.subjectId, e.target.value)}
                    />
                  </td>
                  <td>
                    <input
                      id={`val-${item.subjectId}`}
                      type="number"
                      min={0}
                      max={100}
                      placeholder="0-100"
                      aria-label={`Nilai ${item.subjectName}`}
                      className="input num er-cell-input er-cell-score"
                      value={item.score ?? ''}
                      onChange={(e) => updateScore(item.subjectId, e.target.value)}
                    />
                  </td>
                  <td>
                    <span
                      className="er-pred-badge"
                      data-pred={item.predicate || 'empty'}
                      aria-label={`Predikat ${item.subjectName}`}
                    >
                      {item.predicate || '-'}
                    </span>
                  </td>
                  <td>
                    <div className="er-desc-cell">
                      <textarea
                        aria-label={`Deskripsi ${item.subjectName}`}
                        className="input er-cell-textarea"
                        rows={2}
                        value={item.description}
                        readOnly={!item.isManualDesc}
                        onChange={(e) => updateScoreDesc(item.subjectId, e.target.value, true)}
                      />
                      <button
                        type="button"
                        className="er-mini-link"
                        onClick={() =>
                          updateScoreDesc(item.subjectId, item.description, !item.isManualDesc)
                        }
                      >
                        {item.isManualDesc ? 'Reset ke kalimat otomatis' : 'Edit deskripsi manual'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="er-table-summary-row">
                <td colSpan={3}>
                  <strong>Jumlah nilai &amp; rata-rata ({totals.filledCount}/{sortedScores.length} mapel terisi)</strong>
                </td>
                <td className="num">
                  <strong>{totals.filledCount > 0 ? totals.total : '-'}</strong>
                </td>
                <td className="num">
                  <strong>{totals.filledCount > 0 ? totals.formattedAverage : '-'}</strong>
                </td>
                <td>
                  <span className="field-hint">
                    Otomatis dicetak pada baris rekapitulasi Bagian C rapot A4.
                  </span>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* B. Capaian Al-Qur'an (Tabel 2 Baris) */}
      <section className="wb-section" aria-labelledby="sec-quran">
        <div className="wb-section-head">
          <div>
            <h2 id="sec-quran">B. Capaian Al-Qur&apos;an</h2>
            <p>Isi capaian terakhir tahsin dan hafalan tahfidz santri pada semester ini.</p>
          </div>
        </div>

        <div className="mgr-table-wrap">
          <table className="mgr-table er-sheet-table">
            <thead>
              <tr>
                <th style={{ width: '130px' }}>Bidang</th>
                <th style={{ minWidth: '220px' }}>Capaian (Jilid / Surah)</th>
                <th style={{ width: '150px' }}>Halaman / Ayat</th>
                <th style={{ width: '112px' }}>Predikat</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong>Tahsin</strong>
                  <div className="er-cell-sub">Bacaan Al-Qur&apos;an</div>
                </td>
                <td>
                  <input
                    id="tahsin-capaian"
                    type="text"
                    aria-label="Capaian Tahsin (Jilid atau Surah)"
                    className="input er-cell-input"
                    placeholder="Contoh: Tilawati Jilid 3"
                    value={report.tahsinCapaian}
                    onChange={(e) => onChange({ ...report, tahsinCapaian: e.target.value })}
                  />
                </td>
                <td>
                  <input
                    id="tahsin-hal"
                    type="text"
                    aria-label="Halaman atau Ayat Tahsin"
                    className="input er-cell-input"
                    placeholder="Contoh: 18"
                    value={report.tahsinHalAyat}
                    onChange={(e) => onChange({ ...report, tahsinHalAyat: e.target.value })}
                  />
                </td>
                <td>
                  <select
                    id="tahsin-pred"
                    aria-label="Predikat Tahsin"
                    className="input er-cell-input"
                    value={report.tahsinPredicate}
                    onChange={(e) =>
                      onChange({
                        ...report,
                        tahsinPredicate: e.target.value as PredicateGrade | '',
                      })
                    }
                  >
                    <option value="">-</option>
                    {PREDICATE_OPTIONS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Tahfidz</strong>
                  <div className="er-cell-sub">Hafalan Al-Qur&apos;an</div>
                </td>
                <td>
                  <input
                    id="tahfidz-capaian"
                    type="text"
                    aria-label="Capaian Tahfidz (Surah)"
                    className="input er-cell-input"
                    placeholder="Contoh: Q.S. An-Nas"
                    value={report.tahfidzCapaian}
                    onChange={(e) => onChange({ ...report, tahfidzCapaian: e.target.value })}
                  />
                </td>
                <td>
                  <input
                    id="tahfidz-ayat"
                    type="text"
                    aria-label="Ayat Tahfidz"
                    className="input er-cell-input"
                    placeholder="Contoh: 1-6"
                    value={report.tahfidzAyat}
                    onChange={(e) => onChange({ ...report, tahfidzAyat: e.target.value })}
                  />
                </td>
                <td>
                  <select
                    id="tahfidz-pred"
                    aria-label="Predikat Tahfidz"
                    className="input er-cell-input"
                    value={report.tahfidzPredicate}
                    onChange={(e) =>
                      onChange({
                        ...report,
                        tahfidzPredicate: e.target.value as PredicateGrade | '',
                      })
                    }
                  >
                    <option value="">-</option>
                    {PREDICATE_OPTIONS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* A. Penilaian Sikap (Tabel Indikator Spiritual & Sosial Berdampingan) */}
      <section className="wb-section" aria-labelledby="sec-sikap">
        <div className="wb-section-head">
          <div>
            <h2 id="sec-sikap">A. Penilaian Sikap</h2>
            <p>Pilih predikat tiap indikator agar kalimat deskripsi tersusun otomatis.</p>
          </div>
        </div>

        <div className="settings-split">
          <div className="er-subpanel">
            <div className="wb-section-head">
              <h3>1. Sikap Spiritual</h3>
              <button
                type="button"
                className="wb-inline-btn"
                onClick={() =>
                  onChange({
                    ...report,
                    spiritualManual: !report.spiritualManual,
                    spiritualDesc: report.spiritualManual
                      ? buildSpiritualDescription(
                          student.fullName,
                          report.spiritualRatings,
                          settings.spiritualTemplate,
                        )
                      : report.spiritualDesc,
                  })
                }
              >
                {report.spiritualManual ? 'Gunakan kalimat otomatis' : 'Edit kalimat manual'}
              </button>
            </div>
            <div className="mgr-table-wrap">
              <table className="mgr-table mgr-table--compact er-sheet-table">
                <thead>
                  <tr>
                    <th>Indikator sikap spiritual</th>
                    <th style={{ width: '160px' }}>Penilaian</th>
                  </tr>
                </thead>
                <tbody>
                  {SPIRITUAL_FIELDS.map((item) => (
                    <tr key={item.key}>
                      <td>
                        <label htmlFor={`sp-${item.key}`}>{item.label}</label>
                      </td>
                      <td>
                        <select
                          id={`sp-${item.key}`}
                          className="input er-cell-input"
                          value={report.spiritualRatings[item.key]}
                          onChange={(e) =>
                            updateSpiritual(item.key, e.target.value as AttitudeLevel)
                          }
                        >
                          {ATTITUDE_LEVELS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <textarea
              aria-label="Deskripsi sikap spiritual"
              className="input er-cell-textarea"
              rows={3}
              value={report.spiritualDesc}
              readOnly={!report.spiritualManual}
              onChange={(e) =>
                onChange({ ...report, spiritualDesc: e.target.value, spiritualManual: true })
              }
            />
          </div>

          <div className="er-subpanel">
            <div className="wb-section-head">
              <h3>2. Sikap Sosial</h3>
              <button
                type="button"
                className="wb-inline-btn"
                onClick={() =>
                  onChange({
                    ...report,
                    socialManual: !report.socialManual,
                    socialDesc: report.socialManual
                      ? buildSocialDescription(
                          student.fullName,
                          report.socialRatings,
                          settings.socialTemplate,
                        )
                      : report.socialDesc,
                  })
                }
              >
                {report.socialManual ? 'Gunakan kalimat otomatis' : 'Edit kalimat manual'}
              </button>
            </div>
            <div className="mgr-table-wrap">
              <table className="mgr-table mgr-table--compact er-sheet-table">
                <thead>
                  <tr>
                    <th>Indikator sikap sosial</th>
                    <th style={{ width: '160px' }}>Penilaian</th>
                  </tr>
                </thead>
                <tbody>
                  {SOCIAL_FIELDS.map((item) => (
                    <tr key={item.key}>
                      <td>
                        <label htmlFor={`so-${item.key}`}>{item.label}</label>
                      </td>
                      <td>
                        <select
                          id={`so-${item.key}`}
                          className="input er-cell-input"
                          value={report.socialRatings[item.key]}
                          onChange={(e) => updateSocial(item.key, e.target.value as AttitudeLevel)}
                        >
                          {ATTITUDE_LEVELS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <textarea
              aria-label="Deskripsi sikap sosial"
              className="input er-cell-textarea"
              rows={3}
              value={report.socialDesc}
              readOnly={!report.socialManual}
              onChange={(e) =>
                onChange({ ...report, socialDesc: e.target.value, socialManual: true })
              }
            />
          </div>
        </div>
      </section>

      {/* D. Catatan Guru & E. Absensi Kehadiran */}
      <section className="wb-section" aria-labelledby="sec-catatan">
        <div className="er-note-absen-grid">
          <div className="er-subpanel">
            <div className="wb-section-head">
              <div>
                <h2 id="sec-catatan">D. Catatan Guru</h2>
                <p>Tampil pada bagian atas halaman kedua rapot.</p>
              </div>
              <button
                type="button"
                className="wb-inline-btn"
                onClick={() =>
                  onChange({
                    ...report,
                    teacherNote: buildDefaultTeacherNote(
                      student.nickname || student.fullName,
                      settings.defaultNoteTemplate,
                      student.fullName,
                    ),
                  })
                }
              >
                Pakai template doa
              </button>
            </div>

            <div className="field">
              <label htmlFor="teacher-note">Isi catatan</label>
              <textarea
                id="teacher-note"
                className="input"
                rows={4}
                value={report.teacherNote}
                onChange={(e) => onChange({ ...report, teacherNote: e.target.value })}
              />
            </div>
          </div>

          <div className="er-subpanel">
            <div className="wb-section-head">
              <div>
                <h2 id="sec-absen">E. Absensi Kehadiran</h2>
                <p>Nilai 0 otomatis dicetak sebagai tanda strip (-).</p>
              </div>
            </div>

            <div className="mgr-table-wrap">
              <table className="mgr-table mgr-table--compact er-sheet-table">
                <thead>
                  <tr>
                    <th>Keterangan</th>
                    <th style={{ width: '110px' }}>Jumlah hari</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>
                      <label htmlFor="abs-sakit">Sakit</label>
                    </td>
                    <td>
                      <input
                        id="abs-sakit"
                        type="number"
                        min={0}
                        className="input num er-cell-input er-cell-score"
                        value={report.sickDays}
                        onChange={(e) =>
                          onChange({ ...report, sickDays: parseNonNegativeInt(e.target.value) })
                        }
                      />
                    </td>
                  </tr>
                  <tr>
                    <td>
                      <label htmlFor="abs-izin">Izin</label>
                    </td>
                    <td>
                      <input
                        id="abs-izin"
                        type="number"
                        min={0}
                        className="input num er-cell-input er-cell-score"
                        value={report.permitDays}
                        onChange={(e) =>
                          onChange({ ...report, permitDays: parseNonNegativeInt(e.target.value) })
                        }
                      />
                    </td>
                  </tr>
                  <tr>
                    <td>
                      <label htmlFor="abs-alpha">Tanpa keterangan</label>
                    </td>
                    <td>
                      <input
                        id="abs-alpha"
                        type="number"
                        min={0}
                        className="input num er-cell-input er-cell-score"
                        value={report.absentDays}
                        onChange={(e) =>
                          onChange({ ...report, absentDays: parseNonNegativeInt(e.target.value) })
                        }
                      />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {validationError && (
        <div className="form-status" data-tone="error" role="alert">
          Periksa isian: {validationError}
        </div>
      )}

      <div className="wb-save-bar">
        <span className="field-hint">
          {dirty
            ? 'Ada perubahan yang belum disimpan.'
            : !hasSavedReport
              ? 'Status: Belum dinilai (belum disimpan).'
              : `Tersimpan (${getReportStatusLabel(currentStatus)}).`}
        </span>
        <div className="wb-save-actions">
          <button
            type="button"
            className="btn btn-quiet rapot-btn-sm"
            disabled={saving}
            aria-busy={saving}
            onClick={() => onSave('draft')}
          >
            {saving ? 'Menyimpan...' : 'Simpan draft'}
          </button>
          <button
            type="button"
            className="btn rapot-btn-primary rapot-btn-sm"
            disabled={saving}
            aria-busy={saving}
            onClick={() => onSave('final')}
          >
            {saving ? 'Menyimpan...' : 'Tandai siap cetak'}
          </button>
        </div>
      </div>
    </div>
  );
}
