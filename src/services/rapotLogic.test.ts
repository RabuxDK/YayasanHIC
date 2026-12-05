import { describe, expect, test } from 'bun:test';
import {
  applyFairScoreCurve,
  buildDefaultTeacherNote,
  buildSocialDescription,
  buildSpiritualDescription,
  buildSubjectDescription,
  calculatePredicate,
  calculateTotals,
  createEmptyReportCard,
  formatAttendanceValue,
  formatPredicateRangeSummary,
  formatTahsinFromJilid,
  getPredicateThresholds,
  getReportDisplayStatus,
  getReportStatusLabel,
  parseStudentsCsv,
  validatePredicateThresholds,
} from './rapotLogic';
import {
  buildLegerXlsxBuffer,
  buildStudentsCsvTemplate,
  buildStudentsXlsxBuffer,
  parseStudentsWorkbookBuffer,
} from './rapotSpreadsheets';
import type { ReportSubjectScore } from '../types/rapot';

describe('rapotLogic', () => {
  test('calculatePredicate follows KKM 70 thresholds', () => {
    expect(calculatePredicate(95, 70)).toBe('A');
    expect(calculatePredicate(90, 70)).toBe('A');
    expect(calculatePredicate(89, 70)).toBe('B');
    expect(calculatePredicate(80, 70)).toBe('B');
    expect(calculatePredicate(76, 70)).toBe('C');
    expect(calculatePredicate(70, 70)).toBe('C');
    expect(calculatePredicate(69, 70)).toBe('D');
    expect(calculatePredicate(null, 70)).toBe('');
  });

  test('calculateTotals matches official sample report card (446 / 74,3)', () => {
    const scores: ReportSubjectScore[] = [70, 76, 70, 70, 70, 90].map((score, i) => ({
      subjectId: `s-${i}`,
      subjectName: `Mapel ${i + 1}`,
      kkm: 70,
      score,
      predicate: calculatePredicate(score, 70),
      description: '',
      isManualDesc: false,
      sortOrder: i + 1,
    }));
    const totals = calculateTotals(scores);
    expect(totals.total).toBe(446);
    expect(totals.average).toBe(74.3);
    expect(totals.formattedAverage).toBe('74,3');
    expect(totals.filledCount).toBe(6);
  });

  test('auto-generated attitude and subject descriptions match format', () => {
    const sp = buildSpiritualDescription('Rasya Hafidz Aurino', {
      ibadah: 'baik',
      bersyukur: 'baik',
      berdoa: 'baik',
      toleransi: 'baik',
    });
    expect(sp).toBe(
      'Alhamdulillah, ananda Rasya Hafidz Aurino baik dalam rutinitas beribadah, baik dalam sikap bersyukur, baik dalam berdoa dan baik dalam toleransi beribadah',
    );

    const so = buildSocialDescription('Rasya Hafidz Aurino', {
      santun: 'baik',
      jujur: 'baik',
      disiplin: 'baik',
      responsif: 'baik',
      peduli: 'baik',
      tanggungJawab: 'baik',
    });
    expect(so).toContain('baik dalam sikap santun');
    expect(so).toContain('dan baik dalam sikap tanggung jawab');

    const desc = buildSubjectDescription(
      'Rasya Hafidz Aurino',
      'A',
      'menuliskan huruf/kata/kalimat dengan menggunakan huruf hijaiyah sesuai dengan kaidah penulisan yang baik dan benar',
    );
    expect(desc).toBe(
      'Alhamdulillah, ananda Rasya Hafidz Aurino sangat baik dalam hal menuliskan huruf/kata/kalimat dengan menggunakan huruf hijaiyah sesuai dengan kaidah penulisan yang baik dan benar.',
    );

    const customSubject = buildSubjectDescription(
      'Rasya Hafidz Aurino',
      'B',
      'MasyaAllah, {nama} menunjukkan capaian {predikat} dalam hafalan tahfidz.',
    );
    expect(customSubject).toBe(
      'MasyaAllah, Rasya Hafidz Aurino menunjukkan capaian baik dalam hafalan tahfidz.',
    );

    const customSpiritual = buildSpiritualDescription(
      'Rasya Hafidz Aurino',
      { ibadah: 'sangat baik', bersyukur: 'baik', berdoa: 'baik', toleransi: 'baik' },
      'Ananda {nama} {ibadah} beribadah dan {bersyukur} bersyukur.',
    );
    expect(customSpiritual).toBe(
      'Ananda Rasya Hafidz Aurino sangat baik beribadah dan baik bersyukur.',
    );
  });

  test('attendance, jilid, note template, and CSV parser', () => {
    expect(formatAttendanceValue(0)).toBe('-');
    expect(formatAttendanceValue(2)).toBe('2');
    expect(formatTahsinFromJilid('3')).toBe('Tilawati Jilid 3');
    expect(formatTahsinFromJilid('Tilawati Jilid 1')).toBe('Tilawati Jilid 1');
    expect(buildDefaultTeacherNote('Rasya Hafidz Aurino', 'Alhamdulillah, Ananda {nama}.')).toBe(
      'Alhamdulillah, Ananda Rasya.',
    );

    const csv = parseStudentsCsv(
      'Nomor Induk,Nama Santri,Kelas,Jilid\n25260001,Rasya Hafidz Aurino,Ibnu Sina,3\n25260002,Santri Dua,Ibnu Sina,2',
    );
    expect(csv.errors).toEqual([]);
    expect(csv.rows.length).toBe(2);
    expect(csv.rows[0].nis).toBe('25260001');
    expect(csv.rows[0].defaultJilid).toBe('3');
  });

  test('CSV and Excel (.xlsx) template download & workbook round-trip parser', async () => {
    const csvTpl = buildStudentsCsvTemplate('Ibnu Sina');
    expect(csvTpl.startsWith('\uFEFFNomor Induk,Nama Santri,Kelas,Jilid')).toBe(true);
    const parsedCsv = parseStudentsCsv(csvTpl.replace(/^\uFEFF/, ''));
    expect(parsedCsv.errors).toEqual([]);
    expect(parsedCsv.rows).toEqual([
      {
        nis: '25260001',
        fullName: 'Rasya Hafidz Aurino',
        className: 'Ibnu Sina',
        defaultJilid: '3',
      },
    ]);

    const xlsxBuf = await buildStudentsXlsxBuffer('Ibnu Sina');
    expect(xlsxBuf.byteLength).toBeGreaterThan(1000);
    const parsedXlsx = await parseStudentsWorkbookBuffer(xlsxBuf);
    expect(parsedXlsx.errors).toEqual([]);
    expect(parsedXlsx.rows).toEqual([
      {
        nis: '25260001',
        fullName: 'Rasya Hafidz Aurino',
        className: 'Ibnu Sina',
        defaultJilid: '3',
      },
    ]);
  });

  test('getReportDisplayStatus distinguishes Belum dinilai, Draft, and Siap cetak', () => {
    expect(getReportDisplayStatus(undefined)).toBe('ungraded');
    expect(getReportStatusLabel('ungraded')).toBe('Belum dinilai');
    expect(getReportStatusLabel('draft')).toBe('Draft');
    expect(getReportStatusLabel('final')).toBe('Siap cetak');

    const empty = createEmptyReportCard({
      student: {
        id: 'st-1',
        nis: '25260001',
        fullName: 'Rasya Hafidz Aurino',
        nickname: 'Rasya',
        classId: 'cls-1',
        defaultJilid: '3',
        status: 'active',
      },
      termId: 'term-1',
      subjects: [
        {
          id: 'sub-1',
          code: 'tahfidz',
          name: 'Tahfidz',
          kkmDefault: 70,
          sortOrder: 1,
          competencyTemplate: 'menghafal surat pilihan',
        },
      ],
      teacherName: 'Ustadzah Nur Hidayah',
      settings: {
        headName: 'Regy Yulian Aurino, S.Kom., S.Pd., C.LQ.',
        defaultNoteTemplate: 'Alhamdulillah, Ananda {nama}.',
        spiritualTemplate: '',
        socialTemplate: '',
      },
    });
    expect(getReportDisplayStatus(empty)).toBe('ungraded');

    const partialScore = {
      ...empty,
      scores: [{ ...empty.scores[0], score: 85, predicate: 'B' as const }],
    };
    expect(getReportDisplayStatus(partialScore)).toBe('draft');

    const tahfidzOnly = {
      ...empty,
      tahfidzCapaian: 'Juz 30',
    };
    expect(getReportDisplayStatus(tahfidzOnly)).toBe('draft');

    const finalized = {
      ...partialScore,
      status: 'final' as const,
    };
    expect(getReportDisplayStatus(finalized)).toBe('final');
  });

  test('custom admin predicate thresholds calculate, format, and validate correctly', () => {
    const custom = { minA: 92, minB: 83, minC: 75 };
    expect(validatePredicateThresholds(custom)).toBeNull();
    expect(formatPredicateRangeSummary(custom)).toBe(
      'A (92-100), B (83-91), C (75-82), D (<75)',
    );
    expect(calculatePredicate(92, 70, custom)).toBe('A');
    expect(calculatePredicate(91, 70, custom)).toBe('B');
    expect(calculatePredicate(83, 70, custom)).toBe('B');
    expect(calculatePredicate(82, 70, custom)).toBe('C');
    expect(calculatePredicate(75, 70, custom)).toBe('C');
    expect(calculatePredicate(74, 70, custom)).toBe('D');

    expect(validatePredicateThresholds({ minA: 85, minB: 85, minC: 70 })).not.toBeNull();
    expect(validatePredicateThresholds({ minA: 90, minB: 70, minC: 75 })).not.toBeNull();
    expect(getPredicateThresholds({ predicateMinA: 80, predicateMinB: 90, predicateMinC: 70 })).toEqual({
      minA: 90,
      minB: 80,
      minC: 70,
    });
  });

  test('applyFairScoreCurve scales scores proportionally and buildLegerXlsxBuffer exports valid xlsx', async () => {
    expect(applyFairScoreCurve([60, 80, 100, null], 75, 95)).toEqual([75, 85, 95, null]);
    expect(applyFairScoreCurve([80, 80], 75, 95)).toEqual([95, 95]);

    const legerBuf = await buildLegerXlsxBuffer({
      institutionName: "RUMAH QUR'AN HIC",
      termLabel: 'Semester 2 (2025/2026)',
      classLabel: 'Ibnu Sina',
      subjectNames: ["Tahfidz Al-Qur'an", "Tahsin Al-Qur'an"],
      rows: [
        {
          rank: 1,
          nis: '25260001',
          fullName: 'Rasya Hafidz Aurino',
          className: 'Ibnu Sina',
          subjectScores: [90, 86],
          total: 176,
          formattedAverage: '88,0',
          statusLabel: 'Siap cetak',
        },
      ],
    });
    expect(legerBuf.byteLength).toBeGreaterThan(1000);
  });
});
