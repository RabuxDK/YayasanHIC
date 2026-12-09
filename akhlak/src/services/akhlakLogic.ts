import type {
  AcademicYear,
  AkhlakClass,
  AkhlakStudent,
  GradeBand,
  MonthlyScore,
  NobleValue,
  PeriodMode,
  ScoreValue,
  ValueAspect,
} from '../types/akhlak';

export interface AkhlakMonthMeta {
  index: number;
  name: string;
  short: string;
  semester: 1 | 2;
}

export const AKHLAK_MONTHS: AkhlakMonthMeta[] = [
  { index: 1, name: 'Juli', short: 'Jul', semester: 1 },
  { index: 2, name: 'Agustus', short: 'Agt', semester: 1 },
  { index: 3, name: 'September', short: 'Sep', semester: 1 },
  { index: 4, name: 'Oktober', short: 'Okt', semester: 1 },
  { index: 5, name: 'November', short: 'Nov', semester: 1 },
  { index: 6, name: 'Desember', short: 'Des', semester: 1 },
  { index: 7, name: 'Januari', short: 'Jan', semester: 2 },
  { index: 8, name: 'Februari', short: 'Feb', semester: 2 },
  { index: 9, name: 'Maret', short: 'Mar', semester: 2 },
  { index: 10, name: 'April', short: 'Apr', semester: 2 },
  { index: 11, name: 'Mei', short: 'Mei', semester: 2 },
  { index: 12, name: 'Juni', short: 'Jun', semester: 2 },
];

export const GRADE_BAND_LABELS: Record<GradeBand, string> = {
  '1-2': 'Kelas 1-2',
  '3-4': 'Kelas 3-4',
  '5-6': 'Kelas 5-6',
};

export function getPeriodMonths(period: PeriodMode): number[] {
  if (period === 'sem1') return [1, 2, 3, 4, 5, 6];
  if (period === 'sem2') return [7, 8, 9, 10, 11, 12];
  return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
}

export function getPeriodLabel(period: PeriodMode): string {
  if (period === 'sem1') return 'Semester 1 (Juli s.d. Desember)';
  if (period === 'sem2') return 'Semester 2 (Januari s.d. Juni)';
  return '1 Tahun Ajaran (Juli s.d. Juni)';
}

export function getReportDateForPeriod(
  year: AcademicYear | undefined,
  period: PeriodMode,
): string {
  if (!year) return '';
  return period === 'sem1' ? year.sem1ReportDate : year.sem2ReportDate;
}

export function aspectAppliesToBand(aspect: ValueAspect, band: GradeBand): boolean {
  if (band === '1-2') return aspect.applies12;
  if (band === '3-4') return aspect.applies34;
  return aspect.applies56;
}

export function scoreKey(aspectId: string, monthIndex: number): string {
  return `${aspectId}::${monthIndex}`;
}

export function buildScoreLookup(
  scores: MonthlyScore[],
  studentId: string,
  academicYearId: string,
): Map<string, ScoreValue> {
  const map = new Map<string, ScoreValue>();
  for (const item of scores) {
    if (item.studentId === studentId && item.academicYearId === academicYearId) {
      map.set(scoreKey(item.aspectId, item.monthIndex), item.score);
    }
  }
  return map;
}

export interface NobleValueSummaryItem {
  nobleValue: NobleValue;
  activeAspects: ValueAspect[];
  allAspects: ValueAspect[];
  percent: number | null;
  filledCount: number;
  totalSlots: number;
}

export interface StudentAkhlakSummary {
  student: AkhlakStudent;
  classItem: AkhlakClass;
  items: NobleValueSummaryItem[];
  averagePercent: number | null;
  totalFilled: number;
  totalSlots: number;
  completionPercent: number;
}

export function calculateStudentSummary(params: {
  student: AkhlakStudent;
  classItem: AkhlakClass;
  academicYearId: string;
  nobleValues: NobleValue[];
  aspects: ValueAspect[];
  scores: MonthlyScore[];
  period: PeriodMode;
}): StudentAkhlakSummary {
  const { student, classItem, academicYearId, nobleValues, aspects, scores, period } = params;
  const months = getPeriodMonths(period);
  const lookup = buildScoreLookup(scores, student.id, academicYearId);

  const activeValues = nobleValues
    .filter((nv) => nv.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title));

  let totalFilled = 0;
  let totalSlots = 0;
  let percentSum = 0;
  let percentCount = 0;

  const items: NobleValueSummaryItem[] = activeValues.map((nv) => {
    const allAspects = aspects
      .filter((a) => a.nobleValueId === nv.id && a.isActive)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    const activeAspects = allAspects.filter((a) => aspectAppliesToBand(a, classItem.gradeBand));

    let sum = 0;
    let filledCount = 0;
    for (const asp of activeAspects) {
      for (const monthIdx of months) {
        const val = lookup.get(scoreKey(asp.id, monthIdx));
        if (val === 1 || val === 2 || val === 3) {
          sum += val;
          filledCount += 1;
        }
      }
    }

    const slots = activeAspects.length * months.length;
    const percent = filledCount > 0 ? Math.round((sum / (filledCount * 3)) * 100) : null;

    totalFilled += filledCount;
    totalSlots += slots;
    if (percent !== null) {
      percentSum += percent;
      percentCount += 1;
    }

    return {
      nobleValue: nv,
      activeAspects,
      allAspects,
      percent,
      filledCount,
      totalSlots: slots,
    };
  });

  const averagePercent = percentCount > 0 ? Math.round(percentSum / percentCount) : null;
  const completionPercent = totalSlots > 0 ? Math.round((totalFilled / totalSlots) * 100) : 0;

  return {
    student,
    classItem,
    items,
    averagePercent,
    totalFilled,
    totalSlots,
    completionPercent,
  };
}

export function parseStudentsCsv(csvText: string): { nis: string; fullName: string }[] {
  const lines = csvText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];
  const firstLine = lines[0];
  const delimiter = firstLine.includes(';') ? ';' : firstLine.includes('\t') ? '\t' : ',';

  const result: { nis: string; fullName: string }[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    const cols = lines[i]
      .split(delimiter)
      .map((cell) => cell.trim().replace(/^"(.*)"$/, '$1').trim());
    if (cols.length < 2) continue;

    const first = cols[0].toLowerCase();
    const second = cols[1].toLowerCase();
    if (i === 0 && (first.includes('nis') || first.includes('nomor') || second.includes('nama'))) {
      continue;
    }

    const nis = cols[0];
    const fullName = cols[1];
    if (nis && fullName) {
      result.push({ nis, fullName });
    }
  }
  return result;
}
