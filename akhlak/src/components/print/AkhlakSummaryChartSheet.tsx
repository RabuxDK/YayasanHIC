import type {
  AcademicYear,
  AkhlakSettings,
  PeriodMode,
} from '../../types/akhlak';
import {
  getPeriodLabel,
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
const CHART_TOP = 218;
const CHART_BOTTOM = 568;
const CHART_H = CHART_BOTTOM - CHART_TOP; // 350px -> 3.5px per 1%
const PLOT_LEFT = 72;
const PLOT_RIGHT = 750;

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
  const firstBarX = barCount === 1 ? 410 : 98;
  const lastBarX = 726;
  const stepX = barCount > 1 ? (lastBarX - firstBarX) / (barCount - 1) : 0;
  const reportDate = getReportDateForPeriod(academicYear, period);

  return (
    <div className="ak-a4-sheet">
      <svg
        viewBox={`0 0 ${PAGE_W} ${PAGE_H}`}
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label={`Grafik Pencapaian Siswa ${student.fullName}`}
      >
        <rect x="0" y="0" width={PAGE_W} height={PAGE_H} fill="#ffffff" />

        {/* Judul kaligrafi kanan atas */}
        <text
          x="44"
          y="42"
          fontFamily="Plus Jakarta Sans, sans-serif"
          fontSize="10.5"
          fontWeight="600"
          fill="#555555"
        >
          {settings.name}
        </text>
        <text
          x="44"
          y="58"
          fontFamily="Plus Jakarta Sans, sans-serif"
          fontSize="10"
          fill="#666666"
        >
          {getPeriodLabel(period)} | Tahun Ajaran {academicYear?.name ?? '-'}
        </text>

        <text
          x={PAGE_W - 44}
          y="74"
          textAnchor="end"
          fontFamily="Caveat, cursive"
          fontSize="50"
          fontWeight="700"
          fill="#111111"
        >
          Grafik Pencapaian Siswa
        </text>

        {/* Kotak Identitas: Nama & Kelas */}
        <g>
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

        {/* Grid Horizontal 0% - 100% */}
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

        {/* 13 Batang Vertikal Tabung Termometer + Pil Label Vertikal */}
        {items.map((item, idx) => {
          const cx = firstBarX + idx * stepX;
          const pct = item.percent;
          const fillH = pct !== null ? (Math.max(0, Math.min(100, pct)) / 100) * CHART_H : 0;
          const pillW = 20;
          const pillH = Math.min(286, Math.max(76, item.nobleValue.title.length * 6.9 + 20));
          const pillY = CHART_BOTTOM + 16;

          return (
            <g key={item.nobleValue.id}>
              {/* Tick kecil skala 2% di kiri batang */}
              {Array.from({ length: 51 }, (_, tIdx) => {
                const ty = CHART_BOTTOM - (tIdx / 50) * CHART_H;
                const isMajor = tIdx % 5 === 0;
                return (
                  <line
                    key={tIdx}
                    x1={cx - 12 - (isMajor ? 2.5 : 0)}
                    y1={ty}
                    x2={cx - 8}
                    y2={ty}
                    stroke="#888888"
                    strokeWidth={isMajor ? '0.9' : '0.55'}
                  />
                );
              })}

              {/* Angka persentase di puncak batang */}
              <text
                x={cx}
                y={CHART_TOP - 14}
                textAnchor="middle"
                fontFamily="Plus Jakarta Sans, sans-serif"
                fontSize="13.5"
                fontWeight="700"
                fill="#111111"
              >
                {pct !== null ? `${pct}%` : '-'}
              </text>

              {/* Outline tabung 0-100 */}
              <rect
                x={cx - 7}
                y={CHART_TOP}
                width="14"
                height={CHART_H}
                fill="#ffffff"
                stroke="#111111"
                strokeWidth="2.1"
              />

              {/* Isi hitam solid sesuai persentase */}
              {fillH > 0 && (
                <rect
                  x={cx - 5.2}
                  y={CHART_BOTTOM - fillH}
                  width="10.4"
                  height={fillH}
                  fill="#111111"
                />
              )}

              {/* Bulatan hitam dasar tabung */}
              <circle cx={cx} cy={CHART_BOTTOM} r="9.2" fill="#111111" />

              {/* Pil batang vertikal hitam solid + teks putih dibaca bawah ke atas */}
              <rect
                x={cx - pillW / 2}
                y={pillY}
                width={pillW}
                height={pillH}
                rx="2"
                fill="#111111"
              />
              <text
                transform={`translate(${cx + 4}, ${pillY + pillH - 10}) rotate(-90)`}
                fontFamily="Plus Jakarta Sans, sans-serif"
                fontSize={item.nobleValue.title.length > 34 ? '10.2' : '11.2'}
                fontWeight="700"
                fill="#ffffff"
              >
                {item.nobleValue.title}
              </text>
            </g>
          );
        })}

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
