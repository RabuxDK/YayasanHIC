import { eq } from 'drizzle-orm';
import { createDb, type AppDb } from './client';
import {
  academicTerms,
  classes,
  institutionSettings,
  reportCardScores,
  reportCards,
  students,
  subjects,
  users,
} from './schema';

export const DEFAULT_NOTE_TEMPLATE =
  "Alhamdulillah, Ananda {nama} telah mengikuti program tahfidz dengan penuh semangat dan kesungguhan. Teruslah istiqamah dalam menghafal, menjaga adab kepada Al-Qur'an, serta rajin muraja'ah bersama Ayah/Bunda di rumah. Semoga Allah Subhanahu wa Ta'ala memuliakan Ananda dengan Al-Qur'an, menjadikannya penghafal yang mengamalkan isinya, dan kelak memberikan mahkota kemuliaan untuk kedua orang tua di surga. Aamiin Yaa Rabbal 'Alamiin.";

export const DEFAULT_SPIRITUAL_TEMPLATE =
  'Alhamdulillah, ananda {nama} {ibadah} dalam rutinitas beribadah, {bersyukur} dalam sikap bersyukur, {berdoa} dalam berdoa dan {toleransi} dalam toleransi beribadah';

export const DEFAULT_SOCIAL_TEMPLATE =
  'Alhamdulillah, ananda {nama} {santun} dalam sikap santun, {jujur} dalam sikap jujur, {disiplin} dalam sikap disiplin, {responsif} dalam sikap responsif, {peduli} dalam sikap peduli dan {tanggung_jawab} dalam sikap tanggung jawab';

export const DEFAULT_SUBJECT_PATTERN_TEMPLATE =
  'Alhamdulillah, ananda {nama} {predikat} dalam hal {kompetensi}.';

const SEED_SUBJECTS = [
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

function calcPred(score: number, kkm: number): string {
  if (score >= 90) return 'A';
  if (score >= 80) return 'B';
  if (score >= kkm) return 'C';
  return 'D';
}

function predPhrase(pred: string): string {
  if (pred === 'A') return 'sangat baik';
  if (pred === 'B') return 'baik';
  if (pred === 'C') return 'cukup baik';
  return 'perlu bimbingan';
}

export async function seedDatabase(db: AppDb): Promise<void> {
  const now = new Date().toISOString();
  const adminPass = process.env.SEED_ADMIN_PASSWORD || 'hic2026';
  const guruPass = process.env.SEED_GURU_PASSWORD || 'hic2026';

  const [adminHash, guruHash] = await Promise.all([
    Bun.password.hash(adminPass, { algorithm: 'argon2id' }),
    Bun.password.hash(guruPass, { algorithm: 'argon2id' }),
  ]);

  db.insert(institutionSettings)
    .values({
      id: 1,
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
      updatedAt: now,
    })
    .onConflictDoNothing()
    .run();

  db.insert(users)
    .values([
      {
        id: 'usr-admin-1',
        username: 'kepala',
        passwordHash: adminHash,
        fullName: 'Regy Yulian Aurino, S.Kom., S.Pd., C.LQ.',
        role: 'admin',
        isActive: true,
        createdAt: now,
      },
      {
        id: 'usr-guru-1',
        username: 'nurhidayah',
        passwordHash: guruHash,
        fullName: 'Ustadzah Nur Hidayah',
        role: 'guru',
        isActive: true,
        createdAt: now,
      },
    ])
    .onConflictDoNothing()
    .run();

  db.insert(academicTerms)
    .values([
      {
        id: 'term-2025-2026-2',
        academicYear: '2025/2026',
        semester: 2,
        reportDate: '21 Juni 2026',
        isActive: true,
        createdAt: now,
      },
      {
        id: 'term-2025-2026-1',
        academicYear: '2025/2026',
        semester: 1,
        reportDate: '20 Desember 2025',
        isActive: false,
        createdAt: now,
      },
    ])
    .onConflictDoNothing()
    .run();

  db.insert(classes)
    .values([
      {
        id: 'cls-ibnu-sina',
        name: 'Ibnu Sina',
        teacherId: 'usr-guru-1',
        termId: 'term-2025-2026-2',
        createdAt: now,
      },
    ])
    .onConflictDoNothing()
    .run();

  db.insert(students)
    .values([
      {
        id: 'stu-25260001',
        nis: '25260001',
        fullName: 'Rasya Hafidz Aurino',
        nickname: 'Rasya',
        classId: 'cls-ibnu-sina',
        defaultJilid: '3',
        status: 'active',
        createdAt: now,
      },
    ])
    .onConflictDoNothing()
    .run();

  db.insert(subjects).values(SEED_SUBJECTS).onConflictDoNothing().run();

  const spiritualJson = JSON.stringify({
    ibadah: 'baik',
    bersyukur: 'baik',
    berdoa: 'baik',
    toleransi: 'baik',
  });
  const socialJson = JSON.stringify({
    santun: 'baik',
    jujur: 'baik',
    disiplin: 'baik',
    responsif: 'baik',
    peduli: 'baik',
    tanggungJawab: 'baik',
  });

  const spiritualDesc =
    'Alhamdulillah, ananda Rasya Hafidz Aurino baik dalam rutinitas beribadah, baik dalam sikap bersyukur, baik dalam berdoa dan baik dalam toleransi beribadah';
  const socialDesc =
    'Alhamdulillah, ananda Rasya Hafidz Aurino baik dalam sikap santun, baik dalam sikap jujur, baik dalam sikap disiplin, baik dalam sikap responsif, baik dalam sikap peduli dan baik dalam sikap tanggung jawab';
  const teacherNote = DEFAULT_NOTE_TEMPLATE.replace(/\{nama\}/gi, 'Rasya');

  const seedReports: {
    id: string;
    termId: string;
    status: 'draft' | 'final';
    tahsinCapaian: string;
    tahsinHalAyat: string;
    tahfidzCapaian: string;
    tahfidzAyat: string;
    sickDays: number;
    permitDays: number;
    scores: Record<string, number>;
  }[] = [
    {
      id: 'rc-stu-25260001-term-2025-2026-2',
      termId: 'term-2025-2026-2',
      status: 'draft',
      tahsinCapaian: 'Tilawati Jilid 3',
      tahsinHalAyat: '18',
      tahfidzCapaian: 'Q.S. Al-Ikhlas',
      tahfidzAyat: '1-4',
      sickDays: 0,
      permitDays: 1,
      scores: {
        'sub-tahfidz': 85,
        'sub-tahsin': 84,
        'sub-sholat': 82,
        'sub-hadits': 80,
        'sub-asmaul': 86,
        'sub-kitabah': 90,
      },
    },
    {
      id: 'rc-stu-25260001-term-2025-2026-1',
      termId: 'term-2025-2026-1',
      status: 'final',
      tahsinCapaian: 'Tilawati Jilid 2',
      tahsinHalAyat: '32',
      tahfidzCapaian: 'Q.S. An-Nas',
      tahfidzAyat: '1-6',
      sickDays: 1,
      permitDays: 0,
      scores: {
        'sub-tahfidz': 80,
        'sub-tahsin': 78,
        'sub-sholat': 80,
        'sub-hadits': 76,
        'sub-asmaul': 82,
        'sub-kitabah': 88,
      },
    },
  ];

  for (const rep of seedReports) {
    const scoreValues = Object.values(rep.scores);
    const total = scoreValues.reduce((a, b) => a + b, 0);
    const avg = Math.round((total / scoreValues.length) * 10) / 10;

    const existingCard = db
      .select({ id: reportCards.id })
      .from(reportCards)
      .where(eq(reportCards.id, rep.id))
      .get();

    if (!existingCard) {
      db.insert(reportCards)
        .values({
          id: rep.id,
          studentId: 'stu-25260001',
          termId: rep.termId,
          status: rep.status,
          spiritualRatingsJson: spiritualJson,
          spiritualDesc,
          spiritualManual: false,
          socialRatingsJson: socialJson,
          socialDesc,
          socialManual: false,
          tahsinCapaian: rep.tahsinCapaian,
          tahsinHalAyat: rep.tahsinHalAyat,
          tahsinPredicate: 'B',
          tahfidzCapaian: rep.tahfidzCapaian,
          tahfidzAyat: rep.tahfidzAyat,
          tahfidzPredicate: 'B',
          teacherNote,
          sickDays: rep.sickDays,
          permitDays: rep.permitDays,
          absentDays: 0,
          totalScore: total,
          averageScore: avg,
          teacherNameSnapshot: 'Ustadzah Nur Hidayah',
          headNameSnapshot: 'Regy Yulian Aurino, S.Kom., S.Pd., C.LQ.',
          updatedBy: 'usr-admin-1',
          updatedAt: now,
        })
        .run();

      db.insert(reportCardScores)
        .values(
          SEED_SUBJECTS.map((sub) => {
            const val = rep.scores[sub.id] ?? 75;
            const pred = calcPred(val, sub.kkmDefault);
            return {
              id: `${rep.id}-${sub.id}`,
              reportCardId: rep.id,
              subjectId: sub.id,
              subjectNameSnapshot: sub.name,
              kkmSnapshot: sub.kkmDefault,
              score: val,
              predicate: pred,
              description: sub.competencyTemplate
                .replace(/\{nama\}/gi, 'Rasya Hafidz Aurino')
                .replace(/\{predikat\}/gi, predPhrase(pred)),
              isManualDesc: false,
              sortOrder: sub.sortOrder,
            };
          }),
        )
        .onConflictDoNothing()
        .run();
    }
  }
}

if (import.meta.main) {
  const { db, sqlite } = createDb();
  await seedDatabase(db);
  sqlite.close();
  console.log('[hic-rapot-api] Seed database selesai.');
}
