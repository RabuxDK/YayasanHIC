import { useState } from 'react';
import type { FormEvent } from 'react';
import type {
  InstitutionSettings,
  PredicateGrade,
  SubjectMaster,
} from '../../../types/rapot';
import {
  DEFAULT_SOCIAL_TEMPLATE,
  DEFAULT_SPIRITUAL_TEMPLATE,
  PREDICATE_OPTIONS,
  buildDefaultTeacherNote,
  buildSocialDescription,
  buildSpiritualDescription,
  buildSubjectDescription,
} from '../../../services/rapotLogic';
import { DEFAULT_NOTE_TEMPLATE, SEED_SUBJECTS } from '../../../data/rapotSeed';

interface Props {
  settings: InstitutionSettings;
  subjects: SubjectMaster[];
  sampleStudentName: string;
  onSaveTemplates: (params: {
    settings: InstitutionSettings;
    subjects: SubjectMaster[];
  }) => Promise<void>;
}

const SAMPLE_SPIRITUAL = {
  ibadah: 'baik' as const,
  bersyukur: 'baik' as const,
  berdoa: 'baik' as const,
  toleransi: 'baik' as const,
};

const SAMPLE_SOCIAL = {
  santun: 'baik' as const,
  jujur: 'baik' as const,
  disiplin: 'baik' as const,
  responsif: 'baik' as const,
  peduli: 'baik' as const,
  tanggungJawab: 'baik' as const,
};

export function TemplateManager({
  settings,
  subjects,
  sampleStudentName,
  onSaveTemplates,
}: Props) {
  const [previewName, setPreviewName] = useState(sampleStudentName || 'Rasya Hafidz Aurino');
  const [previewPredicate, setPreviewPredicate] = useState<PredicateGrade>('B');

  const [spiritualTemplate, setSpiritualTemplate] = useState(settings.spiritualTemplate);
  const [socialTemplate, setSocialTemplate] = useState(settings.socialTemplate);
  const [noteTemplate, setNoteTemplate] = useState(settings.defaultNoteTemplate);
  const [subjectDrafts, setSubjectDrafts] = useState<SubjectMaster[]>(() =>
    [...subjects].sort((a, b) => a.sortOrder - b.sortOrder),
  );
  const [saving, setSaving] = useState(false);

  function updateSubjectTemplate(subjectId: string, nextText: string) {
    setSubjectDrafts((prev) =>
      prev.map((item) =>
        item.id === subjectId ? { ...item, competencyTemplate: nextText } : item,
      ),
    );
  }

  function appendToken(current: string, token: string): string {
    const needsSpace = current.length > 0 && !/\s$/.test(current);
    return `${current}${needsSpace ? ' ' : ''}${token}`;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      await onSaveTemplates({
        settings: {
          ...settings,
          spiritualTemplate: spiritualTemplate.trim() || DEFAULT_SPIRITUAL_TEMPLATE,
          socialTemplate: socialTemplate.trim() || DEFAULT_SOCIAL_TEMPLATE,
          defaultNoteTemplate: noteTemplate.trim() || DEFAULT_NOTE_TEMPLATE,
        },
        subjects: subjectDrafts,
      });
    } finally {
      setSaving(false);
    }
  }

  const seedSubjectMap = new Map(SEED_SUBJECTS.map((s) => [s.id, s.competencyTemplate]));

  return (
    <form className="mgr-grid rapot-no-print" onSubmit={handleSubmit}>
      <div className="mgr-header">
        <div className="wb-heading">
          <h1>Template deskripsi rapot</h1>
          <p>
            Gunakan <code>{'{nama}'}</code> agar nama santri otomatis terisi di setiap deskripsi
            sikap, muatan pelajaran, dan catatan guru.
          </p>
        </div>
        <div className="mgr-actions">
          <button
            type="submit"
            className="btn btn-solid rapot-btn-sm"
            disabled={saving}
            aria-busy={saving}
          >
            {saving ? 'Menyimpan...' : 'Simpan semua template'}
          </button>
        </div>
      </div>

      {/* Panel simulasi pratinjau */}
      <section className="wb-panel" aria-labelledby="tpl-sim-title">
        <div className="wb-section-head">
          <div>
            <h2 id="tpl-sim-title">Uji pratinjau variabel</h2>
            <p>
              Ketik nama santri contoh di bawah untuk langsung melihat hasil pengisian{' '}
              <code>{'{nama}'}</code> dan <code>{'{predikat}'}</code>.
            </p>
          </div>
        </div>
        <div className="field-row">
          <div className="field">
            <label htmlFor="tpl-preview-name">Nama santri untuk uji pratinjau</label>
            <input
              id="tpl-preview-name"
              type="text"
              className="input"
              value={previewName}
              onChange={(e) => setPreviewName(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="tpl-preview-pred">Predikat contoh (untuk mapel)</label>
            <select
              id="tpl-preview-pred"
              className="input"
              value={previewPredicate}
              onChange={(e) => setPreviewPredicate(e.target.value as PredicateGrade)}
            >
              {PREDICATE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  Predikat {opt}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Template Sikap Spiritual & Sosial */}
      <div className="settings-split">
        <section className="wb-panel" aria-labelledby="tpl-spiritual-title">
          <div className="wb-section-head">
            <div>
              <h2 id="tpl-spiritual-title">A.1 Sikap Spiritual</h2>
              <p>
                Variabel: <code>{'{nama}'}</code>, <code>{'{ibadah}'}</code>,{' '}
                <code>{'{bersyukur}'}</code>, <code>{'{berdoa}'}</code>,{' '}
                <code>{'{toleransi}'}</code>.
              </p>
            </div>
            <button
              type="button"
              className="wb-inline-btn"
              onClick={() => setSpiritualTemplate(DEFAULT_SPIRITUAL_TEMPLATE)}
            >
              Reset bawaan
            </button>
          </div>

          <div className="tpl-token-bar" role="group" aria-label="Sisipkan variabel sikap spiritual">
            {['{nama}', '{ibadah}', '{bersyukur}', '{berdoa}', '{toleransi}'].map((tok) => (
              <button
                key={tok}
                type="button"
                className="tpl-token-btn"
                onClick={() => setSpiritualTemplate((prev) => appendToken(prev, tok))}
              >
                + {tok}
              </button>
            ))}
          </div>

          <div className="field">
            <label htmlFor="tpl-spiritual-input">Template kalimat spiritual</label>
            <textarea
              id="tpl-spiritual-input"
              className="input"
              rows={3}
              value={spiritualTemplate}
              onChange={(e) => setSpiritualTemplate(e.target.value)}
            />
          </div>

          <div className="tpl-preview-box">
            <span className="tpl-preview-label">Hasil pratinjau</span>
            <p>{buildSpiritualDescription(previewName, SAMPLE_SPIRITUAL, spiritualTemplate)}</p>
          </div>
        </section>

        <section className="wb-panel" aria-labelledby="tpl-social-title">
          <div className="wb-section-head">
            <div>
              <h2 id="tpl-social-title">A.2 Sikap Sosial</h2>
              <p>
                Variabel: <code>{'{nama}'}</code>, <code>{'{santun}'}</code>,{' '}
                <code>{'{jujur}'}</code>, <code>{'{disiplin}'}</code>,{' '}
                <code>{'{responsif}'}</code>, <code>{'{peduli}'}</code>,{' '}
                <code>{'{tanggung_jawab}'}</code>.
              </p>
            </div>
            <button
              type="button"
              className="wb-inline-btn"
              onClick={() => setSocialTemplate(DEFAULT_SOCIAL_TEMPLATE)}
            >
              Reset bawaan
            </button>
          </div>

          <div className="tpl-token-bar" role="group" aria-label="Sisipkan variabel sikap sosial">
            {[
              '{nama}',
              '{santun}',
              '{jujur}',
              '{disiplin}',
              '{responsif}',
              '{peduli}',
              '{tanggung_jawab}',
            ].map((tok) => (
              <button
                key={tok}
                type="button"
                className="tpl-token-btn"
                onClick={() => setSocialTemplate((prev) => appendToken(prev, tok))}
              >
                + {tok}
              </button>
            ))}
          </div>

          <div className="field">
            <label htmlFor="tpl-social-input">Template kalimat sosial</label>
            <textarea
              id="tpl-social-input"
              className="input"
              rows={3}
              value={socialTemplate}
              onChange={(e) => setSocialTemplate(e.target.value)}
            />
          </div>

          <div className="tpl-preview-box">
            <span className="tpl-preview-label">Hasil pratinjau</span>
            <p>{buildSocialDescription(previewName, SAMPLE_SOCIAL, socialTemplate)}</p>
          </div>
        </section>
      </div>

      {/* Template Deskripsi 6 Mapel */}
      <section className="wb-panel" aria-labelledby="tpl-mapel-title">
        <div className="wb-section-head">
          <div>
            <h2 id="tpl-mapel-title">C. Template Deskripsi Muatan Pelajaran</h2>
            <p>
              Gunakan <code>{'{nama}'}</code> untuk nama santri dan <code>{'{predikat}'}</code>{' '}
              untuk frasa predikat otomatis (sangat baik / baik / cukup baik / perlu bimbingan).
            </p>
          </div>
        </div>

        <div className="score-list">
          {subjectDrafts.map((subject, idx) => (
            <div key={subject.id} className="score-item">
              <div className="wb-section-head">
                <strong>
                  {idx + 1}. {subject.name} (KKM {subject.kkmDefault})
                </strong>
                <div className="mgr-row-actions">
                  <button
                    type="button"
                    className="tpl-token-btn"
                    onClick={() =>
                      updateSubjectTemplate(
                        subject.id,
                        appendToken(subject.competencyTemplate, '{nama}'),
                      )
                    }
                  >
                    + {'{nama}'}
                  </button>
                  <button
                    type="button"
                    className="tpl-token-btn"
                    onClick={() =>
                      updateSubjectTemplate(
                        subject.id,
                        appendToken(subject.competencyTemplate, '{predikat}'),
                      )
                    }
                  >
                    + {'{predikat}'}
                  </button>
                  {seedSubjectMap.has(subject.id) && (
                    <button
                      type="button"
                      className="wb-inline-btn"
                      onClick={() =>
                        updateSubjectTemplate(
                          subject.id,
                          seedSubjectMap.get(subject.id) ?? subject.competencyTemplate,
                        )
                      }
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>

              <textarea
                aria-label={`Template deskripsi ${subject.name}`}
                className="input"
                rows={2}
                value={subject.competencyTemplate}
                onChange={(e) => updateSubjectTemplate(subject.id, e.target.value)}
              />

              <div className="tpl-preview-box">
                <span className="tpl-preview-label">
                  Hasil pratinjau (Predikat {previewPredicate})
                </span>
                <p>
                  {buildSubjectDescription(
                    previewName,
                    previewPredicate,
                    subject.competencyTemplate,
                    settings.subjectPatternTemplate,
                  )}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Template Catatan Guru */}
      <section className="wb-panel" aria-labelledby="tpl-note-title">
        <div className="wb-section-head">
          <div>
            <h2 id="tpl-note-title">D. Template Catatan dan Doa Guru</h2>
            <p>
              Gunakan <code>{'{nama}'}</code> untuk nama panggilan santri atau{' '}
              <code>{'{nama_lengkap}'}</code> untuk nama lengkap.
            </p>
          </div>
          <button
            type="button"
            className="wb-inline-btn"
            onClick={() => setNoteTemplate(DEFAULT_NOTE_TEMPLATE)}
          >
            Reset bawaan
          </button>
        </div>

        <div className="tpl-token-bar" role="group" aria-label="Sisipkan variabel catatan guru">
          {['{nama}', '{nama_lengkap}'].map((tok) => (
            <button
              key={tok}
              type="button"
              className="tpl-token-btn"
              onClick={() => setNoteTemplate((prev) => appendToken(prev, tok))}
            >
              + {tok}
            </button>
          ))}
        </div>

        <div className="field">
          <label htmlFor="tpl-note-input">Template catatan guru</label>
          <textarea
            id="tpl-note-input"
            className="input"
            rows={4}
            value={noteTemplate}
            onChange={(e) => setNoteTemplate(e.target.value)}
          />
        </div>

        <div className="tpl-preview-box">
          <span className="tpl-preview-label">Hasil pratinjau</span>
          <p>{buildDefaultTeacherNote(previewName, noteTemplate, previewName)}</p>
        </div>

        <div className="form-actions form-actions-end">
          <button
            type="submit"
            className="btn btn-solid rapot-btn-sm"
            disabled={saving}
            aria-busy={saving}
          >
            {saving ? 'Menyimpan...' : 'Simpan semua template'}
          </button>
        </div>
      </section>
    </form>
  );
}
