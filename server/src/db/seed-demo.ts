import { eq, like } from 'drizzle-orm';
import { createDb, type AppDb } from './client';
import {
  classes,
  institutionSettings,
  reportCardScores,
  reportCards,
  students,
  subjects,
  users,
} from './schema';
import {
  DEFAULT_NOTE_TEMPLATE,
  DEFAULT_SOCIAL_TEMPLATE,
  DEFAULT_SPIRITUAL_TEMPLATE,
  seedDatabase,
} from './seed';

interface DemoStudentSeed {
  nis: string;
  fullName: string;
  nickname: string;
  classId: string;
  defaultJilid: string;
  sem2Mode: 'final' | 'draft' | 'ungraded';
  hasSem1Archive: boolean;
}

const DEMO_TEACHERS = [
  {
    id: 'usr-demo-guru-2',
    username: 'fatimah',
    fullName: 'Ustadzah Siti Fatimah',
    role: 'guru' as const,
  },
  {
    id: 'usr-demo-guru-3',
    username: 'ahmad',
    fullName: 'Ustadz Ahmad Fauzi',
    role: 'guru' as const,
  },
];

const DEMO_CLASSES = [
  {
    id: 'cls-demo-alkhawarizmi',
    name: 'Al-Khawarizmi',
    teacherId: 'usr-demo-guru-2',
    termId: 'term-2025-2026-2',
  },
  {
    id: 'cls-demo-aljazari',
    name: 'Al-Jazari',
    teacherId: 'usr-demo-guru-3',
    termId: 'term-2025-2026-2',
  },
];

// 49 santri demo tambahan (25260002 - 25260050) + 1 santri resmi (25260001) = 50 santri aktif.
const DEMO_STUDENT_LIST: Omit<DemoStudentSeed, 'nis' | 'sem2Mode' | 'hasSem1Archive'>[] = [
  // Kelas Ibnu Sina (17 tambahan -> total 18 bersama Rasya Hafidz Aurino)
  { fullName: 'Aisyah Humaira Putri', nickname: 'Aisyah', classId: 'cls-ibnu-sina', defaultJilid: '3' },
  { fullName: 'Muhammad Al Fatih', nickname: 'Fatih', classId: 'cls-ibnu-sina', defaultJilid: '4' },
  { fullName: 'Zaydan Arkaan Pratama', nickname: 'Zaydan', classId: 'cls-ibnu-sina', defaultJilid: '3' },
  { fullName: 'Nayla Azzahra Ramadhani', nickname: 'Nayla', classId: 'cls-ibnu-sina', defaultJilid: '4' },
  { fullName: 'Khadijah Salma Nuraini', nickname: 'Salma', classId: 'cls-ibnu-sina', defaultJilid: '3' },
  { fullName: 'Rayyan Malik Ibrahim', nickname: 'Rayyan', classId: 'cls-ibnu-sina', defaultJilid: '2' },
  { fullName: 'Hafshah Qanita Salsabila', nickname: 'Hafshah', classId: 'cls-ibnu-sina', defaultJilid: '4' },
  { fullName: 'Umar Faruq Al-Hafidz', nickname: 'Umar', classId: 'cls-ibnu-sina', defaultJilid: '3' },
  { fullName: 'Maryam Lathifah Hakim', nickname: 'Maryam', classId: 'cls-ibnu-sina', defaultJilid: '3' },
  { fullName: 'Bilal Asyraf Wibowo', nickname: 'Bilal', classId: 'cls-ibnu-sina', defaultJilid: '2' },
  { fullName: 'Shafiya Zahra Aulia', nickname: 'Shafiya', classId: 'cls-ibnu-sina', defaultJilid: '4' },
  { fullName: 'Arfan Zaki Nugroho', nickname: 'Arfan', classId: 'cls-ibnu-sina', defaultJilid: '3' },
  { fullName: 'Qisya Medina Khairunnisa', nickname: 'Qisya', classId: 'cls-ibnu-sina', defaultJilid: '3' },
  { fullName: 'Daffa Rizqi Kurniawan', nickname: 'Daffa', classId: 'cls-ibnu-sina', defaultJilid: '2' },
  { fullName: 'Nadia Yasmin Fadhillah', nickname: 'Nadia', classId: 'cls-ibnu-sina', defaultJilid: '4' },
  { fullName: 'Hamzah Luqman Saputra', nickname: 'Hamzah', classId: 'cls-ibnu-sina', defaultJilid: '3' },
  { fullName: 'Alya Rahma Kusuma', nickname: 'Alya', classId: 'cls-ibnu-sina', defaultJilid: '2' },

  // Kelas Al-Khawarizmi (16 santri)
  { fullName: 'Fathan Ghazi Maulana', nickname: 'Fathan', classId: 'cls-demo-alkhawarizmi', defaultJilid: '5' },
  { fullName: 'Syifa Nurul Hidayah', nickname: 'Syifa', classId: 'cls-demo-alkhawarizmi', defaultJilid: '5' },
  { fullName: 'Ibrahim Hasan Al-Banna', nickname: 'Ibrahim', classId: 'cls-demo-alkhawarizmi', defaultJilid: '4' },
  { fullName: 'Tsabita Amira Rahmat', nickname: 'Tsabita', classId: 'cls-demo-alkhawarizmi', defaultJilid: '5' },
  { fullName: 'Dzaky Aufa Wijaya', nickname: 'Dzaky', classId: 'cls-demo-alkhawarizmi', defaultJilid: '4' },
  { fullName: 'Hanifa Aulia Maheswari', nickname: 'Hanifa', classId: 'cls-demo-alkhawarizmi', defaultJilid: '6' },
  { fullName: 'Sulaiman Akram Santoso', nickname: 'Sulaiman', classId: 'cls-demo-alkhawarizmi', defaultJilid: '5' },
  { fullName: 'Kayla Nafisa Permata', nickname: 'Kayla', classId: 'cls-demo-alkhawarizmi', defaultJilid: '4' },
  { fullName: 'Yusuf Ramadhan Setiawan', nickname: 'Yusuf', classId: 'cls-demo-alkhawarizmi', defaultJilid: '5' },
  { fullName: 'Rania Firdausy Azizah', nickname: 'Rania', classId: 'cls-demo-alkhawarizmi', defaultJilid: '6' },
  { fullName: 'Salman Al-Farisi Putra', nickname: 'Salman', classId: 'cls-demo-alkhawarizmi', defaultJilid: '4' },
  { fullName: 'Alifa Zahira Oktaviani', nickname: 'Alifa', classId: 'cls-demo-alkhawarizmi', defaultJilid: '5' },
  { fullName: 'Gibran Naufal Pratama', nickname: 'Gibran', classId: 'cls-demo-alkhawarizmi', defaultJilid: '4' },
  { fullName: 'Maira Khansa Sabila', nickname: 'Maira', classId: 'cls-demo-alkhawarizmi', defaultJilid: '5' },
  { fullName: 'Raffi Aditya Suryana', nickname: 'Raffi', classId: 'cls-demo-alkhawarizmi', defaultJilid: '4' },
  { fullName: 'Azka Qaireen Nabila', nickname: 'Azka', classId: 'cls-demo-alkhawarizmi', defaultJilid: '5' },

  // Kelas Al-Jazari (16 santri)
  { fullName: 'Zaidan Akhtar Firmansyah', nickname: 'Zaidan', classId: 'cls-demo-aljazari', defaultJilid: '1' },
  { fullName: 'Hana Aqila Mufidah', nickname: 'Hana', classId: 'cls-demo-aljazari', defaultJilid: '2' },
  { fullName: 'Malik Abdurrahman', nickname: 'Malik', classId: 'cls-demo-aljazari', defaultJilid: '1' },
  { fullName: 'Aira Salsabila Gunawan', nickname: 'Aira', classId: 'cls-demo-aljazari', defaultJilid: '2' },
  { fullName: 'Kenzie Alvaro Hidayat', nickname: 'Kenzie', classId: 'cls-demo-aljazari', defaultJilid: '1' },
  { fullName: 'Latifa Khaira Lestari', nickname: 'Latifa', classId: 'cls-demo-aljazari', defaultJilid: '2' },
  { fullName: 'Nabil Syahputra', nickname: 'Nabil', classId: 'cls-demo-aljazari', defaultJilid: '2' },
  { fullName: 'Fayza Almira Hasanah', nickname: 'Fayza', classId: 'cls-demo-aljazari', defaultJilid: '1' },
  { fullName: 'Khalid Ramadhan Putra', nickname: 'Khalid', classId: 'cls-demo-aljazari', defaultJilid: '2' },
  { fullName: 'Mikayla Zhafira Putri', nickname: 'Mikayla', classId: 'cls-demo-aljazari', defaultJilid: '1' },
  { fullName: 'Raka Mahendra Hakim', nickname: 'Raka', classId: 'cls-demo-aljazari', defaultJilid: '2' },
  { fullName: 'Inara Safiya Azzahra', nickname: 'Inara', classId: 'cls-demo-aljazari', defaultJilid: '1' },
  { fullName: 'Akbar Maulana Yusuf', nickname: 'Akbar', classId: 'cls-demo-aljazari', defaultJilid: '2' },
  { fullName: 'Cahaya Kamila Putri', nickname: 'Kamila', classId: 'cls-demo-aljazari', defaultJilid: '1' },
  { fullName: 'Farras Ziyad Al-Ghifari', nickname: 'Farras', classId: 'cls-demo-aljazari', defaultJilid: '2' },
  { fullName: 'Sabrina Raisa Munawaroh', nickname: 'Sabrina', classId: 'cls-demo-aljazari', defaultJilid: '1' },
];

const SURAH_LIST = [
  { name: 'Q.S. An-Nas', ayat: '1-6' },
  { name: 'Q.S. Al-Falaq', ayat: '1-5' },
  { name: 'Q.S. Al-Ikhlas', ayat: '1-4' },
  { name: 'Q.S. Al-Lahab', ayat: '1-5' },
  { name: 'Q.S. An-Nasr', ayat: '1-3' },
  { name: 'Q.S. Al-Kafirun', ayat: '1-6' },
  { name: 'Q.S. Al-Kautsar', ayat: '1-3' },
  { name: 'Q.S. Al-Maun', ayat: '1-7' },
  { name: 'Q.S. Quraisy', ayat: '1-4' },
  { name: 'Q.S. Al-Fil', ayat: '1-5' },
  { name: 'Q.S. Al-Humazah', ayat: '1-9' },
  { name: 'Q.S. Al-Asr', ayat: '1-3' },
];

function calcPred(score: number, minA: number, minB: number, minC: number): string {
  if (score >= minA) return 'A';
  if (score >= minB) return 'B';
  if (score >= minC) return 'C';
  return 'D';
}

function predPhrase(pred: string): string {
  if (pred === 'A') return 'sangat baik';
  if (pred === 'B') return 'baik';
  if (pred === 'C') return 'cukup baik';
  return 'perlu bimbingan';
}

function buildDemoStudents(): DemoStudentSeed[] {
  // Distribusi di Semester 2 (total 50 bersama Rasya yang draft):
  // - 20 Siap cetak (index 0..19)
  // - 14 Draft demo + 1 Rasya = 15 Draft (index 20..33)
  // - 15 Belum dinilai (index 34..48)
  // Sebar merata antar 3 kelas dengan pola modulo.
  return DEMO_STUDENT_LIST.map((item, idx) => {
    const seq = idx + 2; // 2..50
    const nis = `2526${String(seq).padStart(4, '0')}`;
    const mod = idx % 10;
    let sem2Mode: 'final' | 'draft' | 'ungraded';
    if (mod < 4) sem2Mode = 'final'; // 20 santri (0,1,2,3 mod 10)
    else if (mod < 7) sem2Mode = 'draft'; // 15 santri (4,5,6 mod 10 -> 15; indeks 48 => mod 8)
    else sem2Mode = 'ungraded'; // 14 santri (7,8,9 mod 10)

    return {
      ...item,
      nis,
      sem2Mode,
      hasSem1Archive: idx < 34, // 34 demo + 1 Rasya = 35 santri punya arsip Semester 1
    };
  });
}

function deterministicScore(seedIndex: number, subjectIdx: number, offset = 0): number {
  const base = 72 + ((seedIndex * 7 + subjectIdx * 11 + offset) % 24);
  // Sisipkan beberapa nilai < 70 agar variasi predikat D juga terlihat
  if (seedIndex % 17 === 3 && subjectIdx === 3) return 66;
  return Math.min(98, Math.max(64, base));
}

function buildAttitudeText(template: string, fullName: string, level: string): string {
  return template
    .replace(/\{nama\}/gi, fullName)
    .replace(/\{ibadah\}/gi, level)
    .replace(/\{bersyukur\}/gi, level)
    .replace(/\{berdoa\}/gi, level)
    .replace(/\{toleransi\}/gi, level)
    .replace(/\{santun\}/gi, level)
    .replace(/\{jujur\}/gi, level)
    .replace(/\{disiplin\}/gi, level)
    .replace(/\{responsif\}/gi, level)
    .replace(/\{peduli\}/gi, level)
    .replace(/\{tanggung_jawab\}/gi, level);
}

export async function cleanDemoData(db: AppDb): Promise<void> {
  db.delete(reportCards).where(like(reportCards.id, 'rc-demo-%')).run();
  db.delete(students).where(like(students.id, 'stu-demo-%')).run();
  db.delete(classes).where(like(classes.id, 'cls-demo-%')).run();
  db.delete(users).where(like(users.id, 'usr-demo-%')).run();
}

export async function seedDemoData(db: AppDb): Promise<{
  totalStudents: number;
  totalClasses: number;
  totalUsers: number;
  sem2Final: number;
  sem2Draft: number;
  sem2Ungraded: number;
  sem1Archived: number;
}> {
  await seedDatabase(db);
  const now = new Date().toISOString();
  const guruPass = process.env.SEED_GURU_PASSWORD || 'hic2026';
  const guruHash = await Bun.password.hash(guruPass, { algorithm: 'argon2id' });

  for (const teacher of DEMO_TEACHERS) {
    db.insert(users)
      .values({
        id: teacher.id,
        username: teacher.username,
        passwordHash: guruHash,
        fullName: teacher.fullName,
        role: teacher.role,
        isActive: true,
        createdAt: now,
      })
      .onConflictDoNothing()
      .run();
  }

  for (const cls of DEMO_CLASSES) {
    db.insert(classes)
      .values({
        ...cls,
        createdAt: now,
      })
      .onConflictDoNothing()
      .run();
  }

  const settingsRow = db
    .select()
    .from(institutionSettings)
    .where(eq(institutionSettings.id, 1))
    .get()!;
  const allSubjects = db.select().from(subjects).all().sort((a, b) => a.sortOrder - b.sortOrder);

  const teacherNameByClass: Record<string, string> = {
    'cls-ibnu-sina': 'Ustadzah Nur Hidayah',
    'cls-demo-alkhawarizmi': 'Ustadzah Siti Fatimah',
    'cls-demo-aljazari': 'Ustadz Ahmad Fauzi',
  };

  const demoStudents = buildDemoStudents();
  let sem2Final = 0;
  let sem2Draft = 1; // Rasya Hafidz Aurino (25260001)
  let sem2Ungraded = 0;
  let sem1Archived = 1; // Rasya Hafidz Aurino

  for (let i = 0; i < demoStudents.length; i += 1) {
    const item = demoStudents[i];
    const studentId = `stu-demo-${item.nis}`;
    db.insert(students)
      .values({
        id: studentId,
        nis: item.nis,
        fullName: item.fullName,
        nickname: item.nickname,
        classId: item.classId,
        defaultJilid: item.defaultJilid,
        status: 'active',
        createdAt: now,
      })
      .onConflictDoNothing()
      .run();

    const teacherName = teacherNameByClass[item.classId] || 'Ustadzah Nur Hidayah';
    const attitudeLevel = i % 3 === 0 ? 'sangat baik' : 'baik';
    const spiritualJson = JSON.stringify({
      ibadah: attitudeLevel,
      bersyukur: attitudeLevel,
      berdoa: attitudeLevel,
      toleransi: 'baik',
    });
    const socialJson = JSON.stringify({
      santun: attitudeLevel,
      jujur: attitudeLevel,
      disiplin: 'baik',
      responsif: 'baik',
      peduli: attitudeLevel,
      tanggungJawab: 'baik',
    });
    const spiritualDesc = buildAttitudeText(
      settingsRow.spiritualTemplate || DEFAULT_SPIRITUAL_TEMPLATE,
      item.fullName,
      attitudeLevel,
    );
    const socialDesc = buildAttitudeText(
      settingsRow.socialTemplate || DEFAULT_SOCIAL_TEMPLATE,
      item.fullName,
      attitudeLevel,
    );
    const teacherNote = (settingsRow.defaultNoteTemplate || DEFAULT_NOTE_TEMPLATE).replace(
      /\{nama\}/gi,
      item.nickname,
    );
    const surahSem2 = SURAH_LIST[(i + 3) % SURAH_LIST.length];
    const surahSem1 = SURAH_LIST[i % SURAH_LIST.length];

    // 1. Rapot Semester 2 (2025/2026)
    if (item.sem2Mode === 'ungraded') {
      sem2Ungraded += 1;
    } else {
      if (item.sem2Mode === 'final') sem2Final += 1;
      else sem2Draft += 1;

      const rcId = `rc-demo-${item.nis}-sem2`;
      const existing = db
        .select({ id: reportCards.id })
        .from(reportCards)
        .where(eq(reportCards.id, rcId))
        .get();

      if (!existing) {
        const filledLimit =
          item.sem2Mode === 'final' ? allSubjects.length : 2 + (i % 3); // 2..4 mapel terisi untuk draft
        const scoreRows = allSubjects.map((sub, subIdx) => {
          const isFilled = subIdx < filledLimit;
          const val = isFilled ? deterministicScore(i + 2, subIdx, 3) : null;
          const pred =
            val === null
              ? ''
              : calcPred(
                  val,
                  settingsRow.predicateMinA,
                  settingsRow.predicateMinB,
                  settingsRow.predicateMinC,
                );
          return {
            id: `${rcId}-${sub.id}`,
            reportCardId: rcId,
            subjectId: sub.id,
            subjectNameSnapshot: sub.name,
            kkmSnapshot: sub.kkmDefault,
            score: val,
            predicate: pred,
            description: pred
              ? sub.competencyTemplate
                  .replace(/\{nama\}/gi, item.fullName)
                  .replace(/\{predikat\}/gi, predPhrase(pred))
              : '',
            isManualDesc: false,
            sortOrder: sub.sortOrder,
          };
        });

        const numericScores = scoreRows
          .map((s) => s.score)
          .filter((v): v is number => v !== null);
        const total = numericScores.reduce((acc, n) => acc + n, 0);
        const avg =
          numericScores.length > 0
            ? Math.round((total / numericScores.length) * 10) / 10
            : 0;

        db.insert(reportCards)
          .values({
            id: rcId,
            studentId,
            termId: 'term-2025-2026-2',
            status: item.sem2Mode,
            spiritualRatingsJson: spiritualJson,
            spiritualDesc,
            spiritualManual: false,
            socialRatingsJson: socialJson,
            socialDesc,
            socialManual: false,
            tahsinCapaian: `Tilawati Jilid ${item.defaultJilid}`,
            tahsinHalAyat: String(12 + ((i * 5) % 30)),
            tahsinPredicate: avg >= settingsRow.predicateMinA ? 'A' : 'B',
            tahfidzCapaian: surahSem2.name,
            tahfidzAyat: surahSem2.ayat,
            tahfidzPredicate: avg >= settingsRow.predicateMinA ? 'A' : 'B',
            teacherNote,
            sickDays: i % 4 === 0 ? 1 : 0,
            permitDays: i % 5 === 0 ? 2 : i % 3 === 0 ? 1 : 0,
            absentDays: i % 11 === 0 ? 1 : 0,
            totalScore: total,
            averageScore: avg,
            teacherNameSnapshot: teacherName,
            headNameSnapshot: settingsRow.headName,
            updatedBy: 'usr-admin-1',
            updatedAt: now,
          })
          .run();

        db.insert(reportCardScores).values(scoreRows).onConflictDoNothing().run();
      }
    }

    // 2. Arsip Semester 1 (2025/2026) berstatus final
    if (item.hasSem1Archive) {
      sem1Archived += 1;
      const rcId1 = `rc-demo-${item.nis}-sem1`;
      const existing1 = db
        .select({ id: reportCards.id })
        .from(reportCards)
        .where(eq(reportCards.id, rcId1))
        .get();

      if (!existing1) {
        const prevJilid = Math.max(1, Number(item.defaultJilid) - 1);
        const scoreRows1 = allSubjects.map((sub, subIdx) => {
          const val = deterministicScore(i + 2, subIdx, 0);
          const pred = calcPred(
            val,
            settingsRow.predicateMinA,
            settingsRow.predicateMinB,
            settingsRow.predicateMinC,
          );
          return {
            id: `${rcId1}-${sub.id}`,
            reportCardId: rcId1,
            subjectId: sub.id,
            subjectNameSnapshot: sub.name,
            kkmSnapshot: sub.kkmDefault,
            score: val,
            predicate: pred,
            description: sub.competencyTemplate
              .replace(/\{nama\}/gi, item.fullName)
              .replace(/\{predikat\}/gi, predPhrase(pred)),
            isManualDesc: false,
            sortOrder: sub.sortOrder,
          };
        });

        const total1 = scoreRows1.reduce((acc, s) => acc + (s.score ?? 0), 0);
        const avg1 = Math.round((total1 / scoreRows1.length) * 10) / 10;

        db.insert(reportCards)
          .values({
            id: rcId1,
            studentId,
            termId: 'term-2025-2026-1',
            status: 'final',
            spiritualRatingsJson: spiritualJson,
            spiritualDesc,
            spiritualManual: false,
            socialRatingsJson: socialJson,
            socialDesc,
            socialManual: false,
            tahsinCapaian: `Tilawati Jilid ${prevJilid}`,
            tahsinHalAyat: String(20 + ((i * 3) % 24)),
            tahsinPredicate: avg1 >= settingsRow.predicateMinA ? 'A' : 'B',
            tahfidzCapaian: surahSem1.name,
            tahfidzAyat: surahSem1.ayat,
            tahfidzPredicate: avg1 >= settingsRow.predicateMinA ? 'A' : 'B',
            teacherNote,
            sickDays: i % 5 === 0 ? 1 : 0,
            permitDays: i % 4 === 0 ? 1 : 0,
            absentDays: 0,
            totalScore: total1,
            averageScore: avg1,
            teacherNameSnapshot: teacherName,
            headNameSnapshot: settingsRow.headName,
            updatedBy: 'usr-admin-1',
            updatedAt: '2025-12-20T09:00:00.000Z',
          })
          .run();

        db.insert(reportCardScores).values(scoreRows1).onConflictDoNothing().run();
      }
    }
  }

  return {
    totalStudents: db.select({ id: students.id }).from(students).all().length,
    totalClasses: db.select({ id: classes.id }).from(classes).all().length,
    totalUsers: db.select({ id: users.id }).from(users).all().length,
    sem2Final,
    sem2Draft,
    sem2Ungraded,
    sem1Archived,
  };
}

if (import.meta.main) {
  const isClean = process.argv.includes('--clean');
  const { db, sqlite } = createDb();
  try {
    if (isClean) {
      await cleanDemoData(db);
      console.log('Data demo berhasil dibersihkan. Data inti lembaga tetap dipertahankan.');
    } else {
      const summary = await seedDemoData(db);
      console.log('Seed demo 50 santri berhasil dijalankan:', JSON.stringify(summary, null, 2));
    }
  } finally {
    sqlite.close();
  }
}
