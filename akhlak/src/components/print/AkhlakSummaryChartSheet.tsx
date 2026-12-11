import type {
  AcademicYear,
  AkhlakSettings,
  PeriodMode,
} from '../../types/akhlak';
import {
  getReportDateForPeriod,
  type StudentAkhlakSummary,
} from '../../services/akhlakLogic';

interface AkhlakSummaryChartSheetProps {
  summary: StudentAkhlakSummary;
  settings: AkhlakSettings;
  academicYear: AcademicYear | undefined;
  period: PeriodMode;
  facilitator1Name: string;
  facilitator2Name: string | null;
}

const PAGE_W = 794;
const PAGE_H = 1123;
const CHART_TOP = 226;
const CHART_BOTTOM = 590;
const CHART_H = CHART_BOTTOM - CHART_TOP; // 364px -> 3.64px per 1%
const PLOT_LEFT = 72;
const PLOT_RIGHT = 750;
const CONCLUSION_FONT = 12.5;
const CONCLUSION_LINE_H = 20;
const CONCLUSION_TEXT_X = 64;
const CONCLUSION_TEXT_W = 666; // tepi kanan kotak 750 dikurangi margin 20
const CONCLUSION_MAX_CHARS = 95;

const BAR_COLORS = [
  { front: '#2f5bd8', side: '#1f3f9e', top: '#6f93f0' },
  { front: '#16a085', side: '#0e7662', top: '#55c9b3' },
  { front: '#e08a1e', side: '#a96310', top: '#f5b865' },
  { front: '#8e44ad', side: '#65307d', top: '#bb82d3' },
  { front: '#d6455d', side: '#9d2c40', top: '#ee8394' },
  { front: '#2e86c1', side: '#1f6089', top: '#76b6dd' },
];

/** Bungkus teks per kata; kata yang lebih panjang dari batas dipotong keras. */
function wrapWords(text: string, maxChars: number, maxLines: number): string[] {
  const lines: string[] = [];
  let current = '';
  for (const rawWord of text.trim().split(/\s+/).filter(Boolean)) {
    let word = rawWord;
    while (word.length > maxChars) {
      if (current) {
        lines.push(current);
        current = '';
      }
      lines.push(word.slice(0, maxChars));
      word = word.slice(maxChars);
    }
    if (!current) current = word;
    else if ((current + ' ' + word).length <= maxChars) current += ' ' + word;
    else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = kept[maxLines - 1].replace(/.{0,2}$/, '') + '..';
    return kept;
  }
  return lines;
}

function layoutLabel(title: string, slotW: number): { lines: string[]; fontSize: number } {
  const CHAR = 0.6; // lebar rata-rata glyph bold terhadap font size
  const longest = Math.max(1, ...title.split(/\s+/).map((w) => w.length));
  const avail = slotW - 6;
  const fontSize = Math.max(7.5, Math.min(13, avail / (longest * CHAR)));
  const maxChars = Math.max(4, Math.floor(avail / (fontSize * CHAR)));
  return { lines: wrapWords(title, maxChars, 5), fontSize };
}

function toTitleCase(value: string): string {
  return value
    .toLowerCase()
    .replace(/(^|[\s'-])([a-z])/g, (_m, sep: string, ch: string) => sep + ch.toUpperCase());
}

function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} dan ${names[names.length - 1]}`;
}

export function buildConclusion(summary: StudentAkhlakSummary): string {
  const name = toTitleCase(summary.student.fullName.trim());
  const scored = summary.items.filter(
    (i): i is typeof i & { percent: number } => i.percent !== null,
  );
  if (scored.length === 0 || summary.averagePercent === null) {
    return `Belum ada penilaian bulanan yang terisi untuk Ananda ${name} pada periode ini, sehingga kesimpulan capaian akhlak terpuji belum dapat disusun.`;
  }

  const avg = summary.averagePercent;
  const level =
    avg >= 90 ? 'sangat baik' : avg >= 75 ? 'baik' : avg >= 60 ? 'cukup baik' : 'masih perlu ditingkatkan';
  const max = Math.max(...scored.map((i) => i.percent));
  const min = Math.min(...scored.map((i) => i.percent));
  const highest = scored.filter((i) => i.percent === max).map((i) => i.nobleValue.title);
  const lowest = scored.filter((i) => i.percent === min).map((i) => i.nobleValue.title);
  const top3 = (names: string[]) =>
    names.length > 3 ? `${names.slice(0, 3).join(', ')}, dan ${names.length - 3} lainnya` : joinNames(names);

  let text = `Alhamdulillah, Ananda ${name} menunjukkan capaian akhlak terpuji yang ${level} pada periode ini dengan rata-rata ${avg}% dari ${scored.length} Nilai Mulia yang telah dinilai.`;
  if (scored.length > 1 && max !== min) {
    if (max - min <= 5) {
      text += ` Capaian Ananda relatif merata, dengan capaian tertinggi pada ${top3(highest)} (${max}%) dan capaian terendah pada ${top3(lowest)} (${min}%).`;
    } else {
      text += ` Capaian tertinggi diraih pada ${top3(highest)} (${max}%), sedangkan ${top3(lowest)} (${min}%) merupakan capaian terendah yang perlu ditingkatkan melalui pendampingan dan pembiasaan di sekolah maupun di rumah.`;
    }
  } else if (scored.length > 1) {
    text += ` Seluruh Nilai Mulia yang dinilai memperoleh capaian yang sama, yaitu ${max}%.`;
  } else {
    text += ` Capaian pada ${top3(highest)} sebesar ${max}%.`;
  }
  text += ' Semoga Ananda senantiasa istiqamah dalam berakhlak terpuji.';
  return text;
}

export function AkhlakSummaryChartSheet({
  summary,
  settings,
  academicYear,
  period,
  facilitator1Name,
  facilitator2Name,
}: AkhlakSummaryChartSheetProps) {
  const { student, classItem, items } = summary;
  const barCount = Math.max(1, items.length);
  const slotW = (PLOT_RIGHT - PLOT_LEFT) / barCount;
  const barW = Math.max(18, Math.min(76, slotW * 0.5));
  const depthX = Math.min(16, barW * 0.3);
  const depthY = depthX * 0.55;
  const conclusionLines = wrapWords(buildConclusion(summary), CONCLUSION_MAX_CHARS, 6);
  const conclusionH = 50 + Math.max(0, conclusionLines.length - 1) * CONCLUSION_LINE_H;
  const labelLayouts = items.map((item) => layoutLabel(item.nobleValue.title, slotW));
  const labelsBottom =
    labelLayouts.length > 0
      ? Math.max(
          ...labelLayouts.map(
            (label) =>
              CHART_BOTTOM + 26 + (label.lines.length - 1) * label.fontSize * 1.25 + label.fontSize,
          ),
        )
      : CHART_BOTTOM + 26;
  const conclusionTop = Math.max(CHART_BOTTOM + 60, labelsBottom + 22);
  const reportDate = getReportDateForPeriod(academicYear, period);

  return (
    <div className="ak-a4-sheet">
      <svg
        viewBox={`0 0 ${PAGE_W} ${PAGE_H}`}
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label={`Grafik Pencapaian Santri ${student.fullName}`}
      >
        <rect x="0" y="0" width={PAGE_W} height={PAGE_H} fill="#ffffff" />

        {/* Logo Rumah Qur'an kiri atas */}
        <image
          href={settings.logoUrl || '/images/logo-hic-320.png'}
          x="44"
          y="20"
          width="80"
          height="80"
          preserveAspectRatio="xMidYMid meet"
        />

        {/* Judul kaligrafi kanan atas */}
        <text
          x={PAGE_W - 44}
          y="74"
          textAnchor="end"
          fontFamily="Caveat, cursive"
          fontSize="50"
          fontWeight="700"
          fill="#111111"
        >
          Grafik Pencapaian Santri
        </text>

        {/* Kotak Identitas: Nama & Kelas */}
        <g transform="translate(0 20)">
          <rect
            x="44"
            y="102"
            width="444"
            height="54"
            fill="none"
            stroke="#333333"
            strokeWidth="1.15"
          />
          <rect x="56" y="94" width="44" height="16" fill="#ffffff" />
          <text
            x="60"
            y="106"
            fontFamily="Plus Jakarta Sans, sans-serif"
            fontSize="11.5"
            fill="#555555"
          >
            Nama
          </text>
          <text
            x="62"
            y="138"
            fontFamily="Plus Jakarta Sans, sans-serif"
            fontSize={student.fullName.length > 26 ? '16' : '19'}
            fontWeight="700"
            letterSpacing="0.03em"
            fill="#111111"
          >
            {student.fullName.toUpperCase()}
          </text>

          <rect
            x="506"
            y="102"
            width="244"
            height="54"
            fill="none"
            stroke="#333333"
            strokeWidth="1.15"
          />
          <rect x="518" y="94" width="44" height="16" fill="#ffffff" />
          <text
            x="522"
            y="106"
            fontFamily="Plus Jakarta Sans, sans-serif"
            fontSize="11.5"
            fill="#555555"
          >
            Kelas
          </text>
          <text
            x="524"
            y="138"
            fontFamily="Plus Jakarta Sans, sans-serif"
            fontSize="19"
            fontWeight="700"
            letterSpacing="0.03em"
            fill="#111111"
          >
            {classItem.name.toUpperCase()}
          </text>
        </g>

        {/* Grid Horizontal 0% - 100% (dinding belakang) */}
        {[0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((val) => {
          const y = CHART_BOTTOM - (val / 100) * CHART_H;
          return (
            <g key={val}>
              <line
                x1={PLOT_LEFT}
                y1={y}
                x2={PLOT_RIGHT}
                y2={y}
                stroke={val === 0 ? '#777777' : '#d2d8e0'}
                strokeWidth={val === 0 ? '1.1' : '0.85'}
              />
              <text
                x={PLOT_LEFT - 10}
                y={y + 3.5}
                textAnchor="end"
                fontFamily="Plus Jakarta Sans, sans-serif"
                fontSize="10.5"
                fill="#555555"
              >
                {val}
              </text>
            </g>
          );
        })}

        {/* Batang 3D: tabung latar abu-abu + isi berwarna, label nama tegak lurus di bawah */}
        {items.map((item, idx) => {
          const cx = PLOT_LEFT + slotW * (idx + 0.5);
          const pct = item.percent;
          const fillH = pct !== null ? (Math.max(0, Math.min(100, pct)) / 100) * CHART_H : 0;
          const color = BAR_COLORS[idx % BAR_COLORS.length];
          const x0 = cx - barW / 2;
          const x1 = cx + barW / 2;
          const fillTop = CHART_BOTTOM - fillH;
          const label = labelLayouts[idx];

          return (
            <g key={item.nobleValue.id}>
              {/* Bayangan lantai */}
              <ellipse
                cx={cx + depthX / 2}
                cy={CHART_BOTTOM + 3}
                rx={barW / 2 + depthX}
                ry={5}
                fill="#000000"
                opacity="0.12"
              />

              {/* Tabung latar 0-100: sisi kanan, atas, depan */}
              <polygon
                points={`${x1},${CHART_BOTTOM} ${x1 + depthX},${CHART_BOTTOM - depthY} ${x1 + depthX},${CHART_TOP - depthY} ${x1},${CHART_TOP}`}
                fill="#cfd5de"
              />
              <polygon
                points={`${x0},${CHART_TOP} ${x1},${CHART_TOP} ${x1 + depthX},${CHART_TOP - depthY} ${x0 + depthX},${CHART_TOP - depthY}`}
                fill="#eef1f5"
              />
              <rect
                x={x0}
                y={CHART_TOP}
                width={barW}
                height={CHART_H}
                fill="#e3e7ed"
              />

              {/* Isi batang sesuai persentase */}
              {fillH > 0 && (
                <>
                  <rect x={x0} y={fillTop} width={barW} height={fillH} fill={color.front} />
                  <polygon
                    points={`${x1},${CHART_BOTTOM} ${x1 + depthX},${CHART_BOTTOM - depthY} ${x1 + depthX},${fillTop - depthY} ${x1},${fillTop}`}
                    fill={color.side}
                  />
                  <polygon
                    points={`${x0},${fillTop} ${x1},${fillTop} ${x1 + depthX},${fillTop - depthY} ${x0 + depthX},${fillTop - depthY}`}
                    fill={color.top}
                  />
                  {/* Kilap tipis di sisi kiri */}
                  <rect
                    x={x0 + barW * 0.12}
                    y={fillTop}
                    width={Math.max(2, barW * 0.1)}
                    height={fillH}
                    fill="#ffffff"
                    opacity="0.28"
                  />
                </>
              )}

              {/* Angka persentase di atas batang */}
              <text
                x={cx + depthX / 2}
                y={(pct !== null ? fillTop : CHART_BOTTOM) - depthY - 7}
                textAnchor="middle"
                fontFamily="Plus Jakarta Sans, sans-serif"
                fontSize="14"
                fontWeight="800"
                fill="#111111"
              >
                {pct !== null ? `${pct}%` : '-'}
              </text>

              {/* Nama Nilai Mulia: teks tegak biasa, dibungkus per kata */}
              <text
                x={cx + depthX / 2}
                y={CHART_BOTTOM + 26}
                textAnchor="middle"
                fontFamily="Plus Jakarta Sans, sans-serif"
                fontSize={label.fontSize}
                fontWeight="700"
                fill="#111111"
              >
                {label.lines.map((line, lineIdx) => (
                  <tspan
                    key={lineIdx}
                    x={cx + depthX / 2}
                    dy={lineIdx === 0 ? 0 : label.fontSize * 1.25}
                  >
                    {line}
                  </tspan>
                ))}
              </text>
            </g>
          );
        })}

        {/* Kotak kesimpulan */}
        <g>
          <rect
            x="44"
            y={conclusionTop}
            width="706"
            height={conclusionH}
            rx="4"
            fill="#f6f8fb"
            stroke="#333333"
            strokeWidth="1.15"
          />
          <rect x="64" y={conclusionTop - 9} width="78" height="18" fill="#ffffff" />
          <text
            x="103"
            y={conclusionTop + 4}
            textAnchor="middle"
            fontFamily="Plus Jakarta Sans, sans-serif"
            fontSize="12.5"
            fill="#444444"
          >
            Kesimpulan
          </text>
          <text
            fontFamily="Plus Jakarta Sans, sans-serif"
            fontSize={CONCLUSION_FONT}
            fill="#111111"
          >
            {conclusionLines.map((line, lineIdx) => {
              const isLast = lineIdx === conclusionLines.length - 1;
              const justify = !isLast || line.length >= CONCLUSION_MAX_CHARS * 0.6;
              return (
                <tspan
                  key={lineIdx}
                  x={CONCLUSION_TEXT_X}
                  y={conclusionTop + 34 + lineIdx * CONCLUSION_LINE_H}
                  textLength={justify ? CONCLUSION_TEXT_W : undefined}
                  lengthAdjust="spacing"
                >
                  {line}
                </tspan>
              );
            })}
          </text>
        </g>

        {/* Watermark transparan opsional di tengah blok tanda tangan */}
        {settings.watermarkUrl && (
          <image
            href={settings.watermarkUrl}
            x="297"
            y="914"
            width="200"
            height="132"
            opacity="0.22"
            preserveAspectRatio="xMidYMid meet"
          />
        )}

        {/* Kota dan Tanggal Rapor */}
        <text
          x="416"
          y="894"
          fontFamily="Plus Jakarta Sans, sans-serif"
          fontSize="13.5"
          fontWeight="600"
          fill="#111111"
        >
          {settings.city}, {reportDate || '....................'}
        </text>

        {/* Kotak Tanda Tangan Kiri: Fasilitator (1 atau 2 nama) */}
        <g>
          <rect
            x="44"
            y="914"
            width="336"
            height="152"
            fill="none"
            stroke="#333333"
            strokeWidth="1.15"
          />
          <rect x="164" y="905" width="96" height="18" fill="#ffffff" />
          <text
            x="212"
            y="918"
            textAnchor="middle"
            fontFamily="Plus Jakarta Sans, sans-serif"
            fontSize="12.5"
            fill="#444444"
          >
            {settings.facilitatorLabel}
          </text>

          {facilitator2Name ? (
            <>
              <line x1="60" y1="1044" x2="200" y2="1044" stroke="#555555" strokeWidth="0.9" />
              <text
                x="130"
                y="1036"
                textAnchor="middle"
                fontFamily="Plus Jakarta Sans, sans-serif"
                fontSize={facilitator1Name.length > 22 ? '10.5' : '12'}
                fontWeight="600"
                fill="#111111"
              >
                {facilitator1Name}
              </text>

              <line x1="220" y1="1044" x2="364" y2="1044" stroke="#555555" strokeWidth="0.9" />
              <text
                x="292"
                y="1036"
                textAnchor="middle"
                fontFamily="Plus Jakarta Sans, sans-serif"
                fontSize={facilitator2Name.length > 22 ? '10.5' : '12'}
                fontWeight="600"
                fill="#111111"
              >
                {facilitator2Name}
              </text>
            </>
          ) : (
            <>
              <line x1="76" y1="1044" x2="348" y2="1044" stroke="#555555" strokeWidth="0.9" />
              <text
                x="212"
                y="1036"
                textAnchor="middle"
                fontFamily="Plus Jakarta Sans, sans-serif"
                fontSize={facilitator1Name.length > 32 ? '11.2' : '12.8'}
                fontWeight="600"
                fill="#111111"
              >
                {facilitator1Name}
              </text>
            </>
          )}
        </g>

        {/* Kotak Tanda Tangan Kanan: Kepala Sekolah */}
        <g>
          <rect
            x="414"
            y="914"
            width="336"
            height="152"
            fill="none"
            stroke="#333333"
            strokeWidth="1.15"
          />
          <rect x="514" y="905" width="136" height="18" fill="#ffffff" />
          <text
            x="582"
            y="918"
            textAnchor="middle"
            fontFamily="Plus Jakarta Sans, sans-serif"
            fontSize="12.5"
            fill="#444444"
          >
            {settings.headTitle}
          </text>
          <line x1="438" y1="1044" x2="726" y2="1044" stroke="#555555" strokeWidth="0.9" />
          <text
            x="582"
            y="1036"
            textAnchor="middle"
            fontFamily="Plus Jakarta Sans, sans-serif"
            fontSize={settings.headName.length > 32 ? '11.2' : '12.8'}
            fontWeight="600"
            fill="#111111"
          >
            {settings.headName}
          </text>
        </g>
      </svg>
    </div>
  );
}
