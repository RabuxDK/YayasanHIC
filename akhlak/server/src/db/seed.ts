import { count } from 'drizzle-orm';
import type { AkhlakDb } from './client';
import {
  academicYears,
  classes,
  institutionSettings,
  monthlyScores,
  nobleValues,
  students,
  users,
  valueAspects,
} from './schema';

interface SeedNobleValue {
  id: string;
  code: string;
  title: string;
  aspects: {
    id: string;
    text: string;
    a12: boolean;
    a34: boolean;
    a56: boolean;
  }[];
}

export const INITIAL_NOBLE_VALUES: SeedNobleValue[] = [
  {
    id: 'nv-01',
    code: 'taqwa',
    title: 'Taqwa kepada Allah/Tuhan Yang Maha Esa',
    aspects: [
      { id: 'asp-01-1', text: 'Rajin berdoa, sebelum & sesudah kegiatan.', a12: true, a34: true, a56: true },
      { id: 'asp-01-2', text: 'Melakukan gerakan ibadah dengan benar.', a12: true, a34: true, a56: true },
      { id: 'asp-01-3', text: 'Melafalkan bacaan ibadah dengan benar.', a12: true, a34: true, a56: true },
      { id: 'asp-01-4', text: 'Menunjukkan sikap yang baik saat berdoa.', a12: true, a34: true, a56: true },
      { id: 'asp-01-5', text: 'Berteman dengan wajar walau berbeda jenis kelamin, suku, ras dan agama.', a12: true, a34: true, a56: true },
      { id: 'asp-01-6', text: 'Tidak mengejek/mencela keyakinan agama lain.', a12: false, a34: true, a56: true },
    ],
  },
  {
    id: 'nv-02',
    code: 'jujur',
    title: 'Jujur',
    aspects: [
      { id: 'asp-02-1', text: 'Menceritakan pengalaman/kegiatan sesuai dengan kenyataan.', a12: true, a34: true, a56: true },
      { id: 'asp-02-2', text: 'Menjawab pertanyaan dan menyampaikan informasi apa adanya.', a12: true, a34: true, a56: true },
      { id: 'asp-02-3', text: 'Mengakui kesalahan.', a12: false, a34: true, a56: true },
    ],
  },
  {
    id: 'nv-03',
    code: 'teladan',
    title: 'Teladan yang baik',
    aspects: [
      { id: 'asp-03-1', text: 'Berbicara sopan dan santun kepada guru serta teman.', a12: true, a34: true, a56: true },
      { id: 'asp-03-2', text: 'Menjadi contoh sikap tertib saat belajar dan berbaris.', a12: true, a34: true, a56: true },
      { id: 'asp-03-3', text: 'Mengajak teman melakukan kebaikan dengan cara yang ramah.', a12: false, a34: true, a56: true },
    ],
  },
  {
    id: 'nv-04',
    code: 'tekun-cerdas',
    title: 'Tekun belajar dan cerdas',
    aspects: [
      { id: 'asp-04-1', text: 'Menyimak penjelasan fasilitator dengan fokus.', a12: true, a34: true, a56: true },
      { id: 'asp-04-2', text: 'Menyelesaikan tugas belajar dengan sungguh-sungguh.', a12: true, a34: true, a56: true },
      { id: 'asp-04-3', text: 'Aktif bertanya dan mencari solusi saat menemui kesulitan.', a12: false, a34: true, a56: true },
    ],
  },
  {
    id: 'nv-05',
    code: 'bersyukur',
    title: 'Bersyukur',
    aspects: [
      { id: 'asp-05-1', text: 'Mengucapkan terima kasih saat menerima bantuan atau kebaikan.', a12: true, a34: true, a56: true },
      { id: 'asp-05-2', text: 'Menghargai makanan dan tidak menyisakan makanan secara berlebihan.', a12: true, a34: true, a56: true },
      { id: 'asp-05-3', text: 'Menerima hasil usaha dengan hati lapang dan tetap semangat.', a12: false, a34: true, a56: true },
    ],
  },
  {
    id: 'nv-06',
    code: 'mandiri-inisiatif',
    title: 'Mandiri & Inisiatif',
    aspects: [
      { id: 'asp-06-1', text: 'Menyiapkan dan merapikan perlengkapan belajar sendiri.', a12: true, a34: true, a56: true },
      { id: 'asp-06-2', text: 'Mengerjakan tugas secara mandiri tanpa bergantung terus pada orang lain.', a12: true, a34: true, a56: true },
      { id: 'asp-06-3', text: 'Berinisiatif membantu kegiatan kelas tanpa menunggu diminta.', a12: false, a34: true, a56: true },
    ],
  },
  {
    id: 'nv-07',
    code: 'ikhlas-berbagi',
    title: 'Ikhlas berbagi dan memberi manfaat',
    aspects: [
      { id: 'asp-07-1', text: 'Mau berbagi alat tulis, makanan, atau mainan dengan teman.', a12: true, a34: true, a56: true },
      { id: 'asp-07-2', text: 'Senang membantu teman yang kesulitan tanpa mengharap imbalan.', a12: true, a34: true, a56: true },
    ],
  },
  {
    id: 'nv-08',
    code: 'empati',
    title: 'Empati',
    aspects: [
      { id: 'asp-08-1', text: 'Menghibur atau menanyakan kabar teman yang sedang sedih atau sakit.', a12: true, a34: true, a56: true },
      { id: 'asp-08-2', text: 'Mendengarkan teman yang sedang berbicara tanpa menyela.', a12: true, a34: true, a56: true },
      { id: 'asp-08-3', text: 'Menjaga perasaan teman dan tidak mengejek kekurangan orang lain.', a12: false, a34: true, a56: true },
    ],
  },
  {
    id: 'nv-09',
    code: 'peduli-lingkungan',
    title: 'Peduli lingkungan',
    aspects: [
      { id: 'asp-09-1', text: 'Membuang sampah pada tempatnya dan menjaga kebersihan kelas.', a12: true, a34: true, a56: true },
      { id: 'asp-09-2', text: 'Merawat tanaman serta menggunakan air dan listrik secara hemat.', a12: true, a34: true, a56: true },
    ],
  },
  {
    id: 'nv-10',
    code: 'berani-tanggung-jawab',
    title: 'Berani & bertanggung jawab',
    aspects: [
      { id: 'asp-10-1', text: 'Berani tampil menyampaikan pendapat atau karya di depan kelas.', a12: true, a34: true, a56: true },
      { id: 'asp-10-2', text: 'Melaksanakan tugas piket dan amanah yang diberikan sampai tuntas.', a12: true, a34: true, a56: true },
      { id: 'asp-10-3', text: 'Bertanggung jawab atas barang pribadi maupun barang pinjaman.', a12: false, a34: true, a56: true },
    ],
  },
  {
    id: 'nv-11',
    code: 'kreatif-inisiatif',
    title: 'Kreatif & Inisiatif',
    aspects: [
      { id: 'asp-11-1', text: 'Menunjukkan ide baru saat berkarya atau mengerjakan proyek kelas.', a12: true, a34: true, a56: true },
      { id: 'asp-11-2', text: 'Memanfaatkan bahan sekitar secara kreatif untuk kegiatan belajar.', a12: false, a34: true, a56: true },
    ],
  },
  {
    id: 'nv-12',
    code: 'disiplin',
    title: 'Disiplin',
    aspects: [
      { id: 'asp-12-1', text: 'Hadir tepat waktu dan berpakaian rapi sesuai ketentuan.', a12: true, a34: true, a56: true },
      { id: 'asp-12-2', text: 'Mematuhi aturan kelas dan kesepakatan bersama.', a12: true, a34: true, a56: true },
    ],
  },
  {
    id: 'nv-13',
    code: 'cinta-tanah-air',
    title: 'Cinta tanah air',
    aspects: [
      { id: 'asp-13-1', text: 'Mengikuti upacara atau kegiatan kebangsaan dengan tertib dan khidmat.', a12: true, a34: true, a56: true },
      { id: 'asp-13-2', text: 'Mengenal serta menghargai budaya daerah dan kekayaan alam Indonesia.', a12: false, a34: true, a56: true },
    ],
  },
];

export async function seedAkhlakDatabase(db: AkhlakDb): Promise<void> {
  const existingUsers = db.select({ n: count() }).from(users).get();
  if ((existingUsers?.n ?? 0) > 0) return;

  const now = new Date().toISOString();
  const defaultHash = await Bun.password.hash('hic2026', { algorithm: 'argon2id' });

  db.transaction((tx) => {
    tx.insert(institutionSettings)
      .values({
        id: 1,
        name: 'YAYASAN HIDAYATUL ILMI CENDEKIA',
        headTitle: 'Kepala Sekolah',
        headName: 'Regy Yulian Aurino, S.Kom., S.Pd., C.LQ.',
        facilitatorLabel: 'Fasilitator',
        logoUrl: '/images/logo-hic-320.png',
        watermarkUrl: '',
        city: 'Gunungputri',
        updatedAt: now,
      })
      .run();

    tx.insert(users)
      .values([
        {
          id: 'usr-admin-1',
          username: 'kepala',
          passwordHash: defaultHash,
          fullName: 'Regy Yulian Aurino, S.Kom., S.Pd., C.LQ.',
          role: 'admin',
          isActive: true,
          createdAt: now,
        },
        {
          id: 'usr-guru-1',
          username: 'nurhidayah',
          passwordHash: defaultHash,
          fullName: 'Ustadzah Nur Hidayah',
          role: 'guru',
          isActive: true,
          createdAt: now,
        },
      ])
      .run();

    tx.insert(academicYears)
      .values({
        id: 'ay-2025-2026',
        name: '2025/2026',
        sem1ReportDate: '20 Desember 2025',
        sem2ReportDate: '20 Juni 2026',
        activeSemester: 1,
        isActive: true,
      })
      .run();

    tx.insert(classes)
      .values({
        id: 'cls-34-a',
        name: '4 Ibnu Sina',
        gradeBand: '3-4',
        academicYearId: 'ay-2025-2026',
        facilitator1Id: 'usr-guru-1',
        facilitator2Id: null,
        createdAt: now,
      })
      .run();

    tx.insert(students)
      .values({
        id: 'stu-1',
        nis: '25260001',
        fullName: 'Rasya Hafidz Aurino',
        classId: 'cls-34-a',
        status: 'active',
        createdAt: now,
      })
      .run();

    INITIAL_NOBLE_VALUES.forEach((nv, nvIdx) => {
      tx.insert(nobleValues)
        .values({
          id: nv.id,
          code: nv.code,
          title: nv.title,
          sortOrder: nvIdx + 1,
          isActive: true,
        })
        .run();

      nv.aspects.forEach((asp, aspIdx) => {
        tx.insert(valueAspects)
          .values({
            id: asp.id,
            nobleValueId: nv.id,
            text: asp.text,
            applies12: asp.a12,
            applies34: asp.a34,
            applies56: asp.a56,
            sortOrder: aspIdx + 1,
            isActive: true,
          })
          .run();
      });
    });

    // Contoh skor awal Semester 1 (Juli-Desember) untuk 1 siswa seed agar grafik langsung terlihat
    const sampleScores: [string, number[]][] = [
      ['asp-01-1', [3, 3, 3, 3, 3, 3]],
      ['asp-01-2', [2, 2, 2, 2, 2, 2]],
      ['asp-01-3', [2, 2, 2, 2, 2, 2]],
      ['asp-01-4', [2, 2, 2, 2, 2, 2]],
      ['asp-01-5', [3, 3, 3, 3, 3, 3]],
      ['asp-01-6', [3, 3, 3, 3, 3, 3]],
      ['asp-02-1', [3, 3, 3, 3, 3, 3]],
      ['asp-02-2', [3, 3, 2, 3, 3, 3]],
      ['asp-02-3', [3, 3, 3, 3, 3, 3]],
      ['asp-03-1', [3, 3, 3, 3, 3, 3]],
      ['asp-03-2', [2, 3, 3, 2, 3, 3]],
      ['asp-04-1', [3, 2, 3, 3, 3, 3]],
      ['asp-04-2', [2, 3, 2, 3, 3, 3]],
      ['asp-05-1', [3, 3, 3, 3, 3, 3]],
      ['asp-05-2', [3, 3, 3, 2, 3, 3]],
      ['asp-06-1', [3, 3, 3, 3, 3, 3]],
      ['asp-06-2', [2, 3, 3, 3, 3, 3]],
      ['asp-07-1', [2, 2, 3, 3, 2, 3]],
      ['asp-07-2', [3, 2, 3, 2, 3, 3]],
      ['asp-08-1', [3, 3, 3, 3, 3, 3]],
      ['asp-08-2', [2, 3, 2, 3, 3, 3]],
      ['asp-09-1', [3, 3, 3, 3, 3, 3]],
      ['asp-09-2', [3, 3, 2, 3, 3, 3]],
      ['asp-10-1', [3, 3, 3, 3, 3, 3]],
      ['asp-10-2', [3, 3, 3, 2, 3, 3]],
      ['asp-11-1', [2, 3, 2, 3, 2, 3]],
      ['asp-11-2', [3, 2, 3, 2, 3, 3]],
      ['asp-12-1', [3, 3, 3, 3, 3, 3]],
      ['asp-12-2', [3, 3, 3, 2, 3, 3]],
      ['asp-13-1', [3, 3, 3, 3, 3, 3]],
      ['asp-13-2', [3, 3, 3, 3, 3, 3]],
    ];

    for (const [aspectId, months] of sampleScores) {
      months.forEach((score, idx) => {
        tx.insert(monthlyScores)
          .values({
            id: `ms-stu1-${aspectId}-m${idx + 1}`,
            studentId: 'stu-1',
            academicYearId: 'ay-2025-2026',
            aspectId,
            monthIndex: idx + 1,
            score,
            updatedBy: 'usr-guru-1',
            updatedAt: now,
          })
          .run();
      });
    }
  });
}
