export type UserRole = 'admin' | 'guru';
export type GradeBand = '1-2' | '3-4' | '5-6';
export type ScoreValue = 1 | 2 | 3;
export type PeriodMode = 'sem1' | 'sem2' | 'year';

export interface AkhlakUser {
  id: string;
  username: string;
  fullName: string;
  role: UserRole;
  isActive: boolean;
}

export interface AkhlakSettings {
  name: string;
  headTitle: string;
  headName: string;
  facilitatorLabel: string;
  logoUrl: string;
  watermarkUrl: string;
  city: string;
}

export interface AcademicYear {
  id: string;
  name: string;
  sem1ReportDate: string;
  sem2ReportDate: string;
  activeSemester: 1 | 2;
  isActive: boolean;
}

export interface AkhlakClass {
  id: string;
  name: string;
  gradeBand: GradeBand;
  academicYearId: string;
  facilitator1Id: string;
  facilitator2Id: string | null;
}

export interface AkhlakStudent {
  id: string;
  nis: string;
  fullName: string;
  classId: string;
  status: 'active' | 'inactive';
}

export interface NobleValue {
  id: string;
  code: string;
  title: string;
  sortOrder: number;
  isActive: boolean;
}

export interface ValueAspect {
  id: string;
  nobleValueId: string;
  text: string;
  applies12: boolean;
  applies34: boolean;
  applies56: boolean;
  sortOrder: number;
  isActive: boolean;
}

export interface MonthlyScore {
  id: string;
  studentId: string;
  academicYearId: string;
  aspectId: string;
  monthIndex: number; // 1 = Juli .. 6 = Desember, 7 = Januari .. 12 = Juni
  score: ScoreValue;
  updatedAt: string;
}

export interface AkhlakBootstrap {
  user: AkhlakUser;
  settings: AkhlakSettings;
  academicYears: AcademicYear[];
  users: AkhlakUser[];
  classes: AkhlakClass[];
  students: AkhlakStudent[];
  nobleValues: NobleValue[];
  aspects: ValueAspect[];
  scores: MonthlyScore[];
}
