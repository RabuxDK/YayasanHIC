import * as XLSX from 'xlsx';
import type { AcademicYear, AkhlakClass, AkhlakSettings, PeriodMode } from '../types/akhlak';
import {
  getPeriodLabel,
  parseStudentsCsv,
  type StudentAkhlakSummary,
} from './akhlakLogic';

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadStudentTemplateCsv(): void {
  const content = [
    'NIS,Nama Lengkap',
    '25260011,Kanaya Rengganis Wicaksono',
    '25260012,Rasya Hafidz Aurino',
    '25260013,Aisyah Azzahra',
  ].join('\r\n');
  const blob = new Blob([`\uFEFF${content}`], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, 'template-siswa-rapor-akhlak.csv');
}

export function downloadStudentTemplateXlsx(): void {
  const rows = [
    ['NIS', 'Nama Lengkap'],
    ['25260011', 'Kanaya Rengganis Wicaksono'],
    ['25260012', 'Rasya Hafidz Aurino'],
    ['25260013', 'Aisyah Azzahra'],
  ];
  const sheet = XLSX.utils.aoa_to_sheet(rows);
  sheet['!cols'] = [{ wch: 16 }, { wch: 36 }];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, 'Daftar Siswa');
  const buffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerDownload(blob, 'template-siswa-rapor-akhlak.xlsx');
}

export async function parseStudentImportFile(
  file: File,
): Promise<{ nis: string; fullName: string }[]> {
  const name = file.name.toLowerCase();
  if (name.endsWith('.csv') || name.endsWith('.txt')) {
    const text = await file.text();
    return parseStudentsCsv(text);
  }

  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return [];
  const sheet = workbook.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json<(string | number | null)[]>(sheet, {
    header: 1,
    blankrows: false,
  });

  const parsed: { nis: string; fullName: string }[] = [];
  rawRows.forEach((row, index) => {
    const nis = String(row?.[0] ?? '').trim();
    const fullName = String(row?.[1] ?? '').trim();
    if (!nis || !fullName) return;
    if (
      index === 0 &&
      (nis.toLowerCase().includes('nis') ||
        nis.toLowerCase().includes('nomor') ||
        fullName.toLowerCase().includes('nama'))
    ) {
      return;
    }
    parsed.push({ nis, fullName });
  });
  return parsed;
}

export function exportAkhlakRecapXlsx(params: {
  settings: AkhlakSettings;
  academicYear: AcademicYear | undefined;
  period: PeriodMode;
  classFilterLabel: string;
  summaries: StudentAkhlakSummary[];
  classesById: Map<string, AkhlakClass>;
}): void {
  const { settings, academicYear, period, classFilterLabel, summaries, classesById } = params;
  if (summaries.length === 0) return;

  const valueHeaders = summaries[0].items.map(
    (item, idx) => `${idx + 1}. ${item.nobleValue.title}`,
  );

  const metaRows: (string | number)[][] = [
    [`REKAP CAPAIAN RAPOR AKHLAK (${settings.name})`],
    [`Tahun Ajaran: ${academicYear?.name ?? '-'} | Periode: ${getPeriodLabel(period)} | Filter: ${classFilterLabel}`],
    [],
    ['No', 'NIS', 'Nama Siswa', 'Kelas', 'Jenjang', ...valueHeaders, 'Rata-rata (%)', 'Kelengkapan (%)'],
  ];

  summaries.forEach((sum, idx) => {
    const cls = classesById.get(sum.student.classId) ?? sum.classItem;
    metaRows.push([
      idx + 1,
      sum.student.nis,
      sum.student.fullName,
      cls.name,
      `Kelas ${cls.gradeBand}`,
      ...sum.items.map((item) => (item.percent === null ? '-' : item.percent)),
      sum.averagePercent === null ? '-' : sum.averagePercent,
      sum.completionPercent,
    ]);
  });

  const sheet = XLSX.utils.aoa_to_sheet(metaRows);
  sheet['!cols'] = [
    { wch: 5 },
    { wch: 14 },
    { wch: 28 },
    { wch: 16 },
    { wch: 11 },
    ...valueHeaders.map(() => ({ wch: 16 })),
    { wch: 14 },
    { wch: 16 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, 'Rekap Akhlak');
  const buffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const safeSlug = classFilterLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  triggerDownload(blob, `rekap-rapor-akhlak-${safeSlug}-${period}.xlsx`);
}
