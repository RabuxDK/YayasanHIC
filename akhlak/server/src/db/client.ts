import { Database } from 'bun:sqlite';
import { drizzle } from 'drizzle-orm/bun-sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import * as schema from './schema';

export function ensureSchema(sqlite: Database): void {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS institution_settings (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      head_title TEXT NOT NULL,
      head_name TEXT NOT NULL,
      facilitator_label TEXT NOT NULL DEFAULT 'Fasilitator',
      logo_url TEXT NOT NULL DEFAULT '',
      watermark_url TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin', 'guru')),
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS academic_years (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      sem1_report_date TEXT NOT NULL,
      sem2_report_date TEXT NOT NULL,
      active_semester INTEGER NOT NULL DEFAULT 1 CHECK(active_semester IN (1, 2)),
      is_active INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS classes (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      grade_band TEXT NOT NULL CHECK(grade_band IN ('1-2', '3-4', '5-6')),
      academic_year_id TEXT NOT NULL REFERENCES academic_years(id) ON DELETE RESTRICT,
      facilitator_1_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      facilitator_2_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS students (
      id TEXT PRIMARY KEY,
      nis TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      class_id TEXT NOT NULL REFERENCES classes(id) ON DELETE RESTRICT,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'inactive')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS noble_values (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      sort_order INTEGER NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS value_aspects (
      id TEXT PRIMARY KEY,
      noble_value_id TEXT NOT NULL REFERENCES noble_values(id) ON DELETE CASCADE,
      text TEXT NOT NULL,
      applies_12 INTEGER NOT NULL DEFAULT 1,
      applies_34 INTEGER NOT NULL DEFAULT 1,
      applies_56 INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS monthly_scores (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      academic_year_id TEXT NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
      aspect_id TEXT NOT NULL REFERENCES value_aspects(id) ON DELETE CASCADE,
      month_index INTEGER NOT NULL CHECK(month_index BETWEEN 1 AND 12),
      score INTEGER NOT NULL CHECK(score BETWEEN 1 AND 3),
      updated_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(student_id, academic_year_id, aspect_id, month_index)
    );

    CREATE INDEX IF NOT EXISTS idx_akhlak_sessions_user ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_akhlak_students_class ON students(class_id);
    CREATE INDEX IF NOT EXISTS idx_akhlak_aspects_value ON value_aspects(noble_value_id);
    CREATE INDEX IF NOT EXISTS idx_akhlak_scores_student_year ON monthly_scores(student_id, academic_year_id);
  `);
}

export function createDb(dbPath = process.env.AKHLAK_DATABASE_PATH || './server/data/akhlak.sqlite') {
  const isMemory = dbPath === ':memory:';
  const resolvedPath = isMemory ? ':memory:' : resolve(dbPath);
  if (!isMemory) {
    mkdirSync(dirname(resolvedPath), { recursive: true });
  }
  const sqlite = new Database(resolvedPath, { create: true });
  if (!isMemory) {
    sqlite.exec('PRAGMA journal_mode = WAL;');
  }
  sqlite.exec('PRAGMA foreign_keys = ON;');
  sqlite.exec('PRAGMA busy_timeout = 5000;');

  ensureSchema(sqlite);
  const db = drizzle(sqlite, { schema });
  return { db, sqlite };
}

export type AkhlakDb = ReturnType<typeof createDb>['db'];
