import { jsPDF } from 'jspdf';
import { autoTable, type CellInput, type UserOptions } from 'jspdf-autotable';
import { aspects, fixedOptions, type CheckKey, type Plan, type Settings } from '../../server/src/daily/model';
import { intelligenceIcons } from './dailyIcons';

const margin = { top: 76, bottom: 44, left: 30, right: 30 };
const BLUE_HEAD = '#5b9bd5';
const BORDER_COLOR = '#1f2730';
const INK = '#101622';

const titleCell = (label: string, colSpan = 1) => ({ content: label, colSpan });

function drawCheckSymbol(pdf: jsPDF, x: number, yCenter: number, checked: boolean) {
  pdf.setDrawColor(INK);
  if (checked) {
    // Crisp checkmark symbol (✓) without box, matching reference template
    pdf.setLineWidth(1.15);
    pdf.line(x + 0.5, yCenter - 0.5, x + 2.8, yCenter + 2.5);
    pdf.line(x + 2.8, yCenter + 2.5, x + 6.8, yCenter - 4.2);
  } else {
    // Empty checkbox square (☐)
    pdf.setLineWidth(0.65);
    pdf.rect(x, yCenter - 4, 7.2, 7.2);
  }
}

function distributeColumns<T>(items: T[], cols: number, customCounts?: number[]): T[][] {
  const result: T[][] = [];
  let cursor = 0;
  for (let c = 0; c < cols; c++) {
    const count = customCounts?.[c] ?? Math.ceil((items.length - cursor) / (cols - c));
    result.push(items.slice(cursor, cursor + count));
    cursor += count;
  }
  return result;
}

export function renderPlan(plan: Plan, logo: string, letterhead: string) {
  const pdf = new jsPDF({ format: 'a4', unit: 'pt', compress: true });
  const { header, content: c } = plan;
  const options = { ...fixedOptions, ...plan.labels };
  const width = pdf.internal.pageSize.width;
  const height = pdf.internal.pageSize.height;
  const area = width - margin.left - margin.right;
  let y = margin.top;

  const next = () => {
    pdf.addPage();
    y = margin.top;
  };

  function table(head: CellInput[][], body: CellInput[][], overrides: UserOptions = {}) {
    if (y > height - margin.bottom - 75) next();
    autoTable(pdf, {
      theme: 'grid',
      margin,
      startY: y,
      head,
      body,
      rowPageBreak: 'avoid',
      styles: {
        font: 'times',
        textColor: INK,
        fontSize: 11,
        cellPadding: 6,
        lineColor: BORDER_COLOR,
        lineWidth: 0.6,
        overflow: 'linebreak',
        valign: 'top',
      },
      headStyles: {
        fillColor: BLUE_HEAD,
        textColor: '#ffffff',
        halign: 'center',
        valign: 'middle',
        fontStyle: 'bold',
        fontSize: 12,
        cellPadding: 4,
        lineColor: BORDER_COLOR,
        lineWidth: 0.6,
      },
      ...overrides,
    });
    y = (pdf as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 11;
  }

  // Draws a multi-column checklist table with ONLY outer box + vertical column dividers (no horizontal item dividers)
  function checklistBlock(heading: string, key: CheckKey, customCounts?: number[]) {
    const all = options[key];
    const columns = distributeColumns(all, 3, customCounts);
    const colWidth = area / 3;
    const fontSize = 10.5;
    const lineHeight = 14.5;
    const padX = 7;
    const padY = 6;
    const textOffset = 14;
    const textWidth = colWidth - padX * 2 - textOffset;

    pdf.setFont('times', 'normal').setFontSize(fontSize);
    const wrappedCols = columns.map(col =>
      col.map(item => ({
        item,
        lines: pdf.splitTextToSize(item, textWidth) as string[],
      })),
    );
    const maxLines = Math.max(1, ...wrappedCols.map(col => col.reduce((sum, entry) => sum + entry.lines.length, 0)));
    const minHeight = padY * 2 + maxLines * lineHeight + 2;

    table([[titleCell(heading, 3)]], [['', '', '']], {
      columnStyles: {
        0: { cellWidth: colWidth },
        1: { cellWidth: colWidth },
        2: { cellWidth: colWidth },
      },
      bodyStyles: { minCellHeight: minHeight, cellPadding: 0 },
      didDrawCell: data => {
        if (data.section !== 'body') return;
        const colEntries = wrappedCols[data.column.index] ?? [];
        const totalColLines = colEntries.reduce((sum, entry) => sum + entry.lines.length, 0);
        const contentH = totalColLines * lineHeight;
        // Vertically center single-item or shorter columns neatly like reference PDF
        const startY = colEntries.length <= 2 && contentH < data.cell.height - padY * 2
          ? data.cell.y + (data.cell.height - contentH) / 2
          : data.cell.y + padY;

        let cursorY = startY;
        pdf.setFont('times', 'normal').setFontSize(fontSize).setTextColor(INK);
        for (const entry of colEntries) {
          const checked = c[key].includes(entry.item);
          drawCheckSymbol(pdf, data.cell.x + padX, cursorY + 7.5, checked);
          for (const line of entry.lines) {
            pdf.text(line, data.cell.x + padX + textOffset, cursorY + 10.5);
            cursorY += lineHeight;
          }
        }
      },
    });
  }

  // 1. DAILY PLAN Identity Box (NO internal column/row divider lines, only outer border)
  const leftPairs: [string, string][] = [
    ['Penyusun', header.author],
    ['Mata Pelajaran', header.subject],
    ['Sekolah', header.school],
    ['Kelas/ Fase', header.grade],
    ['Week/ Pertemuan', header.week],
  ];
  const rightPairs: [string, string, 'normal' | 'bold' | 'italic'][] = [
    ['Topik', header.topic, 'normal'],
    ['Alokasi Waktu', `${header.allocation} (${header.minutes} menit)`, 'bold'],
    ['Tahun Ajaran', header.year, 'normal'],
    ['Semester', header.semester, 'normal'],
    ['Tema', header.theme, 'italic'],
  ];

  const idFont = 10.5;
  const idLineH = 14.2;
  const idPad = 6;
  const leftValX = 86;
  const rightStartX = area * 0.51;
  const rightValX = rightStartX + 74;
  const leftValW = rightStartX - leftValX - 10;
  const rightValW = area - rightValX - 8;

  pdf.setFont('times', 'normal').setFontSize(idFont);
  const leftWrapped = leftPairs.map(([label, val]) => ({
    label,
    lines: pdf.splitTextToSize(val || '-', leftValW) as string[],
  }));
  const rightWrapped = rightPairs.map(([label, val, style]) => {
    pdf.setFont('times', style).setFontSize(idFont);
    return {
      label,
      style,
      lines: pdf.splitTextToSize(val || '-', rightValW) as string[],
    };
  });
  const idRowHeights = leftWrapped.map((l, i) =>
    Math.max(l.lines.length, rightWrapped[i].lines.length) * idLineH,
  );
  const idBoxHeight = idPad * 2 + idRowHeights.reduce((a, b) => a + b, 0);

  table([[titleCell('DAILY PLAN')]], [['']], {
    bodyStyles: { minCellHeight: idBoxHeight, cellPadding: 0 },
    didDrawCell: data => {
      if (data.section !== 'body') return;
      let rowY = data.cell.y + idPad + 10;
      const baseX = data.cell.x + 6;
      for (let i = 0; i < leftWrapped.length; i++) {
        const left = leftWrapped[i];
        const right = rightWrapped[i];
        pdf.setFont('times', 'normal').setFontSize(idFont).setTextColor(INK);
        pdf.text(left.label, baseX, rowY);
        pdf.text(':', baseX + leftValX - 8, rowY);
        left.lines.forEach((line, idx) => pdf.text(line, baseX + leftValX, rowY + idx * idLineH));

        pdf.text(right.label, baseX + rightStartX, rowY);
        pdf.text(':', baseX + rightValX - 8, rowY);
        pdf.setFont('times', right.style).setFontSize(idFont);
        right.lines.forEach((line, idx) => pdf.text(line, baseX + rightValX, rowY + idx * idLineH));

        rowY += idRowHeights[i];
      }
    },
  });

  // 2. PILAR, NILAI MULIA, ASESMEN (3-column boxes without horizontal row lines)
  const schoolShort = header.school.replace(/^(?:SD|SMP|SMA|MI|MTs|MA)\s+/i, '').trim().toUpperCase();
  const pilarHeading = schoolShort ? `PILAR ${schoolShort}` : 'PILAR SEKOLAH';
  const nilaiHeading = schoolShort ? `NILAI MULIA ${schoolShort}` : 'NILAI MULIA';

  checklistBlock(pilarHeading, 'pillars', options.pillars.length === 5 ? [2, 1, 2] : undefined);
  checklistBlock(nilaiHeading, 'values', options.values.length === 13 ? [5, 4, 4] : undefined);
  checklistBlock('ASESMEN', 'assessment', options.assessment.length === 5 ? [2, 1, 2] : undefined);

  // 3. SARANA DAN PRASARANA | TARGET PESERTA DIDIK (2-column single box without horizontal row lines)
  const halfW = area / 2;
  const resFont = 10.5;
  const resLineH = 14.5;
  const resPad = 7;
  pdf.setFont('times', 'normal').setFontSize(resFont);
  const equipWrapped = c.equipment.map((item, i) => ({
    num: `${i + 1}.`,
    lines: pdf.splitTextToSize(item, halfW - resPad * 2 - 18) as string[],
  }));
  const targetWrapped = options.targets.map(item => ({
    item,
    lines: pdf.splitTextToSize(item, halfW - resPad * 2 - 15) as string[],
  }));
  const equipH = equipWrapped.reduce((s, e) => s + e.lines.length * resLineH, 0);
  const targetH = targetWrapped.reduce((s, t) => s + t.lines.length * resLineH, 0);
  const resBoxH = Math.max(equipH, targetH) + resPad * 2 + 2;

  table([[titleCell('SARANA DAN PRASARANA'), titleCell('TARGET PESERTA DIDIK')]], [['', '']], {
    columnStyles: { 0: { cellWidth: halfW }, 1: { cellWidth: halfW } },
    bodyStyles: { minCellHeight: resBoxH, cellPadding: 0 },
    didDrawCell: data => {
      if (data.section !== 'body') return;
      pdf.setFont('times', 'normal').setFontSize(resFont).setTextColor(INK);
      let curY = data.cell.y + resPad;
      if (data.column.index === 0) {
        for (const entry of equipWrapped) {
          pdf.text(entry.num, data.cell.x + resPad, curY + 10.5);
          for (const line of entry.lines) {
            pdf.text(line, data.cell.x + resPad + 16, curY + 10.5);
            curY += resLineH;
          }
        }
      } else {
        for (const entry of targetWrapped) {
          drawCheckSymbol(pdf, data.cell.x + resPad, curY + 7.5, c.targets.includes(entry.item));
          for (const line of entry.lines) {
            pdf.text(line, data.cell.x + resPad + 14, curY + 10.5);
            curY += resLineH;
          }
        }
      }
    },
  });

  // 4. TUJUAN PEMBELAJARAN / AIMS
  table([[titleCell('TUJUAN PEMBELAJARAN / AIMS')]], [[
    'Pada akhir pembelajaran, diharapkan siswa mampu:\n\n' +
    c.aims.map((s, i) => `•   ${s} (${aspects[i].toLowerCase()})`).join('\n\n'),
  ]], { bodyStyles: { fontSize: 10.5, cellPadding: 7 } });

  // ==================== PAGE 2 ====================
  next();

  table([[titleCell('MANFAAT PEMBELAJARAN / OUTCOMES')]], [[
    c.outcomes.map(s => `•   ${s}`).join('\n\n'),
  ]], { bodyStyles: { fontSize: 10.5, cellPadding: 7 } });

  table([[titleCell('PEMAHAMAN BERMAKNA'), titleCell('PERTANYAAN PEMANTIK')]], [[
    c.meaning,
    c.questions.map(s => `•   ${s}`).join('\n\n'),
  ]], {
    columnStyles: { 0: { cellWidth: halfW, halign: 'center' }, 1: { cellWidth: halfW } },
    bodyStyles: { fontSize: 10.5, cellPadding: 7 },
  });

  checklistBlock('METODE', 'methods', options.methods.length === 5 ? [2, 2, 1] : undefined);

  // 5. MULTIPLE INTELLIGENCES (8 columns with actual reference icons!)
  const miItems = options.intelligence;
  const miCols = miItems.length;
  const miColW = area / miCols;
  const miColStyles = Object.fromEntries(miItems.map((_, i) => [i, { cellWidth: miColW }]));

  table(
    [[titleCell('MULTIPLE INTELLIGENCES', miCols)]],
    [
      miItems.map(() => ''),
      miItems.map(() => ''),
    ],
    {
      columnStyles: miColStyles,
      bodyStyles: { cellPadding: 0 },
      didParseCell: data => {
        if (data.section === 'body') {
          data.cell.styles.minCellHeight = data.row.index === 0 ? 52 : 32;
        }
      },
      didDrawCell: data => {
        if (data.section !== 'body') return;
        const label = miItems[data.column.index];
        if (!label) return;
        if (data.row.index === 0) {
          const iconData = intelligenceIcons[label];
          if (iconData) {
            const iconSize = 44;
            const ix = data.cell.x + (data.cell.width - iconSize) / 2;
            const iy = data.cell.y + (data.cell.height - iconSize) / 2;
            pdf.addImage(iconData, 'PNG', ix, iy, iconSize, iconSize, `mi-${data.column.index}`);
          }
        } else if (data.row.index === 1) {
          const checked = c.intelligence.includes(label);
          const padL = 4;
          const labelW = data.cell.width - padL * 2;
          pdf.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(INK);
          drawCheckSymbol(pdf, data.cell.x + padL, data.cell.y + 10.5, checked);
          // Wrap label cleanly without mid-word breaks (matching reference PDF)
          const firstLineW = labelW - 12;
          if (label.includes('-') && pdf.getTextWidth(label) > firstLineW) {
            const [first, ...rest] = label.split('-');
            pdf.text(first + '-', data.cell.x + padL + 11, data.cell.y + 13);
            pdf.text(rest.join('-'), data.cell.x + padL, data.cell.y + 24);
          } else if (pdf.getTextWidth(label) > firstLineW) {
            pdf.text(label, data.cell.x + padL, data.cell.y + 24, { maxWidth: labelW });
          } else {
            pdf.text(label, data.cell.x + padL + 11, data.cell.y + 13);
          }
        }
      },
    },
  );

  // 6. KEGIATAN PEMBELAJARAN - Pendahuluan (SINGLE merged box, no divider between heading and bullets!)
  const drawRichBlock = (
    headingLine: string,
    items: string[],
    bulletPrefix: (i: number) => string,
    cellX: number,
    cellY: number,
    cellW: number,
    pad = 8,
    fontSize = 10.5,
    lineH = 14.5,
  ) => {
    pdf.setFont('times', 'bold').setFontSize(fontSize).setTextColor(INK);
    let curY = cellY + pad + 10;
    pdf.text(headingLine, cellX + pad, curY);
    curY += lineH + 4;
    pdf.setFont('times', 'normal').setFontSize(fontSize);
    for (let i = 0; i < items.length; i++) {
      const prefix = bulletPrefix(i);
      const indent = 16;
      const lines = pdf.splitTextToSize(items[i], cellW - pad * 2 - indent) as string[];
      pdf.text(prefix, cellX + pad + 4, curY);
      for (const line of lines) {
        pdf.text(line, cellX + pad + indent + 4, curY);
        curY += lineH;
      }
      curY += 3;
    }
  };

  const measureRichBlock = (items: string[], cellW: number, pad = 8, fontSize = 10.5, lineH = 14.5) => {
    pdf.setFont('times', 'normal').setFontSize(fontSize);
    const indent = 16;
    let h = pad * 2 + lineH + 6;
    for (const item of items) {
      const lines = pdf.splitTextToSize(item, cellW - pad * 2 - indent) as string[];
      h += lines.length * lineH + 3;
    }
    return h;
  };

  const openingHeading = `Pendahuluan: (${c.opening.minutes} menit)`;
  const openingH = measureRichBlock(c.opening.actions, area);
  table([[titleCell('KEGIATAN PEMBELAJARAN')]], [['']], {
    bodyStyles: { minCellHeight: openingH, cellPadding: 0 },
    didDrawCell: data => {
      if (data.section !== 'body') return;
      drawRichBlock(openingHeading, c.opening.actions, () => '•', data.cell.x, data.cell.y, data.cell.width);
    },
  });

  // ==================== PAGE 3 ====================
  next();

  // 7. Kegiatan Inti & Penutup (ALL steps inside ONE box without horizontal dividers between steps!)
  const coreMinutes = c.steps.reduce((sum, step) => sum + step.minutes, 0);
  const coreHeading = `Kegiatan Inti: (${coreMinutes} menit)`;
  const coreItems = c.steps.map(step => `${step.title} (${step.minutes} menit): ${step.description}`);
  const closingHeading = `Penutup: (${c.closing.minutes} menit)`;

  const coreH = measureRichBlock(coreItems, area, 9, 10.5, 14.5);
  const closingH = measureRichBlock(c.closing.actions, area, 9, 10.5, 14.5);

  table([], [[''], ['']], {
    bodyStyles: { cellPadding: 0 },
    didParseCell: data => {
      if (data.section === 'body') {
        data.cell.styles.minCellHeight = data.row.index === 0 ? coreH : closingH;
      }
    },
    didDrawCell: data => {
      if (data.section !== 'body') return;
      if (data.row.index === 0) {
        drawRichBlock(coreHeading, coreItems, i => `${i + 1}.`, data.cell.x, data.cell.y, data.cell.width, 9);
      } else {
        drawRichBlock(closingHeading, c.closing.actions, i => `${i + 1}.`, data.cell.x, data.cell.y, data.cell.width, 9);
      }
    },
  });

  // 8. ASESMEN: Formatif
  const thirdW = area / 3;
  table(
    [
      [titleCell('ASESMEN: Formatif', 3)],
      aspects.map(a => ({
        content: a,
        styles: { fillColor: '#ffffff', textColor: INK, fontStyle: 'bold', fontSize: 11, halign: 'center' as const },
      })),
    ],
    [c.rubric.map(r => r.formative)],
    {
      columnStyles: { 0: { cellWidth: thirdW }, 1: { cellWidth: thirdW }, 2: { cellWidth: thirdW } },
      bodyStyles: { halign: 'center', fontSize: 10.5, cellPadding: 7 },
    },
  );

  // ==================== PAGE 4 ====================
  next();

  // 9. RUBRIK PENILAIAN (matches reference blue subheader + light grey Aspect column)
  const rubricColW = (area - 92) / 3;
  table(
    [
      [titleCell('RUBRIK PENILAIAN', 4)],
      ['Aspek', 'Improving', 'Good', 'Excellent'],
    ],
    c.rubric.map((r, i) => [aspects[i], r.improving, r.good, r.excellent]),
    {
      columnStyles: {
        0: { cellWidth: 92, fillColor: '#e7e6e6', fontStyle: 'bold', valign: 'middle' },
        1: { cellWidth: rubricColW },
        2: { cellWidth: rubricColW },
        3: { cellWidth: rubricColW },
      },
      bodyStyles: { halign: 'center', fontSize: 10.5, cellPadding: 7 },
    },
  );

  // 10. REFLEKSI & MATERI BAHAN AJAR
  table([[titleCell('REFLEKSI')]], [[c.reflection.map(s => `•   ${s}`).join('\n')]], {
    bodyStyles: { fontSize: 10.5, cellPadding: 7 },
  });
  table([[titleCell('MATERI BAHAN AJAR')]], [[c.materials.map(s => `•   ${s}`).join('\n')]], {
    bodyStyles: { fontSize: 10.5, cellPadding: 7 },
  });

  // 11. Tanda Tangan
  const date = new Date(plan.date + 'T12:00:00').toLocaleDateString('id-ID', { dateStyle: 'long' });
  table(
    [],
    [['\nKepala Sekolah\n\n\n\n\n' + plan.head, `${plan.city}, ${date}\nFasilitator\n\n\n\n\n${plan.signature}`]],
    {
      theme: 'plain',
      bodyStyles: { halign: 'center', valign: 'top', lineWidth: 0, fontSize: 11 },
      columnStyles: { 0: { cellWidth: halfW }, 1: { cellWidth: halfW } },
    },
  );

  // ==================== PAGE HEADERS & FOOTERS ====================
  const size = pdf.getImageProperties(logo);
  const logoMax = 44;
  const scale = logoMax / Math.max(size.width, size.height);
  const letterheadLines = letterhead
    .split('\n')
    .map(l => l.trim())
    .filter(Boolean);

  for (let page = 1; page <= pdf.getNumberOfPages(); page++) {
    pdf.setPage(page);

    const kopY = 14;
    const kopH = 50;
    const logoBoxW = 46;
    const bannerX = 81;
    const bannerW = width - 30 - bannerX;

    // Logo frame at top-left (white fill + crisp blue border matching reference kop)
    pdf.setFillColor('#ffffff').setDrawColor('#4a8bd0').setLineWidth(1.0);
    pdf.rect(30, kopY, logoBoxW, kopH, 'FD');
    pdf.addImage(
      logo,
      'PNG',
      30 + (logoBoxW - size.width * scale) / 2,
      kopY + (kopH - size.height * scale) / 2,
      size.width * scale,
      size.height * scale,
      'logo',
    );

    // Letterhead banner: light grey top + sky-blue mid strip + deep-blue bottom strip + outer blue border
    const greyH = 36;
    const midBlueH = 5.5;
    const botBlueH = kopH - greyH - midBlueH;
    pdf.setFillColor('#e6e7e9').rect(bannerX, kopY, bannerW, greyH, 'F');
    pdf.setFillColor('#7fc8f2').rect(bannerX, kopY + greyH, bannerW, midBlueH, 'F');
    pdf.setFillColor('#0088cc').rect(bannerX, kopY + greyH + midBlueH, bannerW, botBlueH, 'F');
    pdf.setDrawColor('#4a8bd0').setLineWidth(1.0).rect(bannerX, kopY, bannerW, kopH, 'S');

    if (letterheadLines.length > 0) {
      pdf.setTextColor('#222222').setFont('helvetica', 'normal').setFontSize(7.5);
      const shown = letterheadLines.slice(0, 3);
      const lineStep = 8.5;
      const bottomBaseY = kopY + greyH - 4.5;
      const startTextY = bottomBaseY - (shown.length - 1) * lineStep;
      shown.forEach((line, idx) => {
        pdf.text(line, width - 38, startTextY + idx * lineStep, { align: 'right', maxWidth: bannerW - 16 });
      });
    } else {
      pdf.setTextColor('#152949').setFont('times', 'bold').setFontSize(13);
      pdf.text(header.school, width - 38, kopY + greyH - 12, { align: 'right', maxWidth: bannerW - 16 });
    }

    // Footer: horizontal line on left followed by school name on right (matching reference PDF)
    pdf.setFont('helvetica', 'normal').setFontSize(9.5).setTextColor(INK);
    const schoolFooter = header.school.trim();
    const schoolW = pdf.getTextWidth(schoolFooter);
    const footerY = height - 22;
    pdf.text(schoolFooter, width - 34, footerY, { align: 'right' });
    pdf.setDrawColor(INK).setLineWidth(0.75);
    pdf.line(58, footerY + 1, Math.max(80, width - 40 - schoolW), footerY + 1);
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
