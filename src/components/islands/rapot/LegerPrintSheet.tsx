import type {
  AcademicTerm,
  InstitutionSettings,
  SubjectMaster,
} from '../../../types/rapot';

export interface LegerRowItem {
  studentId: string;
  nis: string;
  fullName: string;
  className: string;
  scoresBySubject: Record<string, number | null>;
  total: number;
  average: number;
  formattedAverage: string;
  rank: number;
}

export interface LegerPrintJob {
  className: string;
  teacherName: string;
  rows: LegerRowItem[];
  subjects: SubjectMaster[];
}

interface Props {
  job: LegerPrintJob;
  settings: InstitutionSettings;
  term: AcademicTerm;
}

export function LegerPrintSheet({ job, settings, term }: Props) {
  const sortedSubjects = [...job.subjects].sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <article className="leger-page" aria-label={`Leger nilai kelas ${job.className}`}>
      <header className="leger-kop">
        {settings.logoUrl.trim() && (
          <img src={settings.logoUrl.trim()} alt={`Logo ${settings.name}`} />
        )}
        <div className="leger-kop-text">
          <div className="leger-kop-title">REKAPITULASI NILAI SANTRI (LEGER)</div>
          <div className="leger-kop-org">{settings.name}</div>
          <div className="leger-kop-meta">
            Kelas: {job.className} | Semester {term.semester} | Tahun Ajaran {term.academicYear}
          </div>
        </div>
      </header>

      <table className="rapot-table leger-table">
        <thead>
          <tr>
            <th className="rapot-cell-center" style={{ width: '4%' }}>No</th>
            <th className="rapot-cell-center" style={{ width: '10%' }}>NIS</th>
            <th style={{ width: '24%' }}>Nama Santri</th>
            {sortedSubjects.map((sub) => (
              <th key={sub.id} className="rapot-cell-center">
                {sub.name}
              </th>
            ))}
            <th className="rapot-cell-center" style={{ width: '7%' }}>Jumlah</th>
            <th className="rapot-cell-center" style={{ width: '7%' }}>Rata</th>
            <th className="rapot-cell-center" style={{ width: '6%' }}>Rank</th>
          </tr>
        </thead>
        <tbody>
          {job.rows.map((row, idx) => (
            <tr key={row.studentId}>
              <td className="rapot-cell-center">{idx + 1}</td>
              <td className="rapot-cell-center num">{row.nis}</td>
              <td>
                <strong>{row.fullName}</strong>
              </td>
              {sortedSubjects.map((sub) => {
                const val = row.scoresBySubject[sub.id];
                return (
                  <td key={sub.id} className="rapot-cell-center num">
                    {val === null || val === undefined ? '-' : val}
                  </td>
                );
              })}
              <td className="rapot-cell-center num">
                <strong>{row.total > 0 ? row.total : '-'}</strong>
              </td>
              <td className="rapot-cell-center num">
                <strong>{row.total > 0 ? row.formattedAverage : '-'}</strong>
              </td>
              <td className="rapot-cell-center num">
                <strong>{row.rank > 0 ? row.rank : '-'}</strong>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="rapot-sign-row leger-sign-row">
        <div className="rapot-sign-col">
          <div>Mengetahui,</div>
          <div>{settings.headTitle}</div>
          <div className="rapot-sign-space" />
          <div className="rapot-sign-name">{settings.headName}</div>
        </div>
        <div className="rapot-sign-col">
          <div>
            {settings.city}, {term.reportDate}
          </div>
          <div>Guru Kelas</div>
          <div className="rapot-sign-space" />
          <div className="rapot-sign-name">{job.teacherName}</div>
        </div>
      </div>
    </article>
  );
}
