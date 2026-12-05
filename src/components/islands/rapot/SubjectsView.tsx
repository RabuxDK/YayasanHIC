import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { BookOpen, PlusCircle, Sparkles, Trash2 } from 'lucide-react';
import type {
  InstitutionSettings,
  RapotUser,
  SubjectMaster,
} from '../../../types/rapot';
import { TemplateManager } from './TemplateManager';

interface Props {
  user: RapotUser;
  settings: InstitutionSettings;
  subjects: SubjectMaster[];
  sampleStudentName: string;
  onSaveSubject: (payload: Omit<SubjectMaster, 'id'> & { id?: string }) => Promise<void>;
  onDeleteSubject: (subjectId: string) => Promise<void>;
  onSaveTemplates: (params: {
    settings: InstitutionSettings;
    subjects: SubjectMaster[];
  }) => Promise<void>;
}

export function SubjectsView({
  user,
  settings,
  subjects,
  sampleStudentName,
  onSaveSubject,
  onDeleteSubject,
  onSaveTemplates,
}: Props) {
  const [subTab, setSubTab] = useState<'list' | 'templates'>('list');

  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [subName, setSubName] = useState('');
  const [subKkm, setSubKkm] = useState(70);
  const [subTemplate, setSubTemplate] = useState('');

  const [addSubjectOpen, setAddSubjectOpen] = useState(false);
  const [newSubName, setNewSubName] = useState('');
  const [newSubKkm, setNewSubKkm] = useState(70);
  const [newSubTemplate, setNewSubTemplate] = useState(
    'Alhamdulillah, ananda {nama} {predikat} dalam hal ...',
  );
  const [newSubError, setNewSubError] = useState('');
  const [addingSubject, setAddingSubject] = useState(false);

  const sortedSubjects = [...subjects].sort((a, b) => a.sortOrder - b.sortOrder);

  useEffect(() => {
    if (!addSubjectOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAddSubjectOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [addSubjectOpen]);

  function startEditSubject(subject: SubjectMaster) {
    setEditingSubjectId(subject.id);
    setSubName(subject.name);
    setSubKkm(subject.kkmDefault);
    setSubTemplate(subject.competencyTemplate);
  }

  async function handleSaveSubject(subject: SubjectMaster) {
    await onSaveSubject({
      id: subject.id,
      code: subject.code,
      name: subName.trim() || subject.name,
      kkmDefault: Math.max(1, Math.min(100, subKkm)),
      sortOrder: subject.sortOrder,
      competencyTemplate: subTemplate.trim() || subject.competencyTemplate,
    });
    setEditingSubjectId(null);
  }

  function openAddModal() {
    setNewSubName('');
    setNewSubKkm(70);
    setNewSubTemplate('Alhamdulillah, ananda {nama} {predikat} dalam hal ...');
    setNewSubError('');
    setAddSubjectOpen(true);
  }

  async function handleAddSubject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNewSubError('');
    const cleanName = newSubName.trim();
    const cleanTemplate = newSubTemplate.trim();
    if (!cleanName || !cleanTemplate) {
      setNewSubError('Nama muatan pelajaran dan template deskripsi wajib diisi.');
      return;
    }

    const baseSlug =
      cleanName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'mapel';
    const existingCodes = new Set(subjects.map((s) => s.code.toLowerCase()));
    let code = baseSlug;
    let suffix = 2;
    while (existingCodes.has(code)) {
      code = `${baseSlug}-${suffix}`;
      suffix += 1;
    }
    const nextOrder = subjects.reduce((max, item) => Math.max(max, item.sortOrder), 0) + 1;

    setAddingSubject(true);
    try {
      await onSaveSubject({
        code,
        name: cleanName,
        kkmDefault: Math.max(1, Math.min(100, newSubKkm || 70)),
        sortOrder: nextOrder,
        competencyTemplate: cleanTemplate,
      });
      setAddSubjectOpen(false);
    } catch (err) {
      setNewSubError(
        err instanceof Error ? err.message : 'Gagal menambahkan muatan pelajaran.',
      );
    } finally {
      setAddingSubject(false);
    }
  }

  return (
    <div className="er-stack rapot-no-print">
      <div className="er-page-head">
        <div className="wb-heading">
          <h1 className="er-title-with-icon">
            <BookOpen size={24} aria-hidden="true" />
            <span>Mata pelajaran &amp; template</span>
          </h1>
          <p>
            Kelola daftar muatan pelajaran ({subjects.length} mapel aktif), KKM bawaan, dan
            redaksi template deskripsi otomatis memakai variabel <code>{'{nama}'}</code>.
          </p>
        </div>

        <div className="wb-toolbar-actions">
          <div className="wb-view-switch" role="group" aria-label="Submenu mata pelajaran">
            <button
              type="button"
              className="wb-view-btn"
              aria-pressed={subTab === 'list'}
              onClick={() => setSubTab('list')}
            >
              <BookOpen size={15} aria-hidden="true" />
              <span>Daftar mapel ({subjects.length})</span>
            </button>
            <button
              type="button"
              className="wb-view-btn"
              aria-pressed={subTab === 'templates'}
              onClick={() => setSubTab('templates')}
            >
              <Sparkles size={15} aria-hidden="true" />
              <span>Template deskripsi</span>
            </button>
          </div>

          {user.role === 'admin' && subTab === 'list' && (
            <button
              type="button"
              className="btn rapot-btn-primary rapot-btn-sm"
              onClick={openAddModal}
            >
              <PlusCircle size={16} aria-hidden="true" />
              <span>Tambah mapel</span>
            </button>
          )}
        </div>
      </div>

      {subTab === 'templates' ? (
        <TemplateManager
          settings={settings}
          subjects={subjects}
          sampleStudentName={sampleStudentName}
          onSaveTemplates={onSaveTemplates}
        />
      ) : (
        <section className="wb-panel" aria-label="Tabel data mata pelajaran">
          <div className="mgr-table-wrap">
            <table className="mgr-table">
              <thead>
                <tr>
                  <th style={{ width: '56px' }}>No</th>
                  <th style={{ minWidth: '180px' }}>Nama muatan pelajaran</th>
                  <th style={{ width: '88px' }}>KKM</th>
                  <th>Template kompetensi deskripsi</th>
                  {user.role === 'admin' && <th style={{ width: '210px' }}>Tindakan</th>}
                </tr>
              </thead>
              <tbody>
                {sortedSubjects.map((subject, idx) => {
                  const isEditing = editingSubjectId === subject.id;
                  return (
                    <tr key={subject.id}>
                      <td className="num">{idx + 1}</td>
                      <td>
                        {isEditing ? (
                          <input
                            type="text"
                            className="input"
                            value={subName}
                            onChange={(e) => setSubName(e.target.value)}
                          />
                        ) : (
                          <strong>{subject.name}</strong>
                        )}
                      </td>
                      <td className="num">
                        {isEditing ? (
                          <input
                            type="number"
                            min={1}
                            max={100}
                            className="input num"
                            value={subKkm}
                            onChange={(e) => setSubKkm(Number(e.target.value))}
                          />
                        ) : (
                          subject.kkmDefault
                        )}
                      </td>
                      <td>
                        {isEditing ? (
                          <textarea
                            className="input"
                            rows={2}
                            value={subTemplate}
                            onChange={(e) => setSubTemplate(e.target.value)}
                          />
                        ) : (
                          subject.competencyTemplate
                        )}
                      </td>
                      {user.role === 'admin' && (
                        <td>
                          {isEditing ? (
                            <div className="mgr-row-actions">
                              <button
                                type="button"
                                className="btn rapot-btn-primary rapot-btn-sm"
                                onClick={() => void handleSaveSubject(subject)}
                              >
                                Simpan
                              </button>
                              <button
                                type="button"
                                className="btn btn-quiet rapot-btn-sm"
                                onClick={() => setEditingSubjectId(null)}
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <div className="mgr-row-actions">
                              <button
                                type="button"
                                className="btn btn-quiet rapot-btn-sm"
                                onClick={() => startEditSubject(subject)}
                              >
                                Ubah
                              </button>
                              <button
                                type="button"
                                className="btn rapot-btn-danger rapot-btn-sm"
                                aria-label={`Hapus ${subject.name}`}
                                onClick={() => {
                                  if (
                                    window.confirm(
                                      `Hapus muatan pelajaran "${subject.name}"? Mapel yang sudah terpakai di arsip rapot tetap dilindungi.`,
                                    )
                                  ) {
                                    void onDeleteSubject(subject.id);
                                  }
                                }}
                              >
                                <Trash2 size={15} aria-hidden="true" />
                                <span>Hapus</span>
                              </button>
                            </div>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {addSubjectOpen && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAddSubjectOpen(false);
          }}
        >
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-sub-title"
          >
            <div className="modal-head">
              <h2 id="modal-sub-title">Tambah muatan pelajaran baru</h2>
              <button
                type="button"
                className="wb-inline-btn"
                onClick={() => setAddSubjectOpen(false)}
              >
                Tutup
              </button>
            </div>

            <form className="login-form" onSubmit={handleAddSubject}>
              <div className="field-row">
                <div className="field">
                  <label htmlFor="sub-new-name">Nama muatan pelajaran</label>
                  <input
                    id="sub-new-name"
                    type="text"
                    className="input"
                    placeholder="Contoh: Bahasa Arab Dasar"
                    value={newSubName}
                    onChange={(e) => setNewSubName(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="sub-new-kkm">KKM bawaan</label>
                  <input
                    id="sub-new-kkm"
                    type="number"
                    min={1}
                    max={100}
                    className="input num"
                    value={newSubKkm}
                    onChange={(e) => setNewSubKkm(Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="sub-new-tpl">
                  Template deskripsi (gunakan <code>{'{nama}'}</code> dan <code>{'{predikat}'}</code>)
                </label>
                <textarea
                  id="sub-new-tpl"
                  className="input"
                  rows={3}
                  value={newSubTemplate}
                  onChange={(e) => setNewSubTemplate(e.target.value)}
                />
              </div>

              {newSubError && (
                <div className="form-status" data-tone="error" role="alert">
                  {newSubError}
                </div>
              )}

              <div className="form-actions form-actions-end">
                <button
                  type="button"
                  className="btn btn-quiet rapot-btn-sm"
                  onClick={() => setAddSubjectOpen(false)}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="btn rapot-btn-primary rapot-btn-sm"
                  disabled={addingSubject}
                  aria-busy={addingSubject}
                >
                  {addingSubject ? 'Menambahkan...' : 'Simpan mapel baru'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
