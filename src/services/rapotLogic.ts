import type {
  AttitudeLevel,
  InstitutionSettings,
  PredicateGrade,
  PredicateThresholds,
  ReportCardData,
  ReportDisplayStatus,
  ReportSubjectScore,
  SocialRatings,
  SpiritualRatings,
  StudentRecord,
  SubjectMaster,
} from '../types/rapot';

export const DEFAULT_SPIRITUAL_TEMPLATE =
  'Alhamdulillah, ananda {nama} {ibadah} dalam rutinitas beribadah, {bersyukur} dalam sikap bersyukur, {berdoa} dalam berdoa dan {toleransi} dalam toleransi beribadah';

export const DEFAULT_SOCIAL_TEMPLATE =
  'Alhamdulillah, ananda {nama} {santun} dalam sikap santun, {jujur} dalam sikap jujur, {disiplin} dalam sikap disiplin, {responsif} dalam sikap responsif, {peduli} dalam sikap peduli dan {tanggung_jawab} dalam sikap tanggung jawab';

export const DEFAULT_SUBJECT_PATTERN_TEMPLATE =
  'Alhamdulillah, ananda {nama} {predikat} dalam hal {kompetensi}.';

export const ATTITUDE_LEVELS: { value: AttitudeLevel; label: string }[] = [
  { value: 'sangat baik', label: 'Sangat baik' },
  { value: 'baik', label: 'Baik' },
  { value: 'cukup baik', label: 'Cukup baik' },
  { value: 'perlu bimbingan', label: 'Perlu bimbingan' },
];

export const PREDICATE_OPTIONS: PredicateGrade[] = ['A', 'B', 'C', 'D'];

export const DEFAULT_PREDICATE_THRESHOLDS: PredicateThresholds = {
  minA: 90,
  minB: 80,
  minC: 70,
};

export function validatePredicateThresholds(thresholds: PredicateThresholds): string | null {
  const { minA, minB, minC } = thresholds;
  if (
    !Number.isFinite(minA) ||
    !Number.isFinite(minB) ||
    !Number.isFinite(minC) ||
    !Number.isInteger(minA) ||
    !Number.isInteger(minB) ||
    !Number.isInteger(minC)
  ) {
    return 'Semua batas predikat harus berupa bilangan bulat.';
  }
  if (minC < 1 || minA > 100) {
    return 'Batas nilai predikat harus berada di antara 1 sampai 100.';
  }
  if (!(minC < minB && minB < minA)) {
    return 'Urutan batas harus menaik: batas C lebih kecil dari batas B, dan batas B lebih kecil dari batas A.';
  }
  return null;
}

export function getPredicateThresholds(
  settings?: Partial<Pick<InstitutionSettings, 'predicateMinA' | 'predicateMinB' | 'predicateMinC'>> | null,
): PredicateThresholds {
  if (!settings) return DEFAULT_PREDICATE_THRESHOLDS;
  const candidate: PredicateThresholds = {
    minA: Number(settings.predicateMinA ?? DEFAULT_PREDICATE_THRESHOLDS.minA),
    minB: Number(settings.predicateMinB ?? DEFAULT_PREDICATE_THRESHOLDS.minB),
    minC: Number(settings.predicateMinC ?? DEFAULT_PREDICATE_THRESHOLDS.minC),
  };
  return validatePredicateThresholds(candidate) === null
    ? candidate
    : DEFAULT_PREDICATE_THRESHOLDS;
}

export function formatPredicateRangeSummary(thresholds: PredicateThresholds): string {
  const { minA, minB, minC } = thresholds;
  return `A (${minA}-100), B (${minB}-${minA - 1}), C (${minC}-${minB - 1}), D (<${minC})`;
}

export function calculatePredicate(
  score: number | null,
  kkm = 70,
  thresholds?: PredicateThresholds,
): PredicateGrade | '' {
  if (score === null || Number.isNaN(score)) return '';
  const minA = thresholds ? thresholds.minA : DEFAULT_PREDICATE_THRESHOLDS.minA;
  const minB = thresholds ? thresholds.minB : DEFAULT_PREDICATE_THRESHOLDS.minB;
  const minC = thresholds ? thresholds.minC : kkm;
  if (score >= minA) return 'A';
  if (score >= minB) return 'B';
  if (score >= minC) return 'C';
  return 'D';
}

export function predicatePhrase(predicate: PredicateGrade | ''): string {
  switch (predicate) {
    case 'A':
      return 'sangat baik';
    case 'B':
      return 'baik';
    case 'C':
      return 'cukup baik';
    case 'D':
      return 'perlu bimbingan';
    default:
      return '';
  }
}

export function applyTemplateTokens(
  template: string,
  tokens: Record<string, string>,
): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key: string) => {
    const lower = key.toLowerCase();
    return lower in tokens ? tokens[lower] : match;
  });
}

export function buildSpiritualDescription(
  studentName: string,
  ratings: SpiritualRatings,
  template = DEFAULT_SPIRITUAL_TEMPLATE,
): string {
  const name = studentName.trim() || 'Ananda';
  const source = template.trim() || DEFAULT_SPIRITUAL_TEMPLATE;
  return applyTemplateTokens(source, {
    nama: name,
    ibadah: ratings.ibadah,
    bersyukur: ratings.bersyukur,
    berdoa: ratings.berdoa,
    toleransi: ratings.toleransi,
  });
}

export function buildSocialDescription(
  studentName: string,
  ratings: SocialRatings,
  template = DEFAULT_SOCIAL_TEMPLATE,
): string {
  const name = studentName.trim() || 'Ananda';
  const source = template.trim() || DEFAULT_SOCIAL_TEMPLATE;
  return applyTemplateTokens(source, {
    nama: name,
    santun: ratings.santun,
    jujur: ratings.jujur,
    disiplin: ratings.disiplin,
    responsif: ratings.responsif,
    peduli: ratings.peduli,
    tanggung_jawab: ratings.tanggungJawab,
  });
}

export function buildSubjectDescription(
  studentName: string,
  predicate: PredicateGrade | '',
  competencyTemplate: string,
  patternTemplate = DEFAULT_SUBJECT_PATTERN_TEMPLATE,
): string {
  if (!predicate) return '';
  const name = studentName.trim() || 'Ananda';
  const phrase = predicatePhrase(predicate);
  const raw = competencyTemplate.trim();

  if (/\{nama\}|\{predikat\}/i.test(raw)) {
    return applyTemplateTokens(raw, {
      nama: name,
      predikat: phrase,
    });
  }

  const comp = raw.replace(/\.$/, '');
  const pattern = patternTemplate.trim() || DEFAULT_SUBJECT_PATTERN_TEMPLATE;
  return applyTemplateTokens(pattern, {
    nama: name,
    predikat: phrase,
    kompetensi: comp,
  });
}

export function buildDefaultTeacherNote(
  studentName: string,
  template: string,
  fullName?: string,
): string {
  const firstWord = studentName.trim().split(/\s+/)[0] || 'Ananda';
  const full = (fullName || studentName).trim() || firstWord;
  return applyTemplateTokens(template, {
    nama: firstWord,
    nama_lengkap: full,
  });
}

export function calculateTotals(scores: ReportSubjectScore[]): {
  total: number;
  average: number;
  formattedAverage: string;
  filledCount: number;
} {
  const valid = scores.filter((item) => item.score !== null && !Number.isNaN(item.score));
  if (valid.length === 0) {
    return { total: 0, average: 0, formattedAverage: '0,0', filledCount: 0 };
  }
  const total = valid.reduce((sum, item) => sum + (item.score ?? 0), 0);
  const average = total / valid.length;
  const rounded = Math.round(average * 10) / 10;
  return {
    total,
    average: rounded,
    formattedAverage: rounded.toFixed(1).replace('.', ','),
    filledCount: valid.length,
  };
}

export function formatAttendanceValue(days: number): string {
  if (!Number.isFinite(days) || days <= 0) return '-';
  return String(Math.floor(days));
}

export function formatTahsinFromJilid(jilid: string): string {
  const clean = jilid.trim();
  if (!clean) return '';
  if (/tilawati|iqro|qur'?an|jilid/i.test(clean)) return clean;
  return `Tilawati Jilid ${clean}`;
}

export function applyFairScoreCurve(
  scores: (number | null)[],
  targetMin: number,
  targetMax: number,
): (number | null)[] {
  const valid = scores.filter((v): v is number => v !== null && !Number.isNaN(v));
  if (valid.length === 0) return scores;
  const minVal = Math.min(...valid);
  const maxVal = Math.max(...valid);
  const clampedMin = Math.max(0, Math.min(100, Math.round(targetMin)));
  const clampedMax = Math.max(clampedMin, Math.min(100, Math.round(targetMax)));

  return scores.map((v) => {
    if (v === null || Number.isNaN(v)) return null;
    if (maxVal === minVal) return clampedMax;
    const scaled = clampedMin + ((v - minVal) / (maxVal - minVal)) * (clampedMax - clampedMin);
    return Math.min(100, Math.max(0, Math.round(scaled)));
  });
}

export function getReportDisplayStatus(report?: ReportCardData | null): ReportDisplayStatus {
  if (!report) return 'ungraded';
  if (report.status === 'final') return 'final';
  const hasAnyScore = report.scores.some((item) => item.score !== null);
  const hasTahsinOrTahfidz = Boolean(
    report.tahsinHalAyat.trim() ||
      report.tahsinPredicate ||
      report.tahfidzCapaian.trim() ||
      report.tahfidzAyat.trim() ||
      report.tahfidzPredicate,
  );
  if (!hasAnyScore && !hasTahsinOrTahfidz) {
    return 'ungraded';
  }
  return 'draft';
}

export function getReportStatusLabel(status: ReportDisplayStatus): string {
  if (status === 'final') return 'Siap cetak';
  if (status === 'draft') return 'Draft';
  return 'Belum dinilai';
}

export function createEmptyReportCard(params: {
  student: StudentRecord;
  termId: string;
  subjects: SubjectMaster[];
  teacherName: string;
  settings: Pick<
    InstitutionSettings,
    'headName' | 'defaultNoteTemplate' | 'spiritualTemplate' | 'socialTemplate'
  >;
}): ReportCardData {
  const { student, termId, subjects, teacherName, settings } = params;
  const defaultSpiritual: SpiritualRatings = {
    ibadah: 'baik',
    bersyukur: 'baik',
    berdoa: 'baik',
    toleransi: 'baik',
  };
  const defaultSocial: SocialRatings = {
    santun: 'baik',
    jujur: 'baik',
    disiplin: 'baik',
    responsif: 'baik',
    peduli: 'baik',
    tanggungJawab: 'baik',
  };

  return {
    id: `rc-${student.id}-${termId}`,
    studentId: student.id,
    termId,
    status: 'draft',
    spiritualRatings: defaultSpiritual,
    spiritualDesc: buildSpiritualDescription(
      student.fullName,
      defaultSpiritual,
      settings.spiritualTemplate,
    ),
    spiritualManual: false,
    socialRatings: defaultSocial,
    socialDesc: buildSocialDescription(
      student.fullName,
      defaultSocial,
      settings.socialTemplate,
    ),
    socialManual: false,
    tahsinCapaian: formatTahsinFromJilid(student.defaultJilid),
    tahsinHalAyat: '',
    tahsinPredicate: '',
    tahfidzCapaian: '',
    tahfidzAyat: '',
    tahfidzPredicate: '',
    scores: [...subjects]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((subject) => ({
        subjectId: subject.id,
        subjectName: subject.name,
        kkm: subject.kkmDefault,
        score: null,
        predicate: '',
        description: '',
        isManualDesc: false,
        sortOrder: subject.sortOrder,
      })),
    teacherNote: buildDefaultTeacherNote(
      student.nickname || student.fullName,
      settings.defaultNoteTemplate,
      student.fullName,
    ),
    sickDays: 0,
    permitDays: 0,
    absentDays: 0,
    teacherNameSnapshot: teacherName,
    headNameSnapshot: settings.headName,
    updatedAt: new Date().toISOString(),
  };
}

export interface ParsedCsvStudent {
  nis: string;
  fullName: string;
  className: string;
  defaultJilid: string;
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

export function parseStudentsCsv(rawText: string): {
  rows: ParsedCsvStudent[];
  errors: string[];
} {
  const lines = rawText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return { rows: [], errors: ['Teks CSV masih kosong.'] };
  }

  const delimiter = lines[0].includes(';')
    ? ';'
    : lines[0].includes('\t')
      ? '\t'
      : ',';

  const rows: ParsedCsvStudent[] = [];
  const errors: string[] = [];

  lines.forEach((line, index) => {
    const parts = splitCsvLine(line, delimiter);
    if (index === 0 && /nis|nomor induk/i.test(parts[0] || '') && /nama/i.test(parts[1] || '')) {
      return;
    }
    const [nis = '', fullName = '', className = '', defaultJilid = ''] = parts;
    if (!nis || !fullName) {
      errors.push(`Baris ${index + 1}: Nomor Induk dan Nama Santri wajib diisi.`);
      return;
    }
    rows.push({ nis, fullName, className, defaultJilid });
  });

  return { rows, errors };
}
