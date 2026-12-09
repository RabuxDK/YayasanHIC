import { integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const institutionSettings = sqliteTable('institution_settings', {
  id: integer('id').primaryKey(),
  name: text('name').notNull(),
  headTitle: text('head_title').notNull(),
  headName: text('head_name').notNull(),
  facilitatorLabel: text('facilitator_label').notNull(),
  logoUrl: text('logo_url').notNull(),
  watermarkUrl: text('watermark_url').notNull(),
  city: text('city').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  username: text('username').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  fullName: text('full_name').notNull(),
  role: text('role', { enum: ['admin', 'guru'] }).notNull(),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  createdAt: text('created_at').notNull(),
});

export const sessions = sqliteTable('sessions', {
  tokenHash: text('token_hash').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  expiresAt: text('expires_at').notNull(),
  createdAt: text('created_at').notNull(),
});

export const academicYears = sqliteTable('academic_years', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  sem1ReportDate: text('sem1_report_date').notNull(),
  sem2ReportDate: text('sem2_report_date').notNull(),
  activeSemester: integer('active_semester').notNull().default(1),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(false),
});

export const classes = sqliteTable('classes', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  gradeBand: text('grade_band', { enum: ['1-2', '3-4', '5-6'] }).notNull(),
  academicYearId: text('academic_year_id')
    .notNull()
    .references(() => academicYears.id, { onDelete: 'restrict' }),
  facilitator1Id: text('facilitator_1_id')
    .notNull()
    .references(() => users.id, { onDelete: 'restrict' }),
  facilitator2Id: text('facilitator_2_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: text('created_at').notNull(),
});

export const students = sqliteTable('students', {
  id: text('id').primaryKey(),
  nis: text('nis').notNull().unique(),
  fullName: text('full_name').notNull(),
  classId: text('class_id')
    .notNull()
    .references(() => classes.id, { onDelete: 'restrict' }),
  status: text('status', { enum: ['active', 'inactive'] }).notNull().default('active'),
  createdAt: text('created_at').notNull(),
});

export const nobleValues = sqliteTable('noble_values', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  title: text('title').notNull(),
  sortOrder: integer('sort_order').notNull(),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
});

export const valueAspects = sqliteTable('value_aspects', {
  id: text('id').primaryKey(),
  nobleValueId: text('noble_value_id')
    .notNull()
    .references(() => nobleValues.id, { onDelete: 'cascade' }),
  text: text('text').notNull(),
  applies12: integer('applies_12', { mode: 'boolean' }).notNull().default(true),
  applies34: integer('applies_34', { mode: 'boolean' }).notNull().default(true),
  applies56: integer('applies_56', { mode: 'boolean' }).notNull().default(true),
  sortOrder: integer('sort_order').notNull(),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
});

export const monthlyScores = sqliteTable(
  'monthly_scores',
  {
    id: text('id').primaryKey(),
    studentId: text('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    academicYearId: text('academic_year_id')
      .notNull()
      .references(() => academicYears.id, { onDelete: 'cascade' }),
    aspectId: text('aspect_id')
      .notNull()
      .references(() => valueAspects.id, { onDelete: 'cascade' }),
    monthIndex: integer('month_index').notNull(),
    score: integer('score').notNull(),
    updatedBy: text('updated_by').references(() => users.id, { onDelete: 'set null' }),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('monthly_scores_unique_idx').on(
      table.studentId,
      table.academicYearId,
      table.aspectId,
      table.monthIndex,
    ),
  ],
);
