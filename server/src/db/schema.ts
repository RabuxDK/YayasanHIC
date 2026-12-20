import {
  integer,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';

export const institutionSettings = sqliteTable('institution_settings', {
  id: integer('id').primaryKey(),
  name: text('name').notNull(),
  headTitle: text('head_title').notNull(),
  headName: text('head_name').notNull(),
  logoUrl: text('logo_url').notNull(),
  city: text('city').notNull(),
  defaultNoteTemplate: text('default_note_template').notNull(),
  spiritualTemplate: text('spiritual_template').notNull(),
  socialTemplate: text('social_template').notNull(),
  subjectPatternTemplate: text('subject_pattern_template').notNull(),
  predicateMinA: integer('predicate_min_a').notNull().default(90),
  predicateMinB: integer('predicate_min_b').notNull().default(80),
  predicateMinC: integer('predicate_min_c').notNull().default(70),
  updatedAt: text('updated_at').notNull(),
});

export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  username: text('username').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  fullName: text('full_name').notNull(),
  role: text('role', { enum: ['admin', 'guru'] }).notNull().default('guru'),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  createdAt: text('created_at').notNull(),
});

export const dailySettings = sqliteTable('daily_settings', {
  id: integer('id').primaryKey(),
  config: text('config', { mode: 'json' }).$type<import('../daily/model').Settings>().notNull(),
  balance: integer('balance').notNull().default(300),
});

export const dailyPlans = sqliteTable('daily_plans', {
  id: text('id').primaryKey(),
  ownerId: text('owner_id').notNull().references(() => users.id),
  plan: text('plan', { mode: 'json' }).$type<import('../daily/model').Plan>().notNull(),
  createdAt: text('created_at').notNull(),
});

export const dailyUsage = sqliteTable('daily_usage', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  actor: text('actor').notNull(),
  change: integer('change').notNull(),
  reason: text('reason').notNull(),
  createdAt: text('created_at').notNull(),
});

export const sessions = sqliteTable('sessions', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: text('expires_at').notNull(),
  createdAt: text('created_at').notNull(),
});

export const academicTerms = sqliteTable('academic_terms', {
  id: text('id').primaryKey(),
  academicYear: text('academic_year').notNull(),
  semester: integer('semester').notNull(),
  reportDate: text('report_date').notNull(),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull(),
});

export const classes = sqliteTable('classes', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  teacherId: text('teacher_id')
    .notNull()
    .references(() => users.id, { onDelete: 'restrict' }),
  termId: text('term_id')
    .notNull()
    .references(() => academicTerms.id, { onDelete: 'restrict' }),
  createdAt: text('created_at').notNull(),
});

export const students = sqliteTable('students', {
  id: text('id').primaryKey(),
  nis: text('nis').notNull().unique(),
  fullName: text('full_name').notNull(),
  nickname: text('nickname').notNull(),
  classId: text('class_id')
    .notNull()
    .references(() => classes.id, { onDelete: 'restrict' }),
  defaultJilid: text('default_jilid').notNull().default(''),
  status: text('status', { enum: ['active', 'inactive'] }).notNull().default('active'),
  createdAt: text('created_at').notNull(),
});

export const subjects = sqliteTable('subjects', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  kkmDefault: integer('kkm_default').notNull().default(70),
  sortOrder: integer('sort_order').notNull().default(1),
  competencyTemplate: text('competency_template').notNull(),
});

export const reportCards = sqliteTable(
  'report_cards',
  {
    id: text('id').primaryKey(),
    studentId: text('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    termId: text('term_id')
      .notNull()
      .references(() => academicTerms.id, { onDelete: 'cascade' }),
    status: text('status', { enum: ['draft', 'final'] }).notNull().default('draft'),
    spiritualRatingsJson: text('spiritual_ratings_json').notNull(),
    spiritualDesc: text('spiritual_desc').notNull().default(''),
    spiritualManual: integer('spiritual_manual', { mode: 'boolean' }).notNull().default(false),
    socialRatingsJson: text('social_ratings_json').notNull(),
    socialDesc: text('social_desc').notNull().default(''),
    socialManual: integer('social_manual', { mode: 'boolean' }).notNull().default(false),
    tahsinCapaian: text('tahsin_capaian').notNull().default(''),
    tahsinHalAyat: text('tahsin_hal_ayat').notNull().default(''),
    tahsinPredicate: text('tahsin_predicate').notNull().default(''),
    tahfidzCapaian: text('tahfidz_capaian').notNull().default(''),
    tahfidzAyat: text('tahfidz_ayat').notNull().default(''),
    tahfidzPredicate: text('tahfidz_predicate').notNull().default(''),
    teacherNote: text('teacher_note').notNull().default(''),
    sickDays: integer('sick_days').notNull().default(0),
    permitDays: integer('permit_days').notNull().default(0),
    absentDays: integer('absent_days').notNull().default(0),
    totalScore: integer('total_score').notNull().default(0),
    averageScore: real('average_score').notNull().default(0),
    teacherNameSnapshot: text('teacher_name_snapshot').notNull().default(''),
    headNameSnapshot: text('head_name_snapshot').notNull().default(''),
    updatedBy: text('updated_by'),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('report_cards_student_term_unique').on(table.studentId, table.termId),
  ],
);

export const reportCardScores = sqliteTable('report_card_scores', {
  id: text('id').primaryKey(),
  reportCardId: text('report_card_id')
    .notNull()
    .references(() => reportCards.id, { onDelete: 'cascade' }),
  subjectId: text('subject_id')
    .notNull()
    .references(() => subjects.id, { onDelete: 'restrict' }),
  subjectNameSnapshot: text('subject_name_snapshot').notNull(),
  kkmSnapshot: integer('kkm_snapshot').notNull().default(70),
  score: integer('score'),
  predicate: text('predicate').notNull().default(''),
  description: text('description').notNull().default(''),
  isManualDesc: integer('is_manual_desc', { mode: 'boolean' }).notNull().default(false),
  sortOrder: integer('sort_order').notNull().default(1),
});
