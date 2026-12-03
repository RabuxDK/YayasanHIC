import type {
  AcademicTerm,
  ClassRoom,
  InstitutionSettings,
  RapotUser,
  ReportCardData,
  StudentRecord,
  SubjectMaster,
} from '../types/rapot';
import {
  DEFAULT_SOCIAL_TEMPLATE,
  DEFAULT_SPIRITUAL_TEMPLATE,
  DEFAULT_SUBJECT_PATTERN_TEMPLATE,
  buildDefaultTeacherNote,
  buildSocialDescription,
  buildSpiritualDescription,
  buildSubjectDescription,
  calculatePredicate,
} from '../services/rapotLogic';

export const DEFAULT_NOTE_TEMPLATE =
  "Alhamdulillah, Ananda {nama} telah mengikuti program tahfidz dengan penuh semangat dan kesungguhan. Teruslah istiqamah dalam menghafal, menjaga adab kepada Al-Qur'an, serta rajin muraja'ah bersama Ayah/Bunda di rumah. Semoga Allah Subhanahu wa Ta'ala memuliakan Ananda dengan Al-Qur'an, menjadikannya penghafal yang mengamalkan isinya, dan kelak memberikan mahkota kemuliaan untuk kedua orang tua di surga. Aamiin Yaa Rabbal 'Alamiin.";

export const SEED_SETTINGS: InstitutionSettings = {
  name: "RUMAH QUR'AN HIDAYATUL ILMI CENDEKIA",
  headTitle: "Kepala Rumah Qur'an Hidayatul Ilmi Cendekia",
  headName: 'Regy Yulian Aurino, S.Kom., S.Pd., C.LQ.',
  logoUrl: '/images/program-quran-640.png',
  city: 'Kab. Bogor',
  defaultNoteTemplate: DEFAULT_NOTE_TEMPLATE,
  spiritualTemplate: DEFAULT_SPIRITUAL_TEMPLATE,
  socialTemplate: DEFAULT_SOCIAL_TEMPLATE,
  subjectPatternTemplate: DEFAULT_SUBJECT_PATTERN_TEMPLATE,
  predicateMinA: 90,
  predicateMinB: 80,
  predicateMinC: 70,
};

export const SEED_USERS: RapotUser[] = [
  {
    id: 'usr-admin-1',
    username: 'kepala',
    fullName: 'Regy Yulian Aurino, S.Kom., S.Pd., C.LQ.',
    role: 'admin',
    isActive: true,
  },
  {
    id: 'usr-guru-1',
    username: 'nurhidayah',
    fullName: 'Ustadzah Nur Hidayah',
    role: 'guru',
    isActive: true,
  },
];

export const SEED_TERMS: AcademicTerm[] = [
  {
    id: 'term-2025-2026-2',
    academicYear: '2025/2026',
    semester: 2,
    reportDate: '21 Juni 2026',
    isActive: true,
  },
  {
    id: 'term-2025-2026-1',
    academicYear: '2025/2026',
    semester: 1,
    reportDate: '20 Desember 2025',
    isActive: false,
  },
];

export const SEED_CLASSES: ClassRoom[] = [
  {
    id: 'cls-ibnu-sina',
    name: 'Ibnu Sina',
    teacherId: 'usr-guru-1',
    termId: 'term-2025-2026-2',
  },
];

export const SEED_STUDENTS: StudentRecord[] = [
  {
    id: 'stu-25260001',
    nis: '25260001',
    fullName: 'Rasya Hafidz Aurino',
    nickname: 'Rasya',
    classId: 'cls-ibnu-sina',
    defaultJilid: '3',
    status: 'active',
  },
];

export const SEED_SUBJECTS: SubjectMaster[] = [
  {
    id: 'sub-tahfidz',
    code: 'tahfidz',
    name: "Tahfidz Al-Qur'an",
    kkmDefault: 70,
    sortOrder: 1,
    competencyTemplate:
      "Alhamdulillah, ananda {nama} {predikat} dalam hal menghafal ayat-ayat Al-Qur'an sesuai dengan irama dan tajwid secara benar dan lancar.",
  },
  {
    id: 'sub-tahsin',
    code: 'tahsin',
    name: "Tahsin Al-Qur'an",
    kkmDefault: 70,
    sortOrder: 2,
    competencyTemplate:
      'Alhamdulillah, ananda {nama} {predikat} dalam hal membaca sesuai dengan irama dan tajwid secara benar dan lancar.',
  },
  {
    id: 'sub-sholat',
    code: 'sholat',
    name: 'Praktek Sholat',
    kkmDefault: 70,
    sortOrder: 3,
    competencyTemplate:
      'Alhamdulillah, ananda {nama} {predikat} dalam hal mempraktikkan gerakan sholat serta melafalkan bacaan sholat dengan baik dan benar.',
  },
  {
    id: 'sub-hadits',
    code: 'hadits',
    name: 'Hadits Pilihan',
    kkmDefault: 70,
    sortOrder: 4,
    competencyTemplate:
      'Alhamdulillah, ananda {nama} {predikat} dalam hal menghafal dan melafalkan hadits-hadits pilihan (1-30) beserta artinya dengan baik dan benar.',
  },
  {
    id: 'sub-asmaul',
    code: 'asmaul-husna',
    name: 'Asmaul Husna',
    kkmDefault: 70,
    sortOrder: 5,
    competencyTemplate:
      "Alhamdulillah, ananda {nama} {predikat} dalam hal menghafal dan melafalkan Asmaul Husna beserta do'a dan artinya dengan baik dan benar.",
  },
  {
    id: 'sub-kitabah',
    code: 'kitabah',
    name: 'Tahsinul Kitabah',
    kkmDefault: 70,
    sortOrder: 6,
    competencyTemplate:
      'Alhamdulillah, ananda {nama} {predikat} dalam hal menuliskan huruf/kata/kalimat dengan menggunakan huruf hijaiyah sesuai dengan kaidah penulisan yang baik dan benar.',
  },
];

const sampleSpiritual = {
  ibadah: 'baik' as const,
  bersyukur: 'baik' as const,
  berdoa: 'baik' as const,
  toleransi: 'baik' as const,
};

const sampleSocial = {
  santun: 'baik' as const,
  jujur: 'baik' as const,
  disiplin: 'baik' as const,
  responsif: 'baik' as const,
  peduli: 'baik' as const,
  tanggungJawab: 'baik' as const,
};

const sampleScoreSem2: Record<string, number> = {
  'sub-tahfidz': 85,
  'sub-tahsin': 84,
  'sub-sholat': 82,
  'sub-hadits': 80,
  'sub-asmaul': 86,
  'sub-kitabah': 90,
};

const sampleScoreSem1: Record<string, number> = {
  'sub-tahfidz': 80,
  'sub-tahsin': 78,
  'sub-sholat': 80,
  'sub-hadits': 76,
  'sub-asmaul': 82,
  'sub-kitabah': 88,
};

function buildSeedScores(scoreMap: Record<string, number>) {
  return SEED_SUBJECTS.map((subject) => {
    const score = scoreMap[subject.id] ?? 75;
    const predicate = calculatePredicate(score, subject.kkmDefault);
    return {
      subjectId: subject.id,
      subjectName: subject.name,
      kkm: subject.kkmDefault,
      score,
      predicate,
      description: buildSubjectDescription(
        'Rasya Hafidz Aurino',
        predicate,
        subject.competencyTemplate,
      ),
      isManualDesc: false,
      sortOrder: subject.sortOrder,
    };
  });
}

export const SEED_REPORTS: ReportCardData[] = [
  {
    id: 'rc-stu-25260001-term-2025-2026-2',
    studentId: 'stu-25260001',
    termId: 'term-2025-2026-2',
    status: 'draft',
    spiritualRatings: sampleSpiritual,
    spiritualDesc: buildSpiritualDescription('Rasya Hafidz Aurino', sampleSpiritual),
    spiritualManual: false,
    socialRatings: sampleSocial,
    socialDesc: buildSocialDescription('Rasya Hafidz Aurino', sampleSocial),
    socialManual: false,
    tahsinCapaian: 'Tilawati Jilid 3',
    tahsinHalAyat: '18',
    tahsinPredicate: 'B',
    tahfidzCapaian: 'Q.S. Al-Ikhlas',
    tahfidzAyat: '1-4',
    tahfidzPredicate: 'B',
    scores: buildSeedScores(sampleScoreSem2),
    teacherNote: buildDefaultTeacherNote('Rasya', DEFAULT_NOTE_TEMPLATE, 'Rasya Hafidz Aurino'),
    sickDays: 0,
    permitDays: 1,
    absentDays: 0,
    teacherNameSnapshot: 'Ustadzah Nur Hidayah',
    headNameSnapshot: SEED_SETTINGS.headName,
    updatedAt: '2026-12-03T10:30:00.000Z',
  },
  {
    id: 'rc-stu-25260001-term-2025-2026-1',
    studentId: 'stu-25260001',
    termId: 'term-2025-2026-1',
    status: 'final',
    spiritualRatings: sampleSpiritual,
    spiritualDesc: buildSpiritualDescription('Rasya Hafidz Aurino', sampleSpiritual),
    spiritualManual: false,
    socialRatings: sampleSocial,
    socialDesc: buildSocialDescription('Rasya Hafidz Aurino', sampleSocial),
    socialManual: false,
    tahsinCapaian: 'Tilawati Jilid 2',
    tahsinHalAyat: '32',
    tahsinPredicate: 'B',
    tahfidzCapaian: 'Q.S. An-Nas',
    tahfidzAyat: '1-6',
    tahfidzPredicate: 'B',
    scores: buildSeedScores(sampleScoreSem1),
    teacherNote: buildDefaultTeacherNote('Rasya', DEFAULT_NOTE_TEMPLATE, 'Rasya Hafidz Aurino'),
    sickDays: 1,
    permitDays: 0,
    absentDays: 0,
    teacherNameSnapshot: 'Ustadzah Nur Hidayah',
    headNameSnapshot: SEED_SETTINGS.headName,
    updatedAt: '2025-12-20T09:00:00.000Z',
  },
];

export const PREVIEW_CREDENTIALS: Record<string, { password: string; userId: string }> = {
  kepala: { password: 'hic2026', userId: 'usr-admin-1' },
  nurhidayah: { password: 'hic2026', userId: 'usr-guru-1' },
};
