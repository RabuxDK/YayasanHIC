export type UserRole = 'admin' | 'guru';

export type AttitudeLevel =
  | 'sangat baik'
  | 'baik'
  | 'cukup baik'
  | 'perlu bimbingan';

export type PredicateGrade = 'A' | 'B' | 'C' | 'D';

export interface PredicateThresholds {
  minA: number;
  minB: number;
  minC: number;
}

export type ReportStatus = 'draft' | 'final';

export type ReportDisplayStatus = 'ungraded' | ReportStatus;

export interface RapotUser {
  id: string;
  username: string;
  fullName: string;
  role: UserRole;
  isActive: boolean;
}

export interface InstitutionSettings {
  name: string;
  headTitle: string;
  headName: string;
  logoUrl: string;
  city: string;
  defaultNoteTemplate: string;
  spiritualTemplate: string;
  socialTemplate: string;
  subjectPatternTemplate: string;
  predicateMinA: number;
  predicateMinB: number;
  predicateMinC: number;
}

export interface AcademicTerm {
  id: string;
  academicYear: string;
  semester: 1 | 2;
  reportDate: string;
  isActive: boolean;
}

export interface ClassRoom {
  id: string;
  name: string;
  teacherId: string;
  termId: string;
}

export interface StudentRecord {
  id: string;
  nis: string;
  fullName: string;
  nickname: string;
  classId: string;
  defaultJilid: string;
  status: 'active' | 'inactive';
}

export interface SubjectMaster {
  id: string;
  code: string;
  name: string;
  kkmDefault: number;
  sortOrder: number;
  competencyTemplate: string;
}

export interface SpiritualRatings {
  ibadah: AttitudeLevel;
  bersyukur: AttitudeLevel;
  berdoa: AttitudeLevel;
  toleransi: AttitudeLevel;
}

export interface SocialRatings {
  santun: AttitudeLevel;
  jujur: AttitudeLevel;
  disiplin: AttitudeLevel;
  responsif: AttitudeLevel;
  peduli: AttitudeLevel;
  tanggungJawab: AttitudeLevel;
}

export interface ReportSubjectScore {
  subjectId: string;
  subjectName: string;
  kkm: number;
  score: number | null;
  predicate: PredicateGrade | '';
  description: string;
  isManualDesc: boolean;
  sortOrder: number;
}

export interface ReportCardData {
  id: string;
  studentId: string;
  termId: string;
  status: ReportStatus;
  spiritualRatings: SpiritualRatings;
  spiritualDesc: string;
  spiritualManual: boolean;
  socialRatings: SocialRatings;
  socialDesc: string;
  socialManual: boolean;
  tahsinCapaian: string;
  tahsinHalAyat: string;
  tahsinPredicate: PredicateGrade | '';
  tahfidzCapaian: string;
  tahfidzAyat: string;
  tahfidzPredicate: PredicateGrade | '';
  scores: ReportSubjectScore[];
  teacherNote: string;
  sickDays: number;
  permitDays: number;
  absentDays: number;
  teacherNameSnapshot: string;
  headNameSnapshot: string;
  updatedAt: string;
}

export interface RapotBootstrapPayload {
  user: RapotUser;
  settings: InstitutionSettings;
  terms: AcademicTerm[];
  users: RapotUser[];
  classes: ClassRoom[];
  students: StudentRecord[];
  subjects: SubjectMaster[];
  reports: ReportCardData[];
}
