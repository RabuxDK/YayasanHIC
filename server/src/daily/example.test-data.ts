import type { Content, Header } from './model';

export const sampleHeader: Header = {
  author: 'Fasilitator Kelas 5', subject: 'PKN', school: 'SD Sekolah Alam Cikeas', grade: '5 / C',
  week: '17 / 1', topic: 'Pelaksanaan Norma dan Aturan', allocation: '2 JP @30 menit',
  minutes: 60, year: '2026/2027', semester: 'Gasal', theme: 'Living Beings and Environment',
};

export const sampleContent: Content = {
  pillars: ['Akhlakul Karimah', 'Kebangsaan', 'Kepemimpinan'],
  values: ['Jujur', 'Disiplin', 'Peduli Lingkungan'],
  assessment: ['Worksheet', 'Observasi', 'Hasil Karya'],
  targets: ['Siswa reguler / tipikal'], methods: ['Classical', 'Peer', 'Group'],
  intelligence: ['Logic', 'Visual-Spatial', 'Verbal-Linguistic', 'Interpersonal'],
  equipment: ['Kartu situasi di sekolah', 'Kertas A3 dan spidol warna', 'Lembar pengamatan pelaksanaan aturan', 'Papan pajangan kelas'],
  aims: [
    'Membedakan norma kesopanan dan aturan tertulis melalui dua peristiwa yang terjadi di lingkungan sekolah.',
    'Menyusun poster ajakan menjaga kebersihan dengan contoh tindakan yang bisa dilakukan teman sekelas.',
    'Menunjukkan kejujuran saat menilai kepatuhan diri dan menghargai usulan teman yang berbeda.',
  ],
  outcomes: [
    'Siswa dapat menjelaskan mengapa membuang sampah sembarangan berdampak pada orang lain.',
    'Siswa mampu mengingatkan teman untuk mengikuti aturan kebersihan dengan bahasa yang santun.',
    'Siswa memilih satu kebiasaan yang bisa mereka perbaiki selama sepekan dan mencatat kemajuannya.',
  ],
  meaning: 'Aturan piket membagi tanggung jawab. Saat satu anggota meninggalkan tugasnya, teman lain harus menyelesaikan lebih banyak pekerjaan. Kelas dapat menyepakati cara yang adil untuk saling membantu.',
  questions: [
    'Pernahkah kamu menyelesaikan tugas piket teman? Apa yang kamu rasakan?',
    'Mengapa kita tetap perlu menjaga kelas saat fasilitator tidak berada di ruangan?',
    'Bagaimana cara menegur teman yang meninggalkan sampah tanpa mempermalukannya?',
  ],
  opening: { minutes: 10, actions: [
    'Fasilitator menyapa siswa, mengajak berdoa, lalu memberi waktu untuk memperhatikan kebersihan di sekitar bangku masing-masing.',
    'Siswa mengingat satu aturan yang berhasil mereka patuhi kemarin dan menceritakannya kepada pasangan.',
    'Fasilitator membacakan situasi tentang jadwal piket dan mengajak siswa memilih pertanyaan yang ingin mereka telusuri.',
  ] },
  steps: [
    { minutes: 10, title: 'Menelusuri akibat pelanggaran', description: 'Kelompok membaca kartu situasi. Mereka menandai aturan yang dilanggar, pihak yang terdampak, dan cara memperbaiki keadaan.' },
    { minutes: 15, title: 'Membuat poster ajakan', description: 'Siswa memilih masalah kebersihan yang mereka temui. Kelompok menggambar satu tindakan nyata, menulis alasan, lalu menyusun ajakan yang santun.' },
    { minutes: 5, title: 'Kunjung karya', description: 'Setiap pasangan mengamati poster kelompok lain dan menyampaikan satu hal yang dapat mereka coba saat piket berikutnya.' },
    { minutes: 10, title: 'Mencoba dan menilai diri', description: 'Siswa bergantian memainkan peran sebagai petugas piket dan teman yang lupa. Mereka menilai pilihan kata saat saling mengingatkan.' },
  ],
  closing: { minutes: 10, actions: [
    'Siswa menyimpulkan hubungan antara pelaksanaan aturan dan kenyamanan kelas.',
    'Setiap siswa menulis satu janji untuk jadwal piket berikutnya dan cara memeriksa pelaksanaannya.',
    'Fasilitator mengapresiasi contoh teguran santun dan mengajak siswa berdoa.',
  ] },
  rubric: [
    { formative: 'Penjelasan lisan tentang dampak pelanggaran aturan piket.', improving: 'Menyebutkan aturan dengan bantuan.', good: 'Menjelaskan aturan dan satu akibat pelanggaran.', excellent: 'Membandingkan dua situasi dan menjelaskan akibat bagi setiap pihak.' },
    { formative: 'Pengamatan terhadap pesan dan ilustrasi poster kelompok.', improving: 'Membuat ajakan yang belum menyebut tindakan.', good: 'Menulis ajakan santun dengan satu tindakan yang jelas.', excellent: 'Memadukan ajakan, contoh tindakan, alasan dan gambar yang sesuai.' },
    { formative: 'Catatan saat bermain peran dan refleksi pribadi.', improving: 'Perlu diingatkan untuk mendengarkan teman.', good: 'Mendengarkan teman dan mengakui tugas yang terlewat.', excellent: 'Mengakui kelalaian, menawarkan perbaikan dan mengingatkan teman dengan santun.' },
  ],
  reflection: [
    'Situasi mana yang paling membantu siswa membedakan norma dan aturan tertulis?',
    'Siapa yang masih memerlukan contoh untuk menyampaikan teguran santun?',
    'Bagaimana kunjung karya membantu siswa memperbaiki pesan poster?',
    'Apa yang perlu saya amati pada jadwal piket pekan depan untuk menilai perubahan kebiasaan?',
  ],
  materials: [
    'Norma kesopanan mengarahkan cara kita berbicara kepada teman. Aturan tertulis, seperti jadwal piket, menjelaskan tugas dan waktu pelaksanaannya.',
    'Pelanggaran aturan kebersihan dapat menambah beban teman. Solusi yang adil dimulai dengan mendengar alasan, menyepakati tugas pengganti, dan memeriksa hasilnya.',
    'Media berupa kartu situasi piket, poster kelompok dan lembar pengamatan berisi tindakan, dampak, serta rencana perbaikan.',
  ],
};
