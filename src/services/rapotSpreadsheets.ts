import type { ParsedCsvStudent } from './rapotLogic';

const CSV_HEADERS = ['Nomor Induk', 'Nama Santri', 'Kelas', 'Jilid'];

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function buildStudentsCsvTemplate(defaultClassName = 'Ibnu Sina'): string {
  const rows = [
    CSV_HEADERS,
    ['25260001', 'Rasya Hafidz Aurino', defaultClassName, '3'],
  ];
  const body = rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
  // UTF-8 BOM agar Excel langsung membaca karakter secara benar.
  return `\uFEFF${body}\r\n`;
}

export async function buildStudentsXlsxBuffer(
  defaultClassName = 'Ibnu Sina',
): Promise<ArrayBuffer> {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();

  const dataRows = [
    CSV_HEADERS,
    ['25260001', 'Rasya Hafidz Aurino', defaultClassName, '3'],
  ];
  const ws = XLSX.utils.aoa_to_sheet(dataRows);

  // Pastikan sel Nomor Induk bertipe teks agar angka nol di awal tidak hilang.
  if (ws.A2) ws.A2.t = 's';
  ws['!cols'] = [{ wch: 18 }, { wch: 30 }, { wch: 18 }, { wch: 10 }];
  XLSX.utils.book_append_sheet(wb, ws, 'Daftar Santri');

  const guideRows = [
    ['Kolom', 'Keterangan'],
    ['Nomor Induk', 'Wajib diisi dan unik per santri (contoh: 25260001).'],
    ['Nama Santri', 'Wajib diisi nama lengkap santri sesuai dokumen resmi.'],
    ['Kelas', 'Nama kelas/halaqah. Jika kosong akan memakai kelas bawaan saat impor.'],
    ['Jilid', 'Opsional, angka atau nama jilid tahsin awal (contoh: 3).'],
  ];
  const guideSheet = XLSX.utils.aoa_to_sheet(guideRows);
  guideSheet['!cols'] = [{ wch: 18 }, { wch: 64 }];
  XLSX.utils.book_append_sheet(wb, guideSheet, 'Petunjuk');

  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  return out;
}

export async function parseStudentsWorkbookBuffer(buffer: ArrayBuffer): Promise<{
  rows: ParsedCsvStudent[];
  errors: string[];
}> {
  const XLSX = await import('xlsx');
  const wb = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = wb.SheetNames[0];
  if (!firstSheetName) {
    return { rows: [], errors: ['File Excel tidak memiliki lembar kerja (sheet).'] };
  }

  const sheet = wb.Sheets[firstSheetName];
  const rawMatrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    raw: false,
  });

  const nonEmpty = rawMatrix.filter((row) =>
    Array.isArray(row) && row.some((cell) => String(cell ?? '').trim() !== ''),
  );
  if (nonEmpty.length === 0) {
    return { rows: [], errors: ['Lembar kerja Excel masih kosong.'] };
  }

  let startIndex = 0;
  let nisIdx = 0;
  let nameIdx = 1;
  let classIdx = 2;
  let jilidIdx = 3;

  const firstRow = nonEmpty[0].map((c) => String(c ?? '').trim().toLowerCase());
  const looksLikeHeader = firstRow.some((h) => /nis|nomor\s*induk|nama/.test(h));
  if (looksLikeHeader) {
    startIndex = 1;
    const foundNis = firstRow.findIndex((h) => /nis|nomor\s*induk/.test(h));
    const foundName = firstRow.findIndex((h) => /nama/.test(h));
    const foundClass = firstRow.findIndex((h) => /kelas|halaqah/.test(h));
    const foundJilid = firstRow.findIndex((h) => /jilid|tahsin/.test(h));
    if (foundNis >= 0) nisIdx = foundNis;
    if (foundName >= 0) nameIdx = foundName;
    if (foundClass >= 0) classIdx = foundClass;
    if (foundJilid >= 0) jilidIdx = foundJilid;
  }

  const rows: ParsedCsvStudent[] = [];
  const errors: string[] = [];

  for (let i = startIndex; i < nonEmpty.length; i += 1) {
    const row = nonEmpty[i];
    const nis = String(row[nisIdx] ?? '').trim();
    const fullName = String(row[nameIdx] ?? '').trim();
    const className = String(row[classIdx] ?? '').trim();
    const defaultJilid = String(row[jilidIdx] ?? '').trim();

    if (!nis || !fullName) {
      errors.push(`Baris ${i + 1}: Nomor Induk dan Nama Santri wajib diisi.`);
      continue;
    }
    rows.push({ nis, fullName, className, defaultJilid });
  }

  return { rows, errors };
}

export function formatParsedRowsAsCsv(rows: ParsedCsvStudent[]): string {
  const header = CSV_HEADERS.join(', ');
  const body = rows.map((r) => [r.nis, r.fullName, r.className, r.defaultJilid].map(escapeCsvCell).join(', '));
  return [header, ...body].join('\n');
}

export function triggerFileDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export interface LegerRowExport {
  rank: number;
  nis: string;
  fullName: string;
  className: string;
  subjectScores: (number | null)[];
  total: number;
  formattedAverage: string;
  statusLabel: string;
}

export async function buildLegerXlsxBuffer(params: {
  institutionName: string;
  termLabel: string;
  classLabel: string;
  subjectNames: string[];
  rows: LegerRowExport[];
}): Promise<ArrayBuffer> {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();
  const header = [
    'No',
    'Nomor Induk',
    'Nama Santri',
    'Kelas',
    ...params.subjectNames,
    'Jumlah',
    'Rata-rata',
    'Peringkat',
    'Status',
  ];

  const aoa: (string | number)[][] = [
    [`LEGER NILAI RAPOT - ${params.institutionName}`],
    [`${params.termLabel} | Kelas: ${params.classLabel}`],
    [],
    header,
    ...params.rows.map((row, index) => [
      index + 1,
      row.nis,
      row.fullName,
      row.className,
      ...row.subjectScores.map((s) => (s === null ? '-' : s)),
      row.total,
      row.formattedAverage,
      row.rank > 0 ? row.rank : '-',
      row.statusLabel,
    ]),
  ];

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = [
    { wch: 5 },
    { wch: 14 },
    { wch: 28 },
    { wch: 16 },
    ...params.subjectNames.map(() => ({ wch: 14 })),
    { wch: 10 },
    { wch: 10 },
    { wch: 10 },
    { wch: 14 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Leger Nilai');
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
}
