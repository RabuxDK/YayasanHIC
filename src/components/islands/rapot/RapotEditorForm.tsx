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
      {/* A. Penilaian Sikap */}
      <section className="wb-section" aria-labelledby="sec-sikap">
        <div className="wb-section-head">
          <div>
            <h2 id="sec-sikap">A. Penilaian Sikap</h2>
            <p>Pilih predikat tiap indikator agar kalimat deskripsi tersusun otomatis.</p>
          </div>
        </div>

        <div className="field">
          <div className="wb-section-head">
            <span className="field-label">1. Sikap Spiritual</span>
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
          <div className="attitude-grid">
            {SPIRITUAL_FIELDS.map((item) => (
              <div key={item.key} className="field">
                <label htmlFor={`sp-${item.key}`}>{item.label}</label>
                <select
                  id={`sp-${item.key}`}
                  className="input"
                  value={report.spiritualRatings[item.key]}
                  onChange={(e) => updateSpiritual(item.key, e.target.value as AttitudeLevel)}
                >
                  {ATTITUDE_LEVELS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
          <textarea
            aria-label="Deskripsi sikap spiritual"
            className="input"
            value={report.spiritualDesc}
            readOnly={!report.spiritualManual}
            onChange={(e) =>
              onChange({ ...report, spiritualDesc: e.target.value, spiritualManual: true })
            }
          />
        </div>

        <div className="field">
          <div className="wb-section-head">
            <span className="field-label">2. Sikap Sosial</span>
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
          <div className="attitude-grid">
            {SOCIAL_FIELDS.map((item) => (
              <div key={item.key} className="field">
                <label htmlFor={`so-${item.key}`}>{item.label}</label>
                <select
                  id={`so-${item.key}`}
                  className="input"
                  value={report.socialRatings[item.key]}
                  onChange={(e) => updateSocial(item.key, e.target.value as AttitudeLevel)}
                >
                  {ATTITUDE_LEVELS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
          <textarea
            aria-label="Deskripsi sikap sosial"
            className="input"
            value={report.socialDesc}
            readOnly={!report.socialManual}
            onChange={(e) =>
              onChange({ ...report, socialDesc: e.target.value, socialManual: true })
            }
          />
        </div>
      </section>

      {/* B. Capaian Al-Qur'an */}
      <section className="wb-section" aria-labelledby="sec-quran">
        <div className="wb-section-head">
          <div>
            <h2 id="sec-quran">B. Capaian Al-Qur&apos;an</h2>
            <p>Isi capaian terakhir tahsin dan hafalan tahfidz santri pada semester ini.</p>
          </div>
        </div>

        <div className="quran-pair">
          <div className="quran-group">
            <h3>Tahsin</h3>
            <div className="field">
              <label htmlFor="tahsin-capaian">Capaian (Jilid / Surah)</label>
              <input
                id="tahsin-capaian"
                type="text"
                className="input"
                placeholder="Contoh: Tilawati Jilid 3"
                value={report.tahsinCapaian}
                onChange={(e) => onChange({ ...report, tahsinCapaian: e.target.value })}
              />
            </div>
            <div className="quran-subrow">
              <div className="field">
                <label htmlFor="tahsin-hal">Hal/Ayat</label>
                <input
                  id="tahsin-hal"
                  type="text"
                  className="input"
                  placeholder="Contoh: 18"
                  value={report.tahsinHalAyat}
                  onChange={(e) => onChange({ ...report, tahsinHalAyat: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="tahsin-pred">Predikat</label>
                <select
                  id="tahsin-pred"
                  className="input"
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
              </div>
            </div>
          </div>

          <div className="quran-group">
            <h3>Tahfidz</h3>
            <div className="field">
              <label htmlFor="tahfidz-capaian">Capaian (Surah)</label>
              <input
                id="tahfidz-capaian"
                type="text"
                className="input"
                placeholder="Contoh: Q.S. An-Nas"
                value={report.tahfidzCapaian}
                onChange={(e) => onChange({ ...report, tahfidzCapaian: e.target.value })}
              />
            </div>
            <div className="quran-subrow">
              <div className="field">
                <label htmlFor="tahfidz-ayat">Ayat</label>
                <input
                  id="tahfidz-ayat"
                  type="text"
                  className="input"
                  placeholder="Contoh: 1-6"
                  value={report.tahfidzAyat}
                  onChange={(e) => onChange({ ...report, tahfidzAyat: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="tahfidz-pred">Predikat</label>
                <select
                  id="tahfidz-pred"
                  className="input"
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
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* C. Pengetahuan & Keterampilan */}
      <section className="wb-section" aria-labelledby="sec-nilai">
        <div className="wb-section-head">
          <div>
            <h2 id="sec-nilai">C. Pengetahuan dan Keterampilan</h2>
            <p>Rentang predikat: {formatPredicateRangeSummary(thresholds)}.</p>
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

        <div className="score-list">
          {[...report.scores]
            .sort((a, b) => a.sortOrder - b.sortOrder)
            .map((item, idx) => (
              <div key={item.subjectId} className="score-item">
                <div className="score-item-top">
                  <div className="score-subject-title">
                    <strong>
                      {idx + 1}. {item.subjectName}
                    </strong>
                    <span>Predikat dan deskripsi otomatis mengikuti nilai.</span>
                  </div>

                  <div className="field">
                    <label htmlFor={`kkm-${item.subjectId}`}>KKM</label>
                    <input
                      id={`kkm-${item.subjectId}`}
                      type="number"
                      min={1}
                      max={100}
                      className="input num"
                      value={item.kkm}
                      onChange={(e) => updateKkm(item.subjectId, e.target.value)}
                    />
                  </div>

                  <div className="field">
                    <label htmlFor={`val-${item.subjectId}`}>Nilai</label>
                    <input
                      id={`val-${item.subjectId}`}
                      type="number"
                      min={0}
                      max={100}
                      className="input num"
                      placeholder="0-100"
                      value={item.score ?? ''}
                      onChange={(e) => updateScore(item.subjectId, e.target.value)}
                    />
                  </div>

                  <div className="field">
                    <span className="field-label">Predikat</span>
                    <div className="score-predicate-box" aria-label={`Predikat ${item.subjectName}`}>
                      {item.predicate || '-'}
                    </div>
                  </div>
                </div>

                <div className="score-desc-row">
                  <div className="score-desc-bar">
                    <span>
                      {item.isManualDesc ? 'Mode deskripsi manual' : 'Deskripsi otomatis'}
                    </span>
                    <button
                      type="button"
                      className="wb-inline-btn"
                      onClick={() =>
                        updateScoreDesc(item.subjectId, item.description, !item.isManualDesc)
                      }
                    >
                      {item.isManualDesc ? 'Reset ke otomatis' : 'Edit manual'}
                    </button>
                  </div>
                  <textarea
                    aria-label={`Deskripsi ${item.subjectName}`}
                    className="input"
                    rows={2}
                    value={item.description}
                    readOnly={!item.isManualDesc}
                    onChange={(e) => updateScoreDesc(item.subjectId, e.target.value, true)}
                  />
                </div>
              </div>
            ))}
        </div>

        <div className="score-totals" aria-live="polite">
          <div className="score-total-cell">
            <span>Jumlah nilai</span>
            <strong>{totals.filledCount > 0 ? totals.total : '-'}</strong>
          </div>
          <div className="score-total-cell">
            <span>Nilai rata-rata</span>
            <strong>{totals.filledCount > 0 ? totals.formattedAverage : '-'}</strong>
          </div>
        </div>
      </section>

      {/* D. Catatan */}
      <section className="wb-section" aria-labelledby="sec-catatan">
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
      </section>

      {/* E. Absensi */}
      <section className="wb-section" aria-labelledby="sec-absen">
        <div className="wb-section-head">
          <div>
            <h2 id="sec-absen">E. Absensi Kehadiran</h2>
            <p>Angka 0 otomatis dicetak sebagai tanda strip (-) di lembaran rapot.</p>
          </div>
        </div>

        <div className="attendance-grid">
          <div className="field">
            <label htmlFor="abs-sakit">Sakit</label>
            <input
              id="abs-sakit"
              type="number"
              min={0}
              className="input num"
              value={report.sickDays}
              onChange={(e) =>
                onChange({ ...report, sickDays: parseNonNegativeInt(e.target.value) })
              }
            />
          </div>
          <div className="field">
            <label htmlFor="abs-izin">Izin</label>
            <input
              id="abs-izin"
              type="number"
              min={0}
              className="input num"
              value={report.permitDays}
              onChange={(e) =>
                onChange({ ...report, permitDays: parseNonNegativeInt(e.target.value) })
              }
            />
          </div>
          <div className="field">
            <label htmlFor="abs-alpha">Tanpa keterangan</label>
            <input
              id="abs-alpha"
              type="number"
              min={0}
              className="input num"
              value={report.absentDays}
              onChange={(e) =>
                onChange({ ...report, absentDays: parseNonNegativeInt(e.target.value) })
              }
            />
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
