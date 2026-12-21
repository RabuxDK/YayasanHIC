export const fields = {
  author: 'Penyusun', subject: 'Mata Pelajaran', school: 'Sekolah', grade: 'Kelas / Fase',
  week: 'Week / Pertemuan', topic: 'Topik', allocation: 'Alokasi Waktu',
  year: 'Tahun Ajaran', semester: 'Semester', theme: 'Tema',
};

export const checkLabels = {
  pillars: 'Pilar Sekolah', values: 'Nilai Mulia', assessment: 'Asesmen',
  targets: 'Target Peserta Didik', methods: 'Metode', intelligence: 'Multiple Intelligences',
};

export const fixedOptions = {
  assessment: ['Worksheet', 'Self Assessment', 'Interview', 'Observasi', 'Hasil Karya'],
  targets: ['Siswa reguler / tipikal', 'Siswa yang kesulitan memahami materi secara auditori',
    'Siswa yang memerlukan pendampingan', 'Siswa dengan kemampuan tinggi'],
  methods: ['Classical', 'Peer', 'Group', 'Individual', 'Other'],
  intelligence: ['Natural', 'Logic', 'Visual-Spatial', 'Verbal-Linguistic', 'Musical', 'Bodily', 'Intrapersonal', 'Interpersonal'],
};

export const aspects = ['Pengetahuan', 'Keterampilan', 'Sikap'];
export const levels = { improving: 'Improving', good: 'Good', excellent: 'Excellent', formative: 'Asesmen formatif' };
export const defaultSettings = {
  school: 'SD Sekolah Alam Cikeas', city: 'Gunung Putri', head: 'Ely Yuniawati, S.Pd.',
  logo: '',
  letterhead: 'Komplek Puri Cikeas Indah\nJl. Letda Natsir, Nagrak, Gunungputri, Bogor- Indonesia\nTelp: 021-8231985 Faks: 021-8231986 Website: www.sacikeas.com',
  pillars: ['Akhlakul Karimah', 'Kebangsaan', 'Logika Ilmiah', 'Kepemimpinan', 'Kewirausahaan'],
  values: ['Takwa Kepada Tuhan YME', 'Mandiri dan Inisiatif', 'Berani dan Bertanggung Jawab',
    'Jujur', 'Ikhlas Berbagi dan Memberi Manfaat', 'Kreatif dan Inovatif', 'Tauladan yang Baik',
    'Disiplin', 'Tekun Belajar dan Cerdas', 'Empati', 'Cinta Tanah Air', 'Bersyukur', 'Peduli Lingkungan'],
};

export function keys<T extends object>(value: T) {
  return Object.keys(value) as (keyof T & string)[];
}

export type Settings = typeof defaultSettings;
export type Header = Record<keyof typeof fields, string> & { minutes: number };
export type CheckKey = keyof typeof checkLabels;
export type { Content, Plan } from './validation';

export function totalMinutes(content: Pick<import('./validation').Content, 'opening' | 'steps' | 'closing'>) {
  return content.opening.minutes + content.closing.minutes + content.steps.reduce((sum, step) => sum + step.minutes, 0);
}

export function today() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jakarta' }).format(new Date());
}
