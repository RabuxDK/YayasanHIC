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
      logo_url TEXT NOT NULL,
      city TEXT NOT NULL,
      default_note_template TEXT NOT NULL,
      spiritual_template TEXT NOT NULL,
      social_template TEXT NOT NULL,
      subject_pattern_template TEXT NOT NULL,
      predicate_min_a INTEGER NOT NULL DEFAULT 90,
      predicate_min_b INTEGER NOT NULL DEFAULT 80,
      predicate_min_c INTEGER NOT NULL DEFAULT 70,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'guru',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS daily_settings (
      id INTEGER PRIMARY KEY,
      config TEXT NOT NULL,
      balance INTEGER NOT NULL DEFAULT 300 CHECK (balance >= 0)
    );
    CREATE TABLE IF NOT EXISTS daily_plans (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL REFERENCES users(id),
      plan TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS daily_plans_by_owner ON daily_plans(owner_id, created_at);
    CREATE TABLE IF NOT EXISTS daily_usage (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor TEXT NOT NULL,
      change INTEGER NOT NULL,
      reason TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS academic_terms (
      id TEXT PRIMARY KEY,
      academic_year TEXT NOT NULL,
      semester INTEGER NOT NULL,
      report_date TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS classes (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      teacher_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      term_id TEXT NOT NULL REFERENCES academic_terms(id) ON DELETE RESTRICT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS students (
      id TEXT PRIMARY KEY,
      nis TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      nickname TEXT NOT NULL,
      class_id TEXT NOT NULL REFERENCES classes(id) ON DELETE RESTRICT,
      default_jilid TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS subjects (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      kkm_default INTEGER NOT NULL DEFAULT 70,
      sort_order INTEGER NOT NULL DEFAULT 1,
      competency_template TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS report_cards (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      term_id TEXT NOT NULL REFERENCES academic_terms(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'draft',
      spiritual_ratings_json TEXT NOT NULL,
      spiritual_desc TEXT NOT NULL DEFAULT '',
      spiritual_manual INTEGER NOT NULL DEFAULT 0,
      social_ratings_json TEXT NOT NULL,
      social_desc TEXT NOT NULL DEFAULT '',
      social_manual INTEGER NOT NULL DEFAULT 0,
      tahsin_capaian TEXT NOT NULL DEFAULT '',
      tahsin_hal_ayat TEXT NOT NULL DEFAULT '',
      tahsin_predicate TEXT NOT NULL DEFAULT '',
      tahfidz_capaian TEXT NOT NULL DEFAULT '',
      tahfidz_ayat TEXT NOT NULL DEFAULT '',
      tahfidz_predicate TEXT NOT NULL DEFAULT '',
      teacher_note TEXT NOT NULL DEFAULT '',
      sick_days INTEGER NOT NULL DEFAULT 0,
      permit_days INTEGER NOT NULL DEFAULT 0,
      absent_days INTEGER NOT NULL DEFAULT 0,
      total_score INTEGER NOT NULL DEFAULT 0,
      average_score REAL NOT NULL DEFAULT 0,
      teacher_name_snapshot TEXT NOT NULL DEFAULT '',
      head_name_snapshot TEXT NOT NULL DEFAULT '',
      updated_by TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE UNIQUE INDEX IF NOT EXISTS report_cards_student_term_unique
      ON report_cards (student_id, term_id);

    CREATE TABLE IF NOT EXISTS report_card_scores (
      id TEXT PRIMARY KEY,
      report_card_id TEXT NOT NULL REFERENCES report_cards(id) ON DELETE CASCADE,
      subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE RESTRICT,
      subject_name_snapshot TEXT NOT NULL,
      kkm_snapshot INTEGER NOT NULL DEFAULT 70,
      score INTEGER,
      predicate TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      is_manual_desc INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 1
    );
  `);

  // Migrasi idempoten untuk database SQLite lama sebelum kolom batas predikat ada.
  const settingCols = sqlite
    .query('PRAGMA table_info(institution_settings)')
    .all() as { name: string }[];
  const existingSettingCols = new Set(settingCols.map((c) => c.name));
  if (!existingSettingCols.has('predicate_min_a')) {
    sqlite.exec('ALTER TABLE institution_settings ADD COLUMN predicate_min_a INTEGER NOT NULL DEFAULT 90;');
  }
  if (!existingSettingCols.has('predicate_min_b')) {
    sqlite.exec('ALTER TABLE institution_settings ADD COLUMN predicate_min_b INTEGER NOT NULL DEFAULT 80;');
  }
  if (!existingSettingCols.has('predicate_min_c')) {
    sqlite.exec('ALTER TABLE institution_settings ADD COLUMN predicate_min_c INTEGER NOT NULL DEFAULT 70;');
  }
}

export const databasePath = () => process.env.DATABASE_PATH || './data/rapot.sqlite';

export function createDb(dbPath = databasePath()) {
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

export type AppDb = ReturnType<typeof createDb>['db'];
