import { randomUUID } from 'node:crypto';
import { existsSync, statSync } from 'node:fs';
import { extname, resolve, sep } from 'node:path';
import { cors } from '@elysiajs/cors';
import { and, asc, count, eq, inArray } from 'drizzle-orm';
import { Elysia } from 'elysia';
import type {
  AcademicYear,
  AkhlakBootstrap,
  AkhlakClass,
  AkhlakSettings,
  AkhlakStudent,
  AkhlakUser,
  GradeBand,
  MonthlyScore,
  NobleValue,
  ScoreValue,
  UserRole,
  ValueAspect,
} from '../../src/types/akhlak';
import type { AkhlakDb } from './db/client';
import {
  academicYears,
  classes,
  institutionSettings,
  monthlyScores,
  nobleValues,
  students,
  users,
  valueAspects,
} from './db/schema';
import {
  SESSION_COOKIE_NAME,
  buildSessionCookieHeader,
  createSession,
  deleteSessionByToken,
  parseCookieValue,
  resolveSessionUser,
  toSafeUser,
} from './lib/auth';

export interface AkhlakAppOptions {
  secureCookie?: boolean;
  staticDir?: string;
}

const VALID_GRADE_BANDS = new Set<GradeBand>(['1-2', '3-4', '5-6']);
const VALID_ROLES = new Set<UserRole>(['admin', 'guru']);
const MAX_DATA_URL_LENGTH = 2_800_000;

function isValidImageInput(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.length > MAX_DATA_URL_LENGTH) return false;
  if (trimmed.startsWith('/images/')) return true;
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) return true;
  return /^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/i.test(trimmed);
}

function slugifyCode(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36);
  return base || `nilai-${randomUUID().slice(0, 6)}`;
}

function isUserAssignedToClass(
  user: AkhlakUser,
  cls: { facilitator1Id: string; facilitator2Id: string | null },
): boolean {
  if (user.role === 'admin') return true;
  return cls.facilitator1Id === user.id || cls.facilitator2Id === user.id;
}

function toSettings(row: typeof institutionSettings.$inferSelect | undefined): AkhlakSettings {
  if (!row) {
    return {
      name: 'YAYASAN HIDAYATUL ILMI CENDEKIA',
      headTitle: 'Kepala Sekolah',
      headName: 'Regy Yulian Aurino, S.Kom., S.Pd., C.LQ.',
      facilitatorLabel: 'Fasilitator',
      logoUrl: '/images/logo-hic-320.png',
      watermarkUrl: '',
      city: 'Gunungputri',
    };
  }
  return {
    name: row.name,
    headTitle: row.headTitle,
    headName: row.headName,
    facilitatorLabel: row.facilitatorLabel,
    logoUrl: row.logoUrl,
    watermarkUrl: row.watermarkUrl,
    city: row.city,
  };
}

function toAcademicYear(row: typeof academicYears.$inferSelect): AcademicYear {
  return {
    id: row.id,
    name: row.name,
    sem1ReportDate: row.sem1ReportDate,
    sem2ReportDate: row.sem2ReportDate,
    activeSemester: row.activeSemester === 2 ? 2 : 1,
    isActive: row.isActive,
  };
}

function toClass(row: typeof classes.$inferSelect): AkhlakClass {
  return {
    id: row.id,
    name: row.name,
    gradeBand: row.gradeBand,
    academicYearId: row.academicYearId,
    facilitator1Id: row.facilitator1Id,
    facilitator2Id: row.facilitator2Id ?? null,
  };
}

function toStudent(row: typeof students.$inferSelect): AkhlakStudent {
  return {
    id: row.id,
    nis: row.nis,
    fullName: row.fullName,
    classId: row.classId,
    status: row.status,
  };
}

function toNobleValue(row: typeof nobleValues.$inferSelect): NobleValue {
  return {
    id: row.id,
    code: row.code,
    title: row.title,
    sortOrder: row.sortOrder,
    isActive: row.isActive,
  };
}

function toAspect(row: typeof valueAspects.$inferSelect): ValueAspect {
  return {
    id: row.id,
    nobleValueId: row.nobleValueId,
    text: row.text,
    applies12: row.applies12,
    applies34: row.applies34,
    applies56: row.applies56,
    sortOrder: row.sortOrder,
    isActive: row.isActive,
  };
}

function toScore(row: typeof monthlyScores.$inferSelect): MonthlyScore {
  return {
    id: row.id,
    studentId: row.studentId,
    academicYearId: row.academicYearId,
    aspectId: row.aspectId,
    monthIndex: row.monthIndex,
    score: (row.score === 1 ? 1 : row.score === 2 ? 2 : 3) as ScoreValue,
    updatedAt: row.updatedAt,
  };
}

function buildBootstrap(db: AkhlakDb, currentUser: AkhlakUser): AkhlakBootstrap {
  const settingsRow = db.select().from(institutionSettings).where(eq(institutionSettings.id, 1)).get();
  const yearRows = db.select().from(academicYears).all();
  const userRows = db.select().from(users).orderBy(asc(users.role), asc(users.fullName)).all();
  const allClassRows = db.select().from(classes).orderBy(asc(classes.gradeBand), asc(classes.name)).all();
  const visibleClasses = allClassRows.filter((cls) => isUserAssignedToClass(currentUser, cls));
  const visibleClassIds = visibleClasses.map((cls) => cls.id);

  const visibleStudents =
    visibleClassIds.length > 0
      ? db
          .select()
          .from(students)
          .where(inArray(students.classId, visibleClassIds))
          .orderBy(asc(students.fullName))
          .all()
      : [];

  const visibleStudentIds = visibleStudents.map((stu) => stu.id);
  const visibleScores =
    visibleStudentIds.length > 0
      ? db
          .select()
          .from(monthlyScores)
          .where(inArray(monthlyScores.studentId, visibleStudentIds))
          .all()
      : [];

  const valueRows = db
    .select()
    .from(nobleValues)
    .orderBy(asc(nobleValues.sortOrder), asc(nobleValues.title))
    .all();
  const aspectRows = db
    .select()
    .from(valueAspects)
    .orderBy(asc(valueAspects.sortOrder), asc(valueAspects.id))
    .all();

  return {
    user: currentUser,
    settings: toSettings(settingsRow),
    academicYears: yearRows.map(toAcademicYear),
    users: userRows.map(toSafeUser),
    classes: visibleClasses.map(toClass),
    students: visibleStudents.map(toStudent),
    nobleValues: valueRows.map(toNobleValue),
    aspects: aspectRows.map(toAspect),
    scores: visibleScores.map(toScore),
  };
}

function getContentType(filePath: string): string {
  switch (extname(filePath).toLowerCase()) {
    case '.html':
      return 'text/html; charset=utf-8';
    case '.js':
    case '.mjs':
      return 'application/javascript; charset=utf-8';
    case '.css':
      return 'text/css; charset=utf-8';
    case '.svg':
      return 'image/svg+xml';
    case '.png':
      return 'image/png';
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg';
    case '.webp':
      return 'image/webp';
    case '.json':
      return 'application/json; charset=utf-8';
    case '.ico':
      return 'image/x-icon';
    case '.woff2':
      return 'font/woff2';
    default:
      return 'application/octet-stream';
  }
}

export function createAkhlakApp(db: AkhlakDb, options: AkhlakAppOptions = {}) {
  const resolveCookieSecure = (request: Request): boolean => {
    if (options.secureCookie !== undefined) return options.secureCookie;
    if (process.env.AKHLAK_COOKIE_SECURE === 'true') return true;
    if (process.env.AKHLAK_COOKIE_SECURE === 'false') return false;
    const xfProto = (request.headers.get('x-forwarded-proto') || '').toLowerCase();
    if (xfProto === 'https') return true;
    const cfVisitor = request.headers.get('cf-visitor') || '';
    if (cfVisitor.includes('"https"')) return true;
    try {
      return new URL(request.url).protocol === 'https:';
    } catch {
      return false;
    }
  };

  const extraOrigins = (process.env.AKHLAK_CORS_ORIGIN || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  const allowedOrigins = new Set([
    'http://localhost:4325',
    'http://127.0.0.1:4325',
    'http://localhost:4200',
    'http://127.0.0.1:4200',
    'https://akhlak.hicgroup.or.id',
    'http://akhlak.hicgroup.or.id',
    ...extraOrigins,
  ]);

  const requireUser = (request: Request): AkhlakUser | null =>
    resolveSessionUser(db, request.headers.get('cookie'));

  const api = new Elysia({ prefix: '/api/akhlak' })
    .get('/health', () => ({ ok: true, service: 'hic-rapor-akhlak' }))

    .post('/auth/login', async ({ request, body, set }) => {
      const payload = (body ?? {}) as { username?: string; password?: string };
      const username = String(payload.username ?? '').trim().toLowerCase();
      const password = String(payload.password ?? '');
      if (!username || !password) {
        set.status = 400;
        return { error: 'Username dan kata sandi wajib diisi.' };
      }

      const row = db.select().from(users).where(eq(users.username, username)).get();
      if (!row || !row.isActive) {
        set.status = 401;
        return { error: 'Username atau kata sandi tidak valid.' };
      }

      const valid = await Bun.password.verify(password, row.passwordHash);
      if (!valid) {
        set.status = 401;
        return { error: 'Username atau kata sandi tidak valid.' };
      }

      const session = createSession(db, row.id);
      set.headers['Set-Cookie'] = buildSessionCookieHeader(session.token, resolveCookieSecure(request));
      return { user: toSafeUser(row) };
    })

    .post('/auth/logout', ({ request, set }) => {
      const rawToken = parseCookieValue(request.headers.get('cookie'), SESSION_COOKIE_NAME);
      deleteSessionByToken(db, rawToken);
      set.headers['Set-Cookie'] = buildSessionCookieHeader(null, resolveCookieSecure(request));
      return { ok: true };
    })

    .get('/auth/me', ({ request, set }) => {
      const user = requireUser(request);
      if (!user) {
        set.status = 401;
        return { error: 'Sesi belum aktif. Silakan masuk terlebih dahulu.' };
      }
      return { user };
    })

    .patch('/auth/profile', ({ request, body, set }) => {
      const user = requireUser(request);
      if (!user) {
        set.status = 401;
        return { error: 'Sesi tidak ditemukan.' };
      }
      const payload = (body ?? {}) as { fullName?: string };
      const fullName = String(payload.fullName ?? '').trim();
      if (fullName.length < 2) {
        set.status = 400;
        return { error: 'Nama lengkap minimal 2 karakter.' };
      }
      db.update(users).set({ fullName }).where(eq(users.id, user.id)).run();
      const updated = db.select().from(users).where(eq(users.id, user.id)).get();
      return { user: updated ? toSafeUser(updated) : { ...user, fullName } };
    })

    .post('/auth/change-password', async ({ request, body, set }) => {
      const user = requireUser(request);
      if (!user) {
        set.status = 401;
        return { error: 'Sesi tidak ditemukan.' };
      }
      const payload = (body ?? {}) as { currentPassword?: string; newPassword?: string };
      const currentPassword = String(payload.currentPassword ?? '');
      const newPassword = String(payload.newPassword ?? '');
      if (newPassword.length < 6) {
        set.status = 400;
        return { error: 'Kata sandi baru minimal 6 karakter.' };
      }
      const row = db.select().from(users).where(eq(users.id, user.id)).get();
      if (!row) {
        set.status = 404;
        return { error: 'Akun tidak ditemukan.' };
      }
      const matches = await Bun.password.verify(currentPassword, row.passwordHash);
      if (!matches) {
        set.status = 400;
        return { error: 'Kata sandi saat ini tidak sesuai.' };
      }
      const passwordHash = await Bun.password.hash(newPassword, { algorithm: 'argon2id' });
      db.update(users).set({ passwordHash }).where(eq(users.id, user.id)).run();
      return { ok: true };
    })

    .get('/bootstrap', ({ request, set }) => {
      const user = requireUser(request);
      if (!user) {
        set.status = 401;
        return { error: 'Silakan masuk terlebih dahulu.' };
      }
      return buildBootstrap(db, user);
    })

    .put('/settings', ({ request, body, set }) => {
      const user = requireUser(request);
      if (!user) {
        set.status = 401;
        return { error: 'Sesi tidak ditemukan.' };
      }
      if (user.role !== 'admin') {
        set.status = 403;
        return { error: 'Hanya Kepala Sekolah atau Admin yang dapat mengubah data lembaga.' };
      }

      const payload = (body ?? {}) as Partial<AkhlakSettings>;
      const name = String(payload.name ?? '').trim();
      const headTitle = String(payload.headTitle ?? '').trim() || 'Kepala Sekolah';
      const headName = String(payload.headName ?? '').trim();
      const facilitatorLabel = String(payload.facilitatorLabel ?? '').trim() || 'Fasilitator';
      const logoUrl = String(payload.logoUrl ?? '').trim();
      const watermarkUrl = String(payload.watermarkUrl ?? '').trim();
      const city = String(payload.city ?? '').trim() || 'Gunungputri';

      if (!name || !headName) {
        set.status = 400;
        return { error: 'Nama lembaga dan nama kepala sekolah wajib diisi.' };
      }
      if (!isValidImageInput(logoUrl) || !isValidImageInput(watermarkUrl)) {
        set.status = 400;
        return { error: 'Format URL atau berkas gambar logo/watermark tidak valid.' };
      }

      const now = new Date().toISOString();
      db.insert(institutionSettings)
        .values({
          id: 1,
          name,
          headTitle,
          headName,
          facilitatorLabel,
          logoUrl,
          watermarkUrl,
          city,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: institutionSettings.id,
          set: {
            name,
            headTitle,
            headName,
            facilitatorLabel,
            logoUrl,
            watermarkUrl,
            city,
            updatedAt: now,
          },
        })
        .run();

      const updated = db.select().from(institutionSettings).where(eq(institutionSettings.id, 1)).get();
      return { settings: toSettings(updated) };
    })

    .post('/academic-years', ({ request, body, set }) => {
      const user = requireUser(request);
      if (!user) {
        set.status = 401;
        return { error: 'Sesi tidak ditemukan.' };
      }
      if (user.role !== 'admin') {
        set.status = 403;
        return { error: 'Hanya Admin yang dapat menambah tahun ajaran.' };
      }

      const payload = (body ?? {}) as Partial<AcademicYear>;
      const name = String(payload.name ?? '').trim();
      const sem1ReportDate = String(payload.sem1ReportDate ?? '').trim() || '20 Desember 2025';
      const sem2ReportDate = String(payload.sem2ReportDate ?? '').trim() || '20 Juni 2026';
      const activeSemester = payload.activeSemester === 2 ? 2 : 1;
      const isActive = Boolean(payload.isActive);

      if (!name) {
        set.status = 400;
        return { error: 'Nama tahun ajaran wajib diisi.' };
      }

      const id = `ay-${randomUUID().slice(0, 8)}`;
      db.transaction((tx) => {
        if (isActive) {
          tx.update(academicYears).set({ isActive: false }).run();
        }
        tx.insert(academicYears)
          .values({
            id,
            name,
            sem1ReportDate,
            sem2ReportDate,
            activeSemester,
            isActive,
          })
          .run();
      });

      const created = db.select().from(academicYears).where(eq(academicYears.id, id)).get();
      set.status = 201;
      return { academicYear: created ? toAcademicYear(created) : null };
    })

    .patch('/academic-years/:id', ({ request, params, body, set }) => {
      const user = requireUser(request);
      if (!user) {
        set.status = 401;
        return { error: 'Sesi tidak ditemukan.' };
      }
      if (user.role !== 'admin') {
        set.status = 403;
        return { error: 'Hanya Admin yang dapat mengubah tahun ajaran.' };
      }

      const existing = db.select().from(academicYears).where(eq(academicYears.id, params.id)).get();
      if (!existing) {
        set.status = 404;
        return { error: 'Tahun ajaran tidak ditemukan.' };
      }

      const payload = (body ?? {}) as Partial<AcademicYear>;
      const name = payload.name !== undefined ? String(payload.name).trim() : existing.name;
      const sem1ReportDate =
        payload.sem1ReportDate !== undefined
          ? String(payload.sem1ReportDate).trim()
          : existing.sem1ReportDate;
      const sem2ReportDate =
        payload.sem2ReportDate !== undefined
          ? String(payload.sem2ReportDate).trim()
          : existing.sem2ReportDate;
      const activeSemester =
        payload.activeSemester === 1 || payload.activeSemester === 2
          ? payload.activeSemester
          : existing.activeSemester;
      const isActive = payload.isActive !== undefined ? Boolean(payload.isActive) : existing.isActive;

      if (!name) {
        set.status = 400;
        return { error: 'Nama tahun ajaran tidak boleh kosong.' };
      }

      db.transaction((tx) => {
        if (isActive) {
          tx.update(academicYears).set({ isActive: false }).run();
        }
        tx.update(academicYears)
          .set({ name, sem1ReportDate, sem2ReportDate, activeSemester, isActive })
          .where(eq(academicYears.id, params.id))
          .run();
      });

      const updated = db.select().from(academicYears).where(eq(academicYears.id, params.id)).get();
      return { academicYear: updated ? toAcademicYear(updated) : null };
    })

    .post('/users', async ({ request, body, set }) => {
      const user = requireUser(request);
      if (!user) {
        set.status = 401;
        return { error: 'Sesi tidak ditemukan.' };
      }
      if (user.role !== 'admin') {
        set.status = 403;
        return { error: 'Hanya Admin yang dapat menambah akun guru atau fasilitator.' };
      }

      const payload = (body ?? {}) as {
        username?: string;
        fullName?: string;
        password?: string;
        role?: UserRole;
      };
      const username = String(payload.username ?? '').trim().toLowerCase();
      const fullName = String(payload.fullName ?? '').trim();
      const password = String(payload.password ?? '');
      const role = payload.role ?? 'guru';

      if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
        set.status = 400;
        return { error: 'Username harus 3 sampai 32 karakter (huruf kecil, angka, titik, atau strip).' };
      }
      if (fullName.length < 2) {
        set.status = 400;
        return { error: 'Nama lengkap minimal 2 karakter.' };
      }
      if (password.length < 6) {
        set.status = 400;
        return { error: 'Kata sandi minimal 6 karakter.' };
      }
      if (!VALID_ROLES.has(role)) {
        set.status = 400;
        return { error: 'Peran akun tidak valid.' };
      }

      const duplicate = db.select().from(users).where(eq(users.username, username)).get();
      if (duplicate) {
        set.status = 409;
        return { error: 'Username sudah terdaftar. Gunakan username lain.' };
      }

      const id = `usr-${randomUUID().slice(0, 8)}`;
      const passwordHash = await Bun.password.hash(password, { algorithm: 'argon2id' });
      db.insert(users)
        .values({
          id,
          username,
          passwordHash,
          fullName,
          role,
          isActive: true,
          createdAt: new Date().toISOString(),
        })
        .run();

      const created = db.select().from(users).where(eq(users.id, id)).get();
      set.status = 201;
      return { user: created ? toSafeUser(created) : null };
    })

    .patch('/users/:id', async ({ request, params, body, set }) => {
      const user = requireUser(request);
      if (!user) {
        set.status = 401;
        return { error: 'Sesi tidak ditemukan.' };
      }
      if (user.role !== 'admin') {
        set.status = 403;
        return { error: 'Hanya Admin yang dapat mengubah akun pengguna.' };
      }

      const target = db.select().from(users).where(eq(users.id, params.id)).get();
      if (!target) {
        set.status = 404;
        return { error: 'Akun pengguna tidak ditemukan.' };
      }

      const payload = (body ?? {}) as {
        fullName?: string;
        role?: UserRole;
        isActive?: boolean;
        password?: string;
      };

      const fullName =
        payload.fullName !== undefined ? String(payload.fullName).trim() : target.fullName;
      const role = payload.role !== undefined ? payload.role : target.role;
      const isActive = payload.isActive !== undefined ? Boolean(payload.isActive) : target.isActive;
      const newPassword = payload.password !== undefined ? String(payload.password) : '';

      if (fullName.length < 2) {
        set.status = 400;
        return { error: 'Nama lengkap minimal 2 karakter.' };
      }
      if (!VALID_ROLES.has(role)) {
        set.status = 400;
        return { error: 'Peran akun tidak valid.' };
      }
      if (target.id === user.id && !isActive) {
        set.status = 400;
        return { error: 'Tidak dapat menonaktifkan akun Anda sendiri.' };
      }
      if (target.id === user.id && role !== 'admin') {
        set.status = 400;
        return { error: 'Tidak dapat menurunkan peran akun Admin Anda sendiri.' };
      }
      if (newPassword && newPassword.length < 6) {
        set.status = 400;
        return { error: 'Kata sandi baru minimal 6 karakter.' };
      }

      const updateData: Partial<typeof users.$inferInsert> = {
        fullName,
        role,
        isActive,
      };
      if (newPassword) {
        updateData.passwordHash = await Bun.password.hash(newPassword, { algorithm: 'argon2id' });
      }

      db.update(users).set(updateData).where(eq(users.id, params.id)).run();
      const updated = db.select().from(users).where(eq(users.id, params.id)).get();
      return { user: updated ? toSafeUser(updated) : null };
    })

    .post('/classes', ({ request, body, set }) => {
      const user = requireUser(request);
      if (!user) {
        set.status = 401;
        return { error: 'Sesi tidak ditemukan.' };
      }
      if (user.role !== 'admin') {
        set.status = 403;
        return { error: 'Hanya Admin yang dapat menambah kelas.' };
      }

      const payload = (body ?? {}) as Partial<AkhlakClass>;
      const name = String(payload.name ?? '').trim();
      const gradeBand = payload.gradeBand as GradeBand;
      const academicYearId = String(payload.academicYearId ?? '').trim();
      const facilitator1Id = String(payload.facilitator1Id ?? '').trim();
      let facilitator2Id = payload.facilitator2Id ? String(payload.facilitator2Id).trim() : null;

      if (!name) {
        set.status = 400;
        return { error: 'Nama kelas wajib diisi.' };
      }
      if (!VALID_GRADE_BANDS.has(gradeBand)) {
        set.status = 400;
        return { error: 'Jenjang kelas harus 1-2, 3-4, atau 5-6.' };
      }
      const yearRow = db.select().from(academicYears).where(eq(academicYears.id, academicYearId)).get();
      if (!yearRow) {
        set.status = 400;
        return { error: 'Tahun ajaran tidak ditemukan.' };
      }
      const fac1 = db.select().from(users).where(eq(users.id, facilitator1Id)).get();
      if (!fac1) {
        set.status = 400;
        return { error: 'Fasilitator 1 tidak ditemukan.' };
      }
      if (facilitator2Id) {
        if (facilitator2Id === facilitator1Id) {
          facilitator2Id = null;
        } else {
          const fac2 = db.select().from(users).where(eq(users.id, facilitator2Id)).get();
          if (!fac2) {
            set.status = 400;
            return { error: 'Fasilitator 2 tidak ditemukan.' };
          }
        }
      }

      const id = `cls-${randomUUID().slice(0, 8)}`;
      db.insert(classes)
        .values({
          id,
          name,
          gradeBand,
          academicYearId,
          facilitator1Id,
          facilitator2Id,
          createdAt: new Date().toISOString(),
        })
        .run();

      const created = db.select().from(classes).where(eq(classes.id, id)).get();
      set.status = 201;
      return { classItem: created ? toClass(created) : null };
    })

    .patch('/classes/:id', ({ request, params, body, set }) => {
      const user = requireUser(request);
      if (!user) {
        set.status = 401;
        return { error: 'Sesi tidak ditemukan.' };
      }
      if (user.role !== 'admin') {
        set.status = 403;
        return { error: 'Hanya Admin yang dapat mengubah kelas.' };
      }

      const existing = db.select().from(classes).where(eq(classes.id, params.id)).get();
      if (!existing) {
        set.status = 404;
        return { error: 'Kelas tidak ditemukan.' };
      }

      const payload = (body ?? {}) as Partial<AkhlakClass>;
      const name = payload.name !== undefined ? String(payload.name).trim() : existing.name;
      const gradeBand = (payload.gradeBand ?? existing.gradeBand) as GradeBand;
      const academicYearId = payload.academicYearId ?? existing.academicYearId;
      const facilitator1Id = payload.facilitator1Id ?? existing.facilitator1Id;
      let facilitator2Id =
        payload.facilitator2Id !== undefined
          ? payload.facilitator2Id
            ? String(payload.facilitator2Id).trim()
            : null
          : existing.facilitator2Id;

      if (!name) {
        set.status = 400;
        return { error: 'Nama kelas tidak boleh kosong.' };
      }
      if (!VALID_GRADE_BANDS.has(gradeBand)) {
        set.status = 400;
        return { error: 'Jenjang kelas tidak valid.' };
      }
      const fac1 = db.select().from(users).where(eq(users.id, facilitator1Id)).get();
      if (!fac1) {
        set.status = 400;
        return { error: 'Fasilitator 1 tidak ditemukan.' };
      }
      if (facilitator2Id) {
        if (facilitator2Id === facilitator1Id) {
          facilitator2Id = null;
        } else {
          const fac2 = db.select().from(users).where(eq(users.id, facilitator2Id)).get();
          if (!fac2) {
            set.status = 400;
            return { error: 'Fasilitator 2 tidak ditemukan.' };
          }
        }
      }

      db.update(classes)
        .set({ name, gradeBand, academicYearId, facilitator1Id, facilitator2Id })
        .where(eq(classes.id, params.id))
        .run();

      const updated = db.select().from(classes).where(eq(classes.id, params.id)).get();
      return { classItem: updated ? toClass(updated) : null };
    })

    .delete('/classes/:id', ({ request, params, set }) => {
      const user = requireUser(request);
      if (!user) {
        set.status = 401;
        return { error: 'Sesi tidak ditemukan.' };
      }
      if (user.role !== 'admin') {
        set.status = 403;
        return { error: 'Hanya Admin yang dapat menghapus kelas.' };
      }

      const existing = db.select().from(classes).where(eq(classes.id, params.id)).get();
      if (!existing) {
        set.status = 404;
        return { error: 'Kelas tidak ditemukan.' };
      }

      const studentCount =
        db.select({ n: count() }).from(students).where(eq(students.classId, params.id)).get()?.n ?? 0;
      if (studentCount > 0) {
        set.status = 409;
        return {
          error: `Kelas masih berisi ${studentCount} siswa. Pindahkan atau hapus siswa terlebih dahulu.`,
        };
      }

      db.delete(classes).where(eq(classes.id, params.id)).run();
      return { ok: true };
    })

    .post('/students', ({ request, body, set }) => {
      const user = requireUser(request);
      if (!user) {
        set.status = 401;
        return { error: 'Sesi tidak ditemukan.' };
      }

      const payload = (body ?? {}) as Partial<AkhlakStudent>;
      const nis = String(payload.nis ?? '').trim();
      const fullName = String(payload.fullName ?? '').trim();
      const classId = String(payload.classId ?? '').trim();
      const status = payload.status === 'inactive' ? 'inactive' : 'active';

      if (!nis || !fullName || !classId) {
        set.status = 400;
        return { error: 'NIS, nama lengkap siswa, dan kelas wajib diisi.' };
      }

      const cls = db.select().from(classes).where(eq(classes.id, classId)).get();
      if (!cls) {
        set.status = 400;
        return { error: 'Kelas tidak ditemukan.' };
      }
      if (!isUserAssignedToClass(user, cls)) {
        set.status = 403;
        return { error: 'Anda tidak memiliki akses untuk menambah siswa di kelas ini.' };
      }

      const duplicate = db.select().from(students).where(eq(students.nis, nis)).get();
      if (duplicate) {
        set.status = 409;
        return { error: `Nomor induk ${nis} sudah terdaftar.` };
      }

      const id = `stu-${randomUUID().slice(0, 8)}`;
      db.insert(students)
        .values({
          id,
          nis,
          fullName,
          classId,
          status,
          createdAt: new Date().toISOString(),
        })
        .run();

      const created = db.select().from(students).where(eq(students.id, id)).get();
      set.status = 201;
      return { student: created ? toStudent(created) : null };
    })

    .patch('/students/:id', ({ request, params, body, set }) => {
      const user = requireUser(request);
      if (!user) {
        set.status = 401;
        return { error: 'Sesi tidak ditemukan.' };
      }

      const existing = db.select().from(students).where(eq(students.id, params.id)).get();
      if (!existing) {
        set.status = 404;
        return { error: 'Data siswa tidak ditemukan.' };
      }

      const currentClass = db.select().from(classes).where(eq(classes.id, existing.classId)).get();
      if (!currentClass || !isUserAssignedToClass(user, currentClass)) {
        set.status = 403;
        return { error: 'Anda tidak memiliki akses mengubah siswa di kelas ini.' };
      }

      const payload = (body ?? {}) as Partial<AkhlakStudent>;
      const nis = payload.nis !== undefined ? String(payload.nis).trim() : existing.nis;
      const fullName =
        payload.fullName !== undefined ? String(payload.fullName).trim() : existing.fullName;
      const classId = payload.classId !== undefined ? String(payload.classId).trim() : existing.classId;
      const status = payload.status === 'inactive' ? 'inactive' : payload.status === 'active' ? 'active' : existing.status;

      if (!nis || !fullName) {
        set.status = 400;
        return { error: 'NIS dan nama lengkap siswa tidak boleh kosong.' };
      }

      if (classId !== existing.classId) {
        const targetClass = db.select().from(classes).where(eq(classes.id, classId)).get();
        if (!targetClass) {
          set.status = 400;
          return { error: 'Kelas tujuan tidak ditemukan.' };
        }
        if (!isUserAssignedToClass(user, targetClass)) {
          set.status = 403;
          return { error: 'Anda tidak memiliki akses memindahkan siswa ke kelas tersebut.' };
        }
      }

      if (nis !== existing.nis) {
        const duplicate = db.select().from(students).where(eq(students.nis, nis)).get();
        if (duplicate) {
          set.status = 409;
          return { error: `Nomor induk ${nis} sudah digunakan siswa lain.` };
        }
      }

      db.update(students).set({ nis, fullName, classId, status }).where(eq(students.id, params.id)).run();
      const updated = db.select().from(students).where(eq(students.id, params.id)).get();
      return { student: updated ? toStudent(updated) : null };
    })

    .delete('/students/:id', ({ request, params, set }) => {
      const user = requireUser(request);
      if (!user) {
        set.status = 401;
        return { error: 'Sesi tidak ditemukan.' };
      }

      const existing = db.select().from(students).where(eq(students.id, params.id)).get();
      if (!existing) {
        set.status = 404;
        return { error: 'Siswa tidak ditemukan.' };
      }

      const cls = db.select().from(classes).where(eq(classes.id, existing.classId)).get();
      if (!cls || !isUserAssignedToClass(user, cls)) {
        set.status = 403;
        return { error: 'Anda tidak memiliki akses menghapus siswa di kelas ini.' };
      }

      db.delete(students).where(eq(students.id, params.id)).run();
      return { ok: true };
    })

    .post('/students/import', ({ request, body, set }) => {
      const user = requireUser(request);
      if (!user) {
        set.status = 401;
        return { error: 'Sesi tidak ditemukan.' };
      }

      const payload = (body ?? {}) as {
        classId?: string;
        rows?: { nis?: string; fullName?: string }[];
      };
      const classId = String(payload.classId ?? '').trim();
      const rows = Array.isArray(payload.rows) ? payload.rows : [];

      if (!classId || rows.length === 0) {
        set.status = 400;
        return { error: 'Kelas tujuan dan daftar siswa wajib diisi.' };
      }

      const cls = db.select().from(classes).where(eq(classes.id, classId)).get();
      if (!cls) {
        set.status = 400;
        return { error: 'Kelas tujuan tidak ditemukan.' };
      }
      if (!isUserAssignedToClass(user, cls)) {
        set.status = 403;
        return { error: 'Anda tidak memiliki akses impor siswa ke kelas ini.' };
      }

      let created = 0;
      let updated = 0;
      let skipped = 0;
      const now = new Date().toISOString();

      db.transaction((tx) => {
        for (const item of rows) {
          const nis = String(item.nis ?? '').trim();
          const fullName = String(item.fullName ?? '').trim();
          if (!nis || !fullName) {
            skipped += 1;
            continue;
          }
          const existing = tx.select().from(students).where(eq(students.nis, nis)).get();
          if (existing) {
            if (existing.classId === classId || user.role === 'admin') {
              tx.update(students)
                .set({ fullName, classId, status: 'active' })
                .where(eq(students.id, existing.id))
                .run();
              updated += 1;
            } else {
              skipped += 1;
            }
          } else {
            tx.insert(students)
              .values({
                id: `stu-${randomUUID().slice(0, 8)}`,
                nis,
                fullName,
                classId,
                status: 'active',
                createdAt: now,
              })
              .run();
            created += 1;
          }
        }
      });

      return { ok: true, created, updated, skipped };
    })

    .post('/noble-values', ({ request, body, set }) => {
      const user = requireUser(request);
      if (!user) {
        set.status = 401;
        return { error: 'Sesi tidak ditemukan.' };
      }
      if (user.role !== 'admin') {
        set.status = 403;
        return { error: 'Hanya Admin yang dapat mengelola Nilai Mulia.' };
      }

      const payload = (body ?? {}) as Partial<NobleValue>;
      const title = String(payload.title ?? '').trim();
      if (!title) {
        set.status = 400;
        return { error: 'Nama Nilai Mulia wajib diisi.' };
      }

      const existingCount = db.select({ n: count() }).from(nobleValues).get()?.n ?? 0;
      const sortOrder =
        typeof payload.sortOrder === 'number' && Number.isFinite(payload.sortOrder)
          ? payload.sortOrder
          : existingCount + 1;
      const baseCode = payload.code ? slugifyCode(String(payload.code)) : slugifyCode(title);
      const dup = db.select().from(nobleValues).where(eq(nobleValues.code, baseCode)).get();
      const code = dup ? `${baseCode}-${randomUUID().slice(0, 4)}` : baseCode;
      const id = `nv-${randomUUID().slice(0, 8)}`;

      db.insert(nobleValues)
        .values({
          id,
          code,
          title,
          sortOrder,
          isActive: payload.isActive ?? true,
        })
        .run();

      const created = db.select().from(nobleValues).where(eq(nobleValues.id, id)).get();
      set.status = 201;
      return { nobleValue: created ? toNobleValue(created) : null };
    })

    .patch('/noble-values/:id', ({ request, params, body, set }) => {
      const user = requireUser(request);
      if (!user) {
        set.status = 401;
        return { error: 'Sesi tidak ditemukan.' };
      }
      if (user.role !== 'admin') {
        set.status = 403;
        return { error: 'Hanya Admin yang dapat mengubah Nilai Mulia.' };
      }

      const existing = db.select().from(nobleValues).where(eq(nobleValues.id, params.id)).get();
      if (!existing) {
        set.status = 404;
        return { error: 'Nilai Mulia tidak ditemukan.' };
      }

      const payload = (body ?? {}) as Partial<NobleValue>;
      const title = payload.title !== undefined ? String(payload.title).trim() : existing.title;
      const sortOrder =
        typeof payload.sortOrder === 'number' && Number.isFinite(payload.sortOrder)
          ? payload.sortOrder
          : existing.sortOrder;
      const isActive = payload.isActive !== undefined ? Boolean(payload.isActive) : existing.isActive;

      if (!title) {
        set.status = 400;
        return { error: 'Nama Nilai Mulia tidak boleh kosong.' };
      }

      db.update(nobleValues)
        .set({ title, sortOrder, isActive })
        .where(eq(nobleValues.id, params.id))
        .run();

      const updated = db.select().from(nobleValues).where(eq(nobleValues.id, params.id)).get();
      return { nobleValue: updated ? toNobleValue(updated) : null };
    })

    .delete('/noble-values/:id', ({ request, params, set }) => {
      const user = requireUser(request);
      if (!user) {
        set.status = 401;
        return { error: 'Sesi tidak ditemukan.' };
      }
      if (user.role !== 'admin') {
        set.status = 403;
        return { error: 'Hanya Admin yang dapat menghapus Nilai Mulia.' };
      }

      const existing = db.select().from(nobleValues).where(eq(nobleValues.id, params.id)).get();
      if (!existing) {
        set.status = 404;
        return { error: 'Nilai Mulia tidak ditemukan.' };
      }

      db.delete(nobleValues).where(eq(nobleValues.id, params.id)).run();
      return { ok: true };
    })

    .post('/aspects', ({ request, body, set }) => {
      const user = requireUser(request);
      if (!user) {
        set.status = 401;
        return { error: 'Sesi tidak ditemukan.' };
      }
      if (user.role !== 'admin') {
        set.status = 403;
        return { error: 'Hanya Admin yang dapat menambah aspek indikator.' };
      }

      const payload = (body ?? {}) as Partial<ValueAspect>;
      const nobleValueId = String(payload.nobleValueId ?? '').trim();
      const text = String(payload.text ?? '').trim();
      const applies12 = payload.applies12 !== undefined ? Boolean(payload.applies12) : true;
      const applies34 = payload.applies34 !== undefined ? Boolean(payload.applies34) : true;
      const applies56 = payload.applies56 !== undefined ? Boolean(payload.applies56) : true;

      if (!nobleValueId || !text) {
        set.status = 400;
        return { error: 'Nilai Mulia dan teks aspek indikator wajib diisi.' };
      }
      if (!applies12 && !applies34 && !applies56) {
        set.status = 400;
        return { error: 'Pilih minimal satu jenjang kelas yang berlaku untuk aspek ini.' };
      }

      const nv = db.select().from(nobleValues).where(eq(nobleValues.id, nobleValueId)).get();
      if (!nv) {
        set.status = 400;
        return { error: 'Nilai Mulia induk tidak ditemukan.' };
      }

      const existingCount =
        db
          .select({ n: count() })
          .from(valueAspects)
          .where(eq(valueAspects.nobleValueId, nobleValueId))
          .get()?.n ?? 0;
      const sortOrder =
        typeof payload.sortOrder === 'number' && Number.isFinite(payload.sortOrder)
          ? payload.sortOrder
          : existingCount + 1;

      const id = `asp-${randomUUID().slice(0, 8)}`;
      db.insert(valueAspects)
        .values({
          id,
          nobleValueId,
          text,
          applies12,
          applies34,
          applies56,
          sortOrder,
          isActive: payload.isActive ?? true,
        })
        .run();

      const created = db.select().from(valueAspects).where(eq(valueAspects.id, id)).get();
      set.status = 201;
      return { aspect: created ? toAspect(created) : null };
    })

    .patch('/aspects/:id', ({ request, params, body, set }) => {
      const user = requireUser(request);
      if (!user) {
        set.status = 401;
        return { error: 'Sesi tidak ditemukan.' };
      }
      if (user.role !== 'admin') {
        set.status = 403;
        return { error: 'Hanya Admin yang dapat mengubah aspek indikator.' };
      }

      const existing = db.select().from(valueAspects).where(eq(valueAspects.id, params.id)).get();
      if (!existing) {
        set.status = 404;
        return { error: 'Aspek indikator tidak ditemukan.' };
      }

      const payload = (body ?? {}) as Partial<ValueAspect>;
      const text = payload.text !== undefined ? String(payload.text).trim() : existing.text;
      const applies12 = payload.applies12 !== undefined ? Boolean(payload.applies12) : existing.applies12;
      const applies34 = payload.applies34 !== undefined ? Boolean(payload.applies34) : existing.applies34;
      const applies56 = payload.applies56 !== undefined ? Boolean(payload.applies56) : existing.applies56;
      const sortOrder =
        typeof payload.sortOrder === 'number' && Number.isFinite(payload.sortOrder)
          ? payload.sortOrder
          : existing.sortOrder;
      const isActive = payload.isActive !== undefined ? Boolean(payload.isActive) : existing.isActive;

      if (!text) {
        set.status = 400;
        return { error: 'Teks aspek indikator tidak boleh kosong.' };
      }
      if (!applies12 && !applies34 && !applies56) {
        set.status = 400;
        return { error: 'Pilih minimal satu jenjang kelas untuk aspek ini.' };
      }

      db.update(valueAspects)
        .set({ text, applies12, applies34, applies56, sortOrder, isActive })
        .where(eq(valueAspects.id, params.id))
        .run();

      const updated = db.select().from(valueAspects).where(eq(valueAspects.id, params.id)).get();
      return { aspect: updated ? toAspect(updated) : null };
    })

    .delete('/aspects/:id', ({ request, params, set }) => {
      const user = requireUser(request);
      if (!user) {
        set.status = 401;
        return { error: 'Sesi tidak ditemukan.' };
      }
      if (user.role !== 'admin') {
        set.status = 403;
        return { error: 'Hanya Admin yang dapat menghapus aspek indikator.' };
      }

      const existing = db.select().from(valueAspects).where(eq(valueAspects.id, params.id)).get();
      if (!existing) {
        set.status = 404;
        return { error: 'Aspek indikator tidak ditemukan.' };
      }

      db.delete(valueAspects).where(eq(valueAspects.id, params.id)).run();
      return { ok: true };
    })

    .put('/scores/batch', ({ request, body, set }) => {
      const user = requireUser(request);
      if (!user) {
        set.status = 401;
        return { error: 'Sesi tidak ditemukan.' };
      }

      const payload = (body ?? {}) as {
        entries?: {
          studentId?: string;
          academicYearId?: string;
          aspectId?: string;
          monthIndex?: number;
          score?: number | null;
        }[];
      };
      const entries = Array.isArray(payload.entries) ? payload.entries : [];
      if (entries.length === 0) {
        return { ok: true, saved: 0, deleted: 0 };
      }

      const studentMap = new Map(db.select().from(students).all().map((s) => [s.id, s]));
      const classMap = new Map(db.select().from(classes).all().map((c) => [c.id, c]));
      const yearSet = new Set(db.select().from(academicYears).all().map((y) => y.id));
      const aspectSet = new Set(db.select().from(valueAspects).all().map((a) => a.id));

      for (const item of entries) {
        const stu = studentMap.get(String(item.studentId ?? ''));
        if (!stu) {
          set.status = 400;
          return { error: 'Siswa pada daftar penilaian tidak ditemukan.' };
        }
        const cls = classMap.get(stu.classId);
        if (!cls || !isUserAssignedToClass(user, cls)) {
          set.status = 403;
          return { error: 'Anda tidak memiliki akses menilai siswa di luar kelas ampuan.' };
        }
        if (!yearSet.has(String(item.academicYearId ?? ''))) {
          set.status = 400;
          return { error: 'Tahun ajaran tidak valid.' };
        }
        if (!aspectSet.has(String(item.aspectId ?? ''))) {
          set.status = 400;
          return { error: 'Aspek indikator tidak ditemukan.' };
        }
        const month = Number(item.monthIndex);
        if (!Number.isInteger(month) || month < 1 || month > 12) {
          set.status = 400;
          return { error: 'Bulan penilaian harus antara 1 (Juli) sampai 12 (Juni).' };
        }
        if (item.score !== null && item.score !== undefined) {
          const val = Number(item.score);
          if (val !== 1 && val !== 2 && val !== 3) {
            set.status = 400;
            return { error: 'Skor penilaian harus 1, 2, 3, atau kosong.' };
          }
        }
      }

      const now = new Date().toISOString();
      let saved = 0;
      let deleted = 0;

      db.transaction((tx) => {
        for (const item of entries) {
          const studentId = String(item.studentId);
          const academicYearId = String(item.academicYearId);
          const aspectId = String(item.aspectId);
          const monthIndex = Number(item.monthIndex);
          if (item.score === null || item.score === undefined) {
            tx.delete(monthlyScores)
              .where(
                and(
                  eq(monthlyScores.studentId, studentId),
                  eq(monthlyScores.academicYearId, academicYearId),
                  eq(monthlyScores.aspectId, aspectId),
                  eq(monthlyScores.monthIndex, monthIndex),
                ),
              )
              .run();
            deleted += 1;
          } else {
            const score = Number(item.score);
            tx.insert(monthlyScores)
              .values({
                id: `ms-${randomUUID().slice(0, 10)}`,
                studentId,
                academicYearId,
                aspectId,
                monthIndex,
                score,
                updatedBy: user.id,
                updatedAt: now,
              })
              .onConflictDoUpdate({
                target: [
                  monthlyScores.studentId,
                  monthlyScores.academicYearId,
                  monthlyScores.aspectId,
                  monthlyScores.monthIndex,
                ],
                set: {
                  score,
                  updatedBy: user.id,
                  updatedAt: now,
                },
              })
              .run();
            saved += 1;
          }
        }
      });

      return { ok: true, saved, deleted };
    })

    .get('/backup', ({ request, set }) => {
      const user = requireUser(request);
      if (!user) {
        set.status = 401;
        return { error: 'Sesi tidak ditemukan.' };
      }
      if (user.role !== 'admin') {
        set.status = 403;
        return { error: 'Hanya Admin yang dapat mengunduh cadangan penuh.' };
      }

      const data = buildBootstrap(db, user);
      return {
        exportedAt: new Date().toISOString(),
        schemaVersion: 1,
        application: 'hic-rapor-akhlak',
        data,
      };
    });

  const app = new Elysia()
    .use(
      cors({
        origin: (request) => {
          const origin = request.headers.get('origin');
          if (!origin) return true;
          return allowedOrigins.has(origin);
        },
        credentials: true,
        allowedHeaders: ['Content-Type', 'Authorization'],
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      }),
    )
    .use(api);

  if (options.staticDir) {
    const staticRoot = resolve(options.staticDir);
    if (existsSync(staticRoot)) {
      const indexFilePath = resolve(staticRoot, 'index.html');
      app.get('/*', ({ request, set }) => {
        const url = new URL(request.url);
        if (url.pathname.startsWith('/api/akhlak')) {
          set.status = 404;
          return { error: 'Endpoint API tidak ditemukan.' };
        }

        const relPath = url.pathname === '/' ? 'index.html' : url.pathname.replace(/^\/+/, '');
        const candidate = resolve(staticRoot, relPath);
        const insideRoot = candidate === staticRoot || candidate.startsWith(`${staticRoot}${sep}`);

        if (insideRoot && existsSync(candidate) && statSync(candidate).isFile()) {
          const headers: Record<string, string> = {
            'Content-Type': getContentType(candidate),
          };
          if (url.pathname.startsWith('/assets/')) {
            headers['Cache-Control'] = 'public, max-age=31536000, immutable';
          } else {
            headers['Cache-Control'] = 'no-cache';
          }
          return new Response(Bun.file(candidate), { headers });
        }

        if (existsSync(indexFilePath)) {
          return new Response(Bun.file(indexFilePath), {
            headers: {
              'Content-Type': 'text/html; charset=utf-8',
              'Cache-Control': 'no-cache',
            },
          });
        }

        set.status = 404;
        return 'Not Found';
      });
    }
  }

  return app;
}
