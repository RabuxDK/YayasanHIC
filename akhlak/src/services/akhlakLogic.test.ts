import { describe, expect, test } from 'bun:test';
import type {
  AkhlakClass,
  AkhlakStudent,
  MonthlyScore,
  NobleValue,
  ValueAspect,
} from '../types/akhlak';
import {
  AKHLAK_MONTHS,
  aspectAppliesToBand,
  calculateStudentSummary,
  getPeriodMonths,
  parseStudentsCsv,
} from './akhlakLogic';

describe('akhlakLogic', () => {
  test('daftar bulan mencakup 12 bulan ajaran dari Juli sampai Juni', () => {
    expect(AKHLAK_MONTHS.length).toBe(12);
    expect(AKHLAK_MONTHS[0].name).toBe('Juli');
    expect(AKHLAK_MONTHS[5].name).toBe('Desember');
    expect(AKHLAK_MONTHS[6].name).toBe('Januari');
    expect(AKHLAK_MONTHS[11].name).toBe('Juni');
    expect(getPeriodMonths('sem1')).toEqual([1, 2, 3, 4, 5, 6]);
    expect(getPeriodMonths('sem2')).toEqual([7, 8, 9, 10, 11, 12]);
    expect(getPeriodMonths('year').length).toBe(12);
  });

  test('filter aspek jenjang dan hitung persentase 0-100% dengan akurat', () => {
    const nobleValues: NobleValue[] = [
      { id: 'nv-1', code: 'taqwa', title: 'Taqwa', sortOrder: 1, isActive: true },
      { id: 'nv-2', code: 'jujur', title: 'Jujur', sortOrder: 2, isActive: true },
    ];
    const aspects: ValueAspect[] = [
      {
        id: 'a1',
        nobleValueId: 'nv-1',
        text: 'Rajin berdoa',
        applies12: true,
        applies34: true,
        applies56: true,
        sortOrder: 1,
        isActive: true,
      },
      {
        id: 'a2',
        nobleValueId: 'nv-1',
        text: 'Tidak mengejek agama lain',
        applies12: false,
        applies34: true,
        applies56: true,
        sortOrder: 2,
        isActive: true,
      },
      {
        id: 'a3',
        nobleValueId: 'nv-2',
        text: 'Berbicara apa adanya',
        applies12: true,
        applies34: true,
        applies56: true,
        sortOrder: 1,
        isActive: true,
      },
    ];

    expect(aspectAppliesToBand(aspects[1], '1-2')).toBe(false);
    expect(aspectAppliesToBand(aspects[1], '3-4')).toBe(true);

    const cls12: AkhlakClass = {
      id: 'c1',
      name: '1 Al-Fatih',
      gradeBand: '1-2',
      academicYearId: 'ay-1',
      facilitator1Id: 'u1',
      facilitator2Id: null,
    };
    const stu: AkhlakStudent = {
      id: 's1',
      nis: '1001',
      fullName: 'Kanaya',
      classId: 'c1',
      status: 'active',
    };
    const scores: MonthlyScore[] = [
      { id: 'm1', studentId: 's1', academicYearId: 'ay-1', aspectId: 'a1', monthIndex: 1, score: 3, updatedAt: '' },
      { id: 'm2', studentId: 's1', academicYearId: 'ay-1', aspectId: 'a1', monthIndex: 2, score: 2, updatedAt: '' },
      // a2 tidak berlaku untuk jenjang 1-2 sehingga tidak dihitung
      { id: 'm3', studentId: 's1', academicYearId: 'ay-1', aspectId: 'a2', monthIndex: 1, score: 1, updatedAt: '' },
    ];

    const summary = calculateStudentSummary({
      student: stu,
      classItem: cls12,
      academicYearId: 'ay-1',
      nobleValues,
      aspects,
      scores,
      period: 'sem1',
    });

    // nv-1: (3 + 2) / (2 * 3) = 5/6 = 83%
    expect(summary.items[0].activeAspects.length).toBe(1);
    expect(summary.items[0].percent).toBe(83);
    expect(summary.items[0].filledCount).toBe(2);
    expect(summary.items[0].totalSlots).toBe(6);

    // nv-2 belum ada nilai -> null
    expect(summary.items[1].percent).toBeNull();
    expect(summary.averagePercent).toBe(83);
  });

  test('parseStudentsCsv mendukung koma dan titik koma serta mengabaikan header', () => {
    const csv = `NIS;Nama Lengkap\n25260001;Kanaya Rengganis\n25260002;"Rasya Hafidz"\n`;
    const rows = parseStudentsCsv(csv);
    expect(rows).toEqual([
      { nis: '25260001', fullName: 'Kanaya Rengganis' },
      { nis: '25260002', fullName: 'Rasya Hafidz' },
    ]);
  });
});
