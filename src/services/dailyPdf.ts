import { jsPDF } from 'jspdf';
import { autoTable, type CellHookData, type CellInput, type UserOptions } from 'jspdf-autotable';
import { aspects, checkLabels, fields, fixedOptions, keys, type CheckKey, type Plan, type Settings } from '../../server/src/daily/model';

const margin = { top: 78, bottom: 46, left: 30, right: 30 };
const lines = (items: string[]) => items.map(s => '•  ' + s).join('\n\n');
const numbered = (items: string[]) => items.map((s, i) => (i + 1) + '.  ' + s).join('\n');
const title = (label: string, colSpan = 1) => ({ content: label.toUpperCase(), colSpan });

export function renderPlan(plan: Plan, logo: string, letterhead: string) {
  const pdf = new jsPDF({ format: 'a4', unit: 'pt', compress: true });
  const { header, content: c } = plan;
  const options = { ...fixedOptions, ...plan.labels };
  const width = pdf.internal.pageSize.width;
  const height = pdf.internal.pageSize.height;
  const area = width - margin.left - margin.right;
  let y = margin.top;
  const next = () => { pdf.addPage(); y = margin.top; };
  function table(head: CellInput[][], body: CellInput[][], overrides: UserOptions = {}) {
    if (y > height - margin.bottom - 80) next();
    autoTable(pdf, {
      theme: 'grid', margin, startY: y, head, body, rowPageBreak: 'avoid',
      styles: { font: 'times', textColor: '#101622', fontSize: 11.5, cellPadding: 6,
        lineColor: '#1f2730', lineWidth: 0.6, overflow: 'linebreak', valign: 'middle' },
      headStyles: { fillColor: '#3379ad', textColor: '#ffffff', halign: 'center',
        fontStyle: 'bold', fontSize: 13, cellPadding: 4 },
      ...overrides,
    });
    y = (pdf as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 12;
  }
  function mark(key: CheckKey, { cell, section }: CellHookData) {
    if (section !== 'body' || !cell.raw) return;
    const x = cell.x + 5, mid = cell.y + cell.height / 2;
    pdf.setDrawColor('#142844').setLineWidth(0.6).rect(x, mid - 4, 8, 8);
    if (c[key].includes(String(cell.raw))) {
      pdf.setLineWidth(1.3).line(x + 1, mid, x + 3.5, mid + 3).line(x + 3.5, mid + 3, x + 8, mid - 4);
    }
  }
  function checks(key: CheckKey, count = 3) {
    const all = options[key];
    const rows: string[][] = [];
    for (let i = 0; i < all.length; i += count) {
      rows.push(Array.from({ length: count }, (_, j) => all[i + j] || ''));
    }
    const columnStyles = Object.fromEntries(rows[0].map((_, i) => [i, { cellWidth: area / count }]));
    table([[title(checkLabels[key], count)]], rows, {
      columnStyles,
      bodyStyles: { fontSize: 10.5, cellPadding: { top: 3, bottom: 3, left: 19, right: 4 } },
      didDrawCell: data => mark(key, data),
    });
  }
  const labels = keys(fields);
  table([[title('Daily Plan', 4)]], labels.slice(0, 5).map((key, i) => [
    fields[key], header[key], fields[labels[i + 5]],
    i === 1 ? header.allocation + ' (' + header.minutes + ' menit)' : header[labels[i + 5]],
  ]), {
    bodyStyles: { cellPadding: 3, fontSize: 11 },
    columnStyles: { 0: { cellWidth: 94 }, 1: { cellWidth: 166 }, 2: { cellWidth: 82 } },
  });
  checks('pillars');
  checks('values');
  checks('assessment');
  const resources = Array.from({ length: Math.max(c.equipment.length, options.targets.length) }, (_, i) => [
    c.equipment[i] ? (i + 1) + '.  ' + c.equipment[i] : '', options.targets[i] ?? '',
  ]);
  table([[title('Sarana dan Prasarana'), title('Target Peserta Didik')]], resources, {
    columnStyles: { 0: { cellWidth: area / 2 }, 1: { cellPadding: { top: 3, bottom: 3, left: 19, right: 4 } } },
    bodyStyles: { fontSize: 10.5, cellPadding: 3 },
    didDrawCell: data => { if (data.column.index === 1) mark('targets', data); },
  });
  table([[title('Tujuan Pembelajaran / Aims')]], [[
    'Pada akhir pembelajaran, siswa diharapkan mampu:\n' +
    c.aims.map((s, i) => '•  ' + s + ' (' + aspects[i].toLowerCase() + ')').join('\n'),
  ]]);

  next();
  table([[title('Manfaat Pembelajaran / Outcomes')]], [[lines(c.outcomes)]]);
  table([[title('Pemahaman Bermakna'), title('Pertanyaan Pemantik')]], [[c.meaning, lines(c.questions)]],
    { columnStyles: { 0: { cellWidth: area / 2 } } });
  checks('methods');
  checks('intelligence', 4);
  table([[title('Kegiatan Pembelajaran')]], [
    [{ content: 'Pendahuluan (' + c.opening.minutes + ' menit)', styles: { fontStyle: 'bold' } }],
    [lines(c.opening.actions)],
  ]);

  next();
  const core = c.steps.reduce((sum, step) => sum + step.minutes, 0);
  table([[title('Kegiatan Inti (' + core + ' menit)')]], c.steps.map((step, i) => [
    (i + 1) + '.  ' + step.title + ' (' + step.minutes + ' menit)\n' + step.description,
  ]), { bodyStyles: { fontSize: 12, cellPadding: 10 } });
  table([[title('Penutup (' + c.closing.minutes + ' menit)')]], [[numbered(c.closing.actions)]]);
  const thirds = { 0: { cellWidth: area / 3 }, 1: { cellWidth: area / 3 } };
  table([[title('Asesmen: Formatif', 3)], aspects], [c.rubric.map(r => r.formative)],
    { columnStyles: thirds, bodyStyles: { halign: 'center' } });

  next();
  table([[title('Rubrik Penilaian', 4)], ['Aspek', 'Improving', 'Good', 'Excellent']],
    c.rubric.map((r, i) => [aspects[i], r.improving, r.good, r.excellent]), {
      columnStyles: { 0: { cellWidth: 92, fillColor: '#e6edf4', fontStyle: 'bold' },
        1: { cellWidth: (area - 92) / 3 }, 2: { cellWidth: (area - 92) / 3 } },
      bodyStyles: { halign: 'center', fontSize: 11 },
    });
  table([[title('Refleksi')]], [[c.reflection.map(s => '•  ' + s).join('\n')]]);
  table([[title('Materi Bahan Ajar')]], [[c.materials.map(s => '•  ' + s).join('\n')]]);
  const date = new Date(plan.date + 'T12:00:00').toLocaleDateString('id-ID', { dateStyle: 'long' });
  table([], [['\nKepala Sekolah\n\n\n\n\n' + plan.head, plan.city + ', ' + date + '\nFasilitator\n\n\n\n\n' + plan.signature]],
    { theme: 'plain', bodyStyles: { halign: 'center', valign: 'top', lineWidth: 0 }, columnStyles: { 0: { cellWidth: area / 2 } } });

  const size = pdf.getImageProperties(logo);
  const scale = 46 / Math.max(size.width, size.height);
  for (let page = 1; page <= pdf.getNumberOfPages(); page++) {
    pdf.setPage(page);
    pdf.addImage(logo, 'PNG', 53 - size.width * scale / 2, 40 - size.height * scale / 2,
      size.width * scale, size.height * scale, 'logo');
    pdf.setFillColor('#e9eef4').rect(82, 16, width - 112, 43, 'F');
    pdf.setFillColor('#1481bc').rect(82, 59, width - 112, 6, 'F');
    pdf.setTextColor('#152949').setFont('times', 'bold').setFontSize(14);
    pdf.setFontSize(Math.min(14, (width - 133) * 14 / pdf.getTextWidth(header.school)));
    pdf.text(header.school, width - 38, letterhead ? 31 : 42, { align: 'right' });
    pdf.setFont('times', 'normal').setFontSize(8);
    pdf.text(letterhead, width - 38, 43, { align: 'right', maxWidth: width - 133 });
    pdf.setDrawColor('#47678c').setLineWidth(0.6).line(30, height - 34, width - 30, height - 34);
    pdf.setFontSize(9).text(header.school, 30, height - 20, { maxWidth: area - 76 });
    pdf.text(page + ' / ' + pdf.getNumberOfPages(), width - 30, height - 20, { align: 'right' });
  }
  return pdf;
}

async function resolveLogo(settings: Settings): Promise<string> {
  if (settings.logo) return settings.logo;
  const res = await fetch('/images/logo-hic-160.png');
  if (!res.ok) throw new Error('Logo HIC tidak dapat dimuat.');
  const blob = await res.blob();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Gagal membaca file logo.'));
    reader.readAsDataURL(blob);
  });
}

export function buildPlanFilename(plan: Plan): string {
  const { subject, week, topic } = plan.header;
  const clean = (text: string) =>
    text.trim().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 64);
  const parts = ['Daily-Plan', clean(subject), 'Week' + clean(week.split('/')[0]), clean(topic)].filter(Boolean);
  return parts.join('-') + '.pdf';
}

export interface RenderedPlanPdf {
  blob: Blob;
  filename: string;
  pageCount: number;
}

export async function createPlanPdf(plan: Plan, settings: Settings): Promise<RenderedPlanPdf> {
  const logo = await resolveLogo(settings);
  const pdf = renderPlan(plan, logo, settings.letterhead);
  const blob = pdf.output('blob');
  return {
    blob,
    filename: buildPlanFilename(plan),
    pageCount: pdf.getNumberOfPages(),
  };
}

export function triggerPdfDownload(url: string, filename: string): void {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export async function downloadPlan(plan: Plan, settings: Settings) {
  const { blob, filename } = await createPlanPdf(plan, settings);
  const url = URL.createObjectURL(blob);
  try {
    triggerPdfDownload(url, filename);
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
