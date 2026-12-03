import type {
  academicTerms,
  classes,
  institutionSettings,
  reportCardScores,
  reportCards,
  students,
  subjects,
} from '../db/schema';

export function serializeSettings(row: typeof institutionSettings.$inferSelect) {
  return {
    name: row.name,
    headTitle: row.headTitle,
    headName: row.headName,
    logoUrl: row.logoUrl,
    city: row.city,
    defaultNoteTemplate: row.defaultNoteTemplate,
    spiritualTemplate: row.spiritualTemplate,
    socialTemplate: row.socialTemplate,
    subjectPatternTemplate: row.subjectPatternTemplate,
    predicateMinA: row.predicateMinA,
    predicateMinB: row.predicateMinB,
    predicateMinC: row.predicateMinC,
  };
}

export function serializeTerm(row: typeof academicTerms.$inferSelect) {
  return {
    id: row.id,
    academicYear: row.academicYear,
    semester: row.semester === 1 ? 1 : 2,
    reportDate: row.reportDate,
    isActive: row.isActive,
  };
}

export function serializeClass(row: typeof classes.$inferSelect) {
  return {
    id: row.id,
    name: row.name,
    teacherId: row.teacherId,
    termId: row.termId,
  };
}

export function serializeStudent(row: typeof students.$inferSelect) {
  return {
    id: row.id,
    nis: row.nis,
    fullName: row.fullName,
    nickname: row.nickname,
    classId: row.classId,
    defaultJilid: row.defaultJilid,
    status: row.status,
  };
}

export function serializeSubject(row: typeof subjects.$inferSelect) {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    kkmDefault: row.kkmDefault,
    sortOrder: row.sortOrder,
    competencyTemplate: row.competencyTemplate,
  };
}

function safeJsonParse<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function serializeReportCard(
  row: typeof reportCards.$inferSelect,
  scoreRows: (typeof reportCardScores.$inferSelect)[],
) {
  return {
    id: row.id,
    studentId: row.studentId,
    termId: row.termId,
    status: row.status,
    spiritualRatings: safeJsonParse(row.spiritualRatingsJson, {
      ibadah: 'baik',
      bersyukur: 'baik',
      berdoa: 'baik',
      toleransi: 'baik',
    }),
    spiritualDesc: row.spiritualDesc,
    spiritualManual: row.spiritualManual,
    socialRatings: safeJsonParse(row.socialRatingsJson, {
      santun: 'baik',
      jujur: 'baik',
      disiplin: 'baik',
      responsif: 'baik',
      peduli: 'baik',
      tanggungJawab: 'baik',
    }),
    socialDesc: row.socialDesc,
    socialManual: row.socialManual,
    tahsinCapaian: row.tahsinCapaian,
    tahsinHalAyat: row.tahsinHalAyat,
    tahsinPredicate: row.tahsinPredicate,
    tahfidzCapaian: row.tahfidzCapaian,
    tahfidzAyat: row.tahfidzAyat,
    tahfidzPredicate: row.tahfidzPredicate,
    scores: [...scoreRows]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((s) => ({
        subjectId: s.subjectId,
        subjectName: s.subjectNameSnapshot,
        kkm: s.kkmSnapshot,
        score: s.score,
        predicate: s.predicate,
        description: s.description,
        isManualDesc: s.isManualDesc,
        sortOrder: s.sortOrder,
      })),
    teacherNote: row.teacherNote,
    sickDays: row.sickDays,
    permitDays: row.permitDays,
    absentDays: row.absentDays,
    teacherNameSnapshot: row.teacherNameSnapshot,
    headNameSnapshot: row.headNameSnapshot,
    updatedAt: row.updatedAt,
  };
}
