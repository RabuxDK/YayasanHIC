import type {
  AcademicTerm,
  InstitutionSettings,
  ReportCardData,
  StudentRecord,
} from '../../../types/rapot';
import { calculateTotals, formatAttendanceValue } from '../../../services/rapotLogic';

export interface PrintableReportEntry {
  student: StudentRecord;
  report: ReportCardData;
  teacherName: string;
}

interface Props {
  entries: PrintableReportEntry[];
  settings: InstitutionSettings;
  term: AcademicTerm;
}

export function RapotPrintSheet({ entries, settings, term }: Props) {
  return (
    <div className="rapot-sheet-stack">
      {entries.map(({ student, report, teacherName }) => {
        const totals = calculateTotals(report.scores);
        const sortedScores = [...report.scores].sort((a, b) => a.sortOrder - b.sortOrder);
        const displayTeacher = report.teacherNameSnapshot || teacherName;
        const displayHead = report.headNameSnapshot || settings.headName;

        return (
          <div key={`${student.id}-${term.id}`} className="rapot-sheet-stack">
            {/* Halaman 1 */}
            <article
              className="rapot-page"
              data-dense={sortedScores.length > 6 ? 'true' : undefined}
              aria-label={`Rapot halaman 1 untuk ${student.fullName}`}
            >
              <header className="rapot-kop">
                {settings.logoUrl.trim() && (
                  <img
                    src={settings.logoUrl.trim()}
                    width={60}
                    height={60}
                    alt={`Logo ${settings.name}`}
                  />
                )}
                <p className="rapot-kop-title">RAPOT SANTRI</p>
                <p className="rapot-kop-org">{settings.name}</p>
              </header>

              <div className="rapot-meta-grid">
                <table className="rapot-meta-table">
                  <tbody>
                    <tr>
                      <td className="rapot-meta-key">Nama Santri</td>
                      <td className="rapot-meta-sep">:</td>
                      <td>{student.fullName}</td>
                    </tr>
                    <tr>
                      <td className="rapot-meta-key">Nomor Induk</td>
                      <td className="rapot-meta-sep">:</td>
                      <td>{student.nis}</td>
                    </tr>
                  </tbody>
                </table>

                <table className="rapot-meta-table">
                  <tbody>
                    <tr>
                      <td className="rapot-meta-key">Semester</td>
                      <td className="rapot-meta-sep">:</td>
                      <td>{term.semester}</td>
                    </tr>
                    <tr>
                      <td className="rapot-meta-key">T.A</td>
                      <td className="rapot-meta-sep">:</td>
                      <td>{term.academicYear}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="rapot-divider" aria-hidden="true" />

              <section className="rapot-block">
                <h3 className="rapot-block-title">A. PENILAIAN SIKAP</h3>
                <table className="rapot-table">
                  <colgroup>
                    <col style={{ width: '24%' }} />
                    <col style={{ width: '76%' }} />
                  </colgroup>
                  <thead>
                    <tr>
                      <th>Kompetensi Inti</th>
                      <th>Deskripsi</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="rapot-cell-left rapot-cell-bold">1. Sikap Spiritual</td>
                      <td className="rapot-cell-center">{report.spiritualDesc || '-'}</td>
                    </tr>
                    <tr>
                      <td className="rapot-cell-left rapot-cell-bold">2. Sikap Sosial</td>
                      <td className="rapot-cell-center">{report.socialDesc || '-'}</td>
                    </tr>
                  </tbody>
                </table>
              </section>

              <section className="rapot-block">
                <h3 className="rapot-block-title">B. CAPAIAN AL-QUR&apos;AN</h3>
                <table className="rapot-table">
                  <colgroup>
                    <col style={{ width: '26%' }} />
                    <col style={{ width: '14%' }} />
                    <col style={{ width: '10%' }} />
                    <col style={{ width: '26%' }} />
                    <col style={{ width: '14%' }} />
                    <col style={{ width: '10%' }} />
                  </colgroup>
                  <thead>
                    <tr>
                      <th colSpan={3}>Tahsin</th>
                      <th colSpan={3}>Tahfidz</th>
                    </tr>
                    <tr>
                      <th>Capaian</th>
                      <th>Hal/Ayat</th>
                      <th>P</th>
                      <th>Capaian</th>
                      <th>Ayat</th>
                      <th>P</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="rapot-cell-center rapot-cell-bold">
                        {report.tahsinCapaian || '-'}
                      </td>
                      <td className="rapot-cell-center rapot-cell-bold">
                        {report.tahsinHalAyat || '-'}
                      </td>
                      <td className="rapot-cell-center rapot-cell-bold">
                        {report.tahsinPredicate || '-'}
                      </td>
                      <td className="rapot-cell-center rapot-cell-bold">
                        {report.tahfidzCapaian || '-'}
                      </td>
                      <td className="rapot-cell-center rapot-cell-bold">
                        {report.tahfidzAyat || '-'}
                      </td>
                      <td className="rapot-cell-center rapot-cell-bold">
                        {report.tahfidzPredicate || '-'}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </section>

              <section className="rapot-block">
                <h3 className="rapot-block-title">C. PENGETAHUAN DAN KETERAMPILAN</h3>
                <table className="rapot-table">
                  <colgroup>
                    <col style={{ width: '5%' }} />
                    <col style={{ width: '20%' }} />
                    <col style={{ width: '9%' }} />
                    <col style={{ width: '8%' }} />
                    <col style={{ width: '5%' }} />
                    <col style={{ width: '53%' }} />
                  </colgroup>
                  <thead>
                    <tr>
                      <th>No</th>
                      <th>Muatan Pelajaran</th>
                      <th>KKM</th>
                      <th>Nilai</th>
                      <th>P</th>
                      <th>Deskripsi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedScores.map((item, idx) => (
                      <tr key={item.subjectId}>
                        <td className="rapot-cell-center">{idx + 1}</td>
                        <td className="rapot-cell-left">{item.subjectName}</td>
                        <td className="rapot-cell-center">{item.kkm}</td>
                        <td className="rapot-cell-center">
                          {item.score !== null ? item.score : '-'}
                        </td>
                        <td className="rapot-cell-center">{item.predicate || '-'}</td>
                        <td className="rapot-cell-center">{item.description || '-'}</td>
                      </tr>
                    ))}
                    <tr>
                      <td colSpan={5} className="rapot-cell-center rapot-cell-bold">
                        <div className="rapot-summary-lines">
                          <div>Jumlah : {totals.filledCount > 0 ? totals.total : '-'}</div>
                          <div>
                            Nilai Rata-rata :{' '}
                            {totals.filledCount > 0 ? totals.formattedAverage : '-'}
                          </div>
                        </div>
                      </td>
                      <td className="rapot-cell-blank" aria-hidden="true" />
                    </tr>
                  </tbody>
                </table>
              </section>
            </article>

            {/* Halaman 2 */}
            <article
              className="rapot-page"
              aria-label={`Rapot halaman 2 untuk ${student.fullName}`}
            >
              <section className="rapot-block">
                <h3 className="rapot-block-title">D. CATATAN</h3>
                <div className="rapot-note-box">
                  <p>{report.teacherNote || '-'}</p>
                </div>
              </section>

              <section className="rapot-block">
                <h3 className="rapot-block-title">E. ABSENSI KEHADIRAN</h3>
                <table className="rapot-table">
                  <colgroup>
                    <col style={{ width: '58%' }} />
                    <col style={{ width: '42%' }} />
                  </colgroup>
                  <tbody>
                    <tr>
                      <td className="rapot-cell-center">Sakit</td>
                      <td className="rapot-cell-center">
                        {formatAttendanceValue(report.sickDays)}
                      </td>
                    </tr>
                    <tr>
                      <td className="rapot-cell-center">Izin</td>
                      <td className="rapot-cell-center">
                        {formatAttendanceValue(report.permitDays)}
                      </td>
                    </tr>
                    <tr>
                      <td className="rapot-cell-center">Tanpa Keterangan</td>
                      <td className="rapot-cell-center">
                        {formatAttendanceValue(report.absentDays)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </section>

              <div className="rapot-sign-row">
                <div className="rapot-sign-col">
                  <div>Mengetahui</div>
                  <div>Orangtua/Wali,</div>
                  <div className="rapot-sign-line" aria-hidden="true" />
                </div>

                <div className="rapot-sign-col">
                  <div>
                    {settings.city}, {term.reportDate}
                  </div>
                  <div>Guru Kelas</div>
                  <div className="rapot-sign-space" aria-hidden="true" />
                  <div className="rapot-sign-name">{displayTeacher}</div>
                </div>
              </div>

              <div className="rapot-sign-head">
                <div>Mengetahui,</div>
                <div>{settings.headTitle}</div>
                <div className="rapot-sign-space" aria-hidden="true" />
                <div className="rapot-sign-name">{displayHead}</div>
              </div>
            </article>
          </div>
        );
      })}
    </div>
  );
}
