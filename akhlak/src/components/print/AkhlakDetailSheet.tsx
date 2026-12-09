import type {
  AcademicYear,
  AkhlakClass,
  AkhlakStudent,
  MonthlyScore,
  NobleValue,
  PeriodMode,
  ScoreValue,
  ValueAspect,
} from '../../types/akhlak';
import {
  AKHLAK_MONTHS,
  buildScoreLookup,
  getPeriodMonths,
  scoreKey,
} from '../../services/akhlakLogic';

interface DetailGroupChunk {
  nobleValue: NobleValue;
  titleSuffix: string;
  aspects: ValueAspect[];
}

interface AkhlakDetailSheetProps {
  student: AkhlakStudent;
  classItem: AkhlakClass;
  academicYear: AcademicYear | undefined;
  nobleValues: NobleValue[];
  aspects: ValueAspect[];
  scores: MonthlyScore[];
  period: PeriodMode;
}

const PAGE_W = 794;
const PAGE_H = 1123;
const HEADER_HEIGHT = 86;
const GROUP_HEADER_H = 74;
const GROUP_GAP = 22;
const BAND_X = [286, 312, 338] as const;
const MONTH_START_X = 396;
const MONTH_STEP_X = 31;
const LEVEL_OFFSETS = [13, 28, 43] as const; // score 3, 2, 1

function wrapText(text: string, maxChars: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines;
}

function measureAspectHeight(aspect: ValueAspect): number {
  const lines = wrapText(aspect.text, 31);
  return Math.max(58, lines.length * 14 + 20);
}

function paginateGroups(
  nobleValues: NobleValue[],
  aspects: ValueAspect[],
): DetailGroupChunk[][] {
  const activeValues = nobleValues
    .filter((nv) => nv.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title));

  const maxBottom = PAGE_H - 36;
  const pages: DetailGroupChunk[][] = [];
  let currentPage: DetailGroupChunk[] = [];
  let currentY = HEADER_HEIGHT + 14;

  for (const nv of activeValues) {
    const nvAspects = aspects
      .filter((a) => a.nobleValueId === nv.id && a.isActive)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    if (nvAspects.length === 0) continue;

    let remaining = [...nvAspects];
    let chunkIdx = 0;

    while (remaining.length > 0) {
      const firstRowH = measureAspectHeight(remaining[0]);
      if (currentPage.length > 0 && currentY + GROUP_HEADER_H + firstRowH > maxBottom) {
        pages.push(currentPage);
        currentPage = [];
        currentY = HEADER_HEIGHT + 14;
      }

      const fitted: ValueAspect[] = [];
      let usedH = GROUP_HEADER_H;
      for (const asp of remaining) {
        const rowH = measureAspectHeight(asp);
        if (fitted.length > 0 && currentY + usedH + rowH > maxBottom) {
          break;
        }
        fitted.push(asp);
        usedH += rowH;
      }

      currentPage.push({
        nobleValue: nv,
        titleSuffix: chunkIdx > 0 ? ' (Lanjutan)' : '',
        aspects: fitted,
      });

      currentY += usedH + GROUP_GAP;
      remaining = remaining.slice(fitted.length);
      chunkIdx += 1;

      if (remaining.length > 0) {
        pages.push(currentPage);
        currentPage = [];
        currentY = HEADER_HEIGHT + 14;
      }
    }
  }

  if (currentPage.length > 0) {
    pages.push(currentPage);
  }
  return pages;
}

export function AkhlakDetailSheet({
  student,
  classItem,
  academicYear,
  nobleValues,
  aspects,
  scores,
  period,
}: AkhlakDetailSheetProps) {
  const pages = paginateGroups(nobleValues, aspects);
  const lookup = buildScoreLookup(scores, student.id, academicYear?.id ?? '');
  const visibleMonths = new Set(getPeriodMonths(period));

  if (pages.length === 0) {
    return null;
  }

  return (
    <>
      {pages.map((chunks, pageIndex) => {
        let groupCursorY = HEADER_HEIGHT + 14;

        return (
          <div className="ak-a4-sheet" key={`${student.id}-detail-${pageIndex}`}>
            <svg
              viewBox={`0 0 ${PAGE_W} ${PAGE_H}`}
              xmlns="http://www.w3.org/2000/svg"
              role="img"
              aria-label={`Lembar Rapor Akhlak ${student.fullName} halaman ${pageIndex + 1}`}
            >
              <rect x="0" y="0" width={PAGE_W} height={PAGE_H} fill="#ffffff" />

              {/* Header halaman */}
              <text
                x="38"
                y="38"
                fontFamily="Plus Jakarta Sans, sans-serif"
                fontSize="11"
                fontWeight="600"
                fill="#444444"
              >
                {student.fullName} ({classItem.name})
              </text>
              <text
                x="38"
                y="54"
                fontFamily="Plus Jakarta Sans, sans-serif"
                fontSize="10"
                fill="#666666"
              >
                Tahun Ajaran {academicYear?.name ?? '-'} | Halaman {pageIndex + 1} dari {pages.length}
              </text>

              <text
                x={PAGE_W - 42}
                y="68"
                textAnchor="end"
                fontFamily="Caveat, cursive"
                fontSize="54"
                fontWeight="700"
                fill="#111111"
              >
                Rapor Akhlak
              </text>

              {chunks.map((chunk) => {
                const groupTop = groupCursorY;
                const rowsStartY = groupTop + GROUP_HEADER_H;

                const rowMetrics = chunk.aspects.map((asp) => ({
                  aspect: asp,
                  lines: wrapText(asp.text, 31),
                  height: measureAspectHeight(asp),
                  y: 0,
                }));

                let rowCursor = rowsStartY;
                for (const rm of rowMetrics) {
                  rm.y = rowCursor;
                  rowCursor += rm.height;
                }

                const totalGroupH = rowCursor - groupTop;
                groupCursorY += totalGroupH + GROUP_GAP;

                const pillTitle = `${chunk.nobleValue.title}${chunk.titleSuffix}`;
                const pillLines = wrapText(pillTitle, 24);
                const pillFontSize = pillLines.length >= 3 ? 11.5 : 13;
                const pillLineH = pillLines.length >= 3 ? 14 : 16.5;
                const longestLen = Math.max(...pillLines.map((l) => l.length));
                const pillW = Math.min(234, Math.max(108, longestLen * (pillFontSize * 0.62) + 28));
                const pillH = Math.max(34, pillLines.length * pillLineH + 16);
                const pillX = 36 + (234 - pillW);
                const pillY = groupTop + (GROUP_HEADER_H - pillH - 12);

                const bandDefs = [
                  { key: '1-2', label: 'Kelas 1-2', x: BAND_X[0], check: (a: ValueAspect) => a.applies12 },
                  { key: '3-4', label: 'Kelas 3-4', x: BAND_X[1], check: (a: ValueAspect) => a.applies34 },
                  { key: '5-6', label: 'Kelas 5-6', x: BAND_X[2], check: (a: ValueAspect) => a.applies56 },
                ] as const;

                return (
                  <g key={`${chunk.nobleValue.id}-${pageIndex}`}>
                    {/* Speech-bubble pill gelap untuk judul Nilai Mulia */}
                    <rect
                      x={pillX}
                      y={pillY}
                      width={pillW}
                      height={pillH}
                      rx="9"
                      fill="#111111"
                    />
                    <polygon
                      points={`${pillX + pillW - 34},${pillY + pillH - 1} ${pillX + pillW - 18},${pillY + pillH - 1} ${pillX + pillW - 22},${pillY + pillH + 10}`}
                      fill="#111111"
                    />
                    {pillLines.map((line, lIdx) => (
                      <text
                        key={lIdx}
                        x={pillX + pillW / 2}
                        y={pillY + (pillH - (pillLines.length - 1) * pillLineH) / 2 + 4 + lIdx * pillLineH}
                        textAnchor="middle"
                        fontFamily="Plus Jakarta Sans, sans-serif"
                        fontSize={pillFontSize}
                        fontWeight="700"
                        fill="#ffffff"
                      >
                        {line}
                      </text>
                    ))}

                    {/* Label vertikal 3 jenjang */}
                    {bandDefs.map((bd) => {
                      const activeRowIndices = rowMetrics
                        .map((rm, idx) => (bd.check(rm.aspect) ? idx : -1))
                        .filter((idx) => idx >= 0);
                      const firstActive = activeRowIndices[0];
                      const lastActive = activeRowIndices[activeRowIndices.length - 1];
                      const isStudentBand = classItem.gradeBand === bd.key;

                      return (
                        <g key={bd.key}>
                          <text
                            transform={`translate(${bd.x + 4}, ${rowsStartY - 8}) rotate(-90)`}
                            fontFamily="Plus Jakarta Sans, sans-serif"
                            fontSize="10.5"
                            fontWeight={isStudentBand ? '700' : '600'}
                            fill="#111111"
                          >
                            {bd.label}
                          </text>
                          {firstActive !== undefined && lastActive !== undefined && (
                            <line
                              x1={bd.x}
                              y1={rowMetrics[firstActive].y + LEVEL_OFFSETS[0]}
                              x2={bd.x}
                              y2={rowMetrics[lastActive].y + LEVEL_OFFSETS[0]}
                              stroke="#111111"
                              strokeWidth="1.35"
                              strokeDasharray="5 5"
                            />
                          )}
                        </g>
                      );
                    })}

                    {/* Label vertikal 12 bulan */}
                    {AKHLAK_MONTHS.map((m, mIdx) => {
                      const mx = MONTH_START_X + mIdx * MONTH_STEP_X;
                      return (
                        <text
                          key={m.index}
                          transform={`translate(${mx + 4}, ${rowsStartY - 8}) rotate(-90)`}
                          fontFamily="Plus Jakarta Sans, sans-serif"
                          fontSize="10.5"
                          fontWeight="500"
                          fill="#111111"
                        >
                          {m.name}
                        </text>
                      );
                    })}

                    {/* Baris aspek + titik jenjang + matriks 12 bulan × 3 level */}
                    {rowMetrics.map((rm) => {
                      const plottedPoints: { x: number; y: number; score: ScoreValue }[] = [];
                      AKHLAK_MONTHS.forEach((m, mIdx) => {
                        if (!visibleMonths.has(m.index)) return;
                        const s = lookup.get(scoreKey(rm.aspect.id, m.index));
                        if (s === 1 || s === 2 || s === 3) {
                          const levelIdx = 3 - s;
                          plottedPoints.push({
                            x: MONTH_START_X + mIdx * MONTH_STEP_X,
                            y: rm.y + LEVEL_OFFSETS[levelIdx],
                            score: s,
                          });
                        }
                      });

                      return (
                        <g key={rm.aspect.id}>
                          {/* Teks aspek rata kanan */}
                          {rm.lines.map((line, lIdx) => (
                            <text
                              key={lIdx}
                              x="264"
                              y={rm.y + 16 + lIdx * 13.5}
                              textAnchor="end"
                              fontFamily="Plus Jakarta Sans, sans-serif"
                              fontSize="10.8"
                              fill="#1c1c1c"
                            >
                              {line}
                            </text>
                          ))}

                          {/* Lingkaran jenjang kelas yang berlaku */}
                          {bandDefs.map((bd) =>
                            bd.check(rm.aspect) ? (
                              <circle
                                key={bd.key}
                                cx={bd.x}
                                cy={rm.y + LEVEL_OFFSETS[0]}
                                r="4.2"
                                fill="#ffffff"
                                stroke="#111111"
                                strokeWidth={classItem.gradeBand === bd.key ? '2' : '1.4'}
                              />
                            ) : null,
                          )}

                          {/* Label level 3>, 2>, 1> */}
                          {[3, 2, 1].map((lvl, idx) => (
                            <text
                              key={lvl}
                              x="378"
                              y={rm.y + LEVEL_OFFSETS[idx] + 3.5}
                              textAnchor="end"
                              fontFamily="Plus Jakarta Sans, sans-serif"
                              fontSize="9.8"
                              fontWeight="600"
                              fill="#111111"
                            >
                              {lvl} ›
                            </text>
                          ))}

                          {/* Semua lingkaran kosong 12 × 3 */}
                          {AKHLAK_MONTHS.map((m, mIdx) => {
                            const cx = MONTH_START_X + mIdx * MONTH_STEP_X;
                            return LEVEL_OFFSETS.map((off, lIdx) => (
                              <circle
                                key={`${m.index}-${lIdx}`}
                                cx={cx}
                                cy={rm.y + off}
                                r="4"
                                fill="#ffffff"
                                stroke="#111111"
                                strokeWidth="1.25"
                              />
                            ));
                          })}

                          {/* Garis penghubung hitam tebal antar bulan yang dinilai */}
                          {plottedPoints.length >= 2 && (
                            <polyline
                              fill="none"
                              stroke="#111111"
                              strokeWidth="2.6"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              points={plottedPoints.map((pt) => `${pt.x},${pt.y}`).join(' ')}
                            />
                          )}

                          {/* Titik hitam penuh untuk skor terisi */}
                          {plottedPoints.map((pt, pIdx) => (
                            <circle
                              key={pIdx}
                              cx={pt.x}
                              cy={pt.y}
                              r="4.7"
                              fill="#111111"
                            />
                          ))}
                        </g>
                      );
                    })}
                  </g>
                );
              })}
            </svg>
          </div>
        );
      })}
    </>
  );
}
