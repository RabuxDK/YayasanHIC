import { Elysia, t } from 'elysia';
import { cors } from '@elysiajs/cors';
import { and, asc, desc, eq, inArray, ne } from 'drizzle-orm';
import { randomBytes } from 'node:crypto';
import type { AppDb } from './db/client';
import { dailyRoutes } from './daily/routes';
import type { Generator } from './daily/generate';
import {
  academicTerms,
  classes,
  institutionSettings,
  reportCardScores,
  reportCards,
  sessions,
  students,
  subjects,
  users,
} from './db/schema';
import {
  SESSION_COOKIE_NAME,
  buildSessionCookieHeader,
  createSession,
  deleteSessionByToken,
  hashToken,
  parseCookieValue,
  resolveSessionUser,
  toSafeUser,
  type SafeUser,
} from './lib/auth';
import {
  serializeClass,
  serializeReportCard,
  serializeSettings,
  serializeStudent,
  serializeSubject,
  serializeTerm,
} from './lib/serializers';

export interface CreateRapotAppOptions {
  db: AppDb;
  generate?: Generator;
  cookieSecure?: boolean;
  corsOrigins?: string[];
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${randomBytes(4).toString('hex')}`;
}

export function createRapotApp(options: CreateRapotAppOptions) {
  const { db, cookieSecure = false, corsOrigins = ['http://localhost:4321', 'http://127.0.0.1:4321', 'https://hicgroup.or.id'] } = options;

  function requireUser(request: Request, set: { status?: number | string }): SafeUser | null {
    const user = resolveSessionUser(db, request.headers.get('cookie'));
    if (!user) {
      set.status = 401;
      return null;
    }
    return user;
  }

  function requireAdmin(request: Request, set: { status?: number | string }): SafeUser | null {
    const user = requireUser(request, set);
    if (!user) return null;
    if (user.role !== 'admin') {
      set.status = 403;
      return null;
    }
    return user;
  }

  function teacherOwnsClass(user: SafeUser, classId: string): boolean {
    if (user.role === 'admin') return true;
    const cls = db.select().from(classes).where(eq(classes.id, classId)).get();
    return Boolean(cls && cls.teacherId === user.id);
  }

  const app = new Elysia({ prefix: '/api/rapot' })
    .use(
      cors({
        origin: corsOrigins,
        credentials: true,
        allowedHeaders: ['Content-Type', 'Authorization'],
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      }),
    )
    .onError(({ code, error, set }) => {
      if (code === 'NOT_FOUND') {
        set.status = 404;
        return { message: 'Rute tidak ditemukan.' };
      }
      if (code === 'VALIDATION') {
        set.status = 400;
        return { message: 'Data permintaan tidak valid. Periksa kembali isian formulir.' };
      }
      const message = error instanceof Error ? error.message : 'Terjadi kesalahan pada server.';
      if (/UNIQUE constraint failed/i.test(message)) {
        set.status = 409;
        return { message: 'Data duplikat terdeteksi (NIS, username, atau kode sudah terdaftar).' };
      }
      set.status = 500;
      return { message };
    })

    .use(dailyRoutes(db, options.generate))

    // Health check
    .get('/health', () => ({
      ok: true,
      service: 'hic-rapot-api',
      db: 'sqlite',
      timestamp: new Date().toISOString(),
    }))

    // Auth
    .post(
      '/auth/login',
      async ({ body, set }) => {
        const cleanUsername = body.username.trim().toLowerCase();
        const row = db
          .select()
          .from(users)
          .where(eq(users.username, cleanUsername))
          .get();

        if (!row || !row.isActive) {
          set.status = 401;
          return { message: 'Username atau kata sandi tidak cocok. Periksa kembali dan coba lagi.' };
        }

        const valid = await Bun.password.verify(body.password, row.passwordHash);
        if (!valid) {
          set.status = 401;
          return { message: 'Username atau kata sandi tidak cocok. Periksa kembali dan coba lagi.' };
        }

        const session = createSession(db, row.id);
        set.headers['set-cookie'] = buildSessionCookieHeader(session.token, cookieSecure);
        return { user: toSafeUser(row) };
      },
      {
        body: t.Object({
          username: t.String({ minLength: 1 }),
          password: t.String({ minLength: 1 }),
        }),
      },
    )

    .post('/auth/logout', ({ request, set }) => {
      const token = parseCookieValue(request.headers.get('cookie'), SESSION_COOKIE_NAME);
      deleteSessionByToken(db, token);
      set.headers['set-cookie'] = buildSessionCookieHeader(null, cookieSecure);
      set.status = 204;
      return '';
    })

    .get('/auth/me', ({ request, set }) => {
      const user = requireUser(request, set);
      if (!user) return { message: 'Sesi masuk tidak ditemukan.' };
      return { user };
    })

    .patch(
      '/auth/profile',
      ({ body, request, set }) => {
        const user = requireUser(request, set);
        if (!user) return { message: 'Sesi masuk tidak ditemukan.' };

        const cleanName = body.fullName.trim();
        if (cleanName.length < 2) {
          set.status = 400;
          return { message: 'Nama lengkap minimal 2 karakter.' };
        }

        const current = db.select().from(users).where(eq(users.id, user.id)).get();
        if (!current) {
          set.status = 404;
          return { message: 'Akun pengguna tidak ditemukan.' };
        }

        db.update(users)
          .set({ fullName: cleanName })
          .where(eq(users.id, user.id))
          .run();

        const updated = db.select().from(users).where(eq(users.id, user.id)).get()!;
        return { user: toSafeUser(updated) };
      },
      {
        body: t.Object({
          fullName: t.String({ minLength: 2 }),
        }),
      },
    )

    .post(
      '/auth/change-password',
      async ({ body, request, set }) => {
        const user = requireUser(request, set);
        if (!user) return { message: 'Sesi masuk tidak ditemukan.' };

        const row = db.select().from(users).where(eq(users.id, user.id)).get();
        if (!row) {
          set.status = 404;
          return { message: 'Akun pengguna tidak ditemukan.' };
        }

        const currentOk = await Bun.password.verify(body.currentPassword, row.passwordHash);
        if (!currentOk) {
          set.status = 400;
          return { message: 'Kata sandi saat ini tidak cocok.' };
        }

        if (body.newPassword === body.currentPassword) {
          set.status = 400;
          return { message: 'Kata sandi baru tidak boleh sama dengan kata sandi saat ini.' };
        }

        const nextHash = await Bun.password.hash(body.newPassword, { algorithm: 'argon2id' });
        const rawToken = parseCookieValue(request.headers.get('cookie'), SESSION_COOKIE_NAME);
        const currentTokenHash = rawToken ? hashToken(rawToken) : null;

        db.transaction((tx) => {
          tx.update(users)
            .set({ passwordHash: nextHash })
            .where(eq(users.id, user.id))
            .run();

          if (currentTokenHash) {
            tx.delete(sessions)
              .where(
                and(eq(sessions.userId, user.id), ne(sessions.tokenHash, currentTokenHash)),
              )
              .run();
          }
        });

        return { ok: true, message: 'Kata sandi berhasil diperbarui.' };
      },
      {
        body: t.Object({
          currentPassword: t.String({ minLength: 1 }),
          newPassword: t.String({ minLength: 6 }),
        }),
      },
    )

    // Bootstrap payload
    .get('/bootstrap', ({ request, set }) => {
      const user = requireUser(request, set);
      if (!user) return { message: 'Sesi masuk tidak ditemukan.' };

      const settingsRow = db
        .select()
        .from(institutionSettings)
        .where(eq(institutionSettings.id, 1))
        .get();
      if (!settingsRow) {
        set.status = 500;
        return { message: 'Pengaturan lembaga belum diinisialisasi. Jalankan seed database.' };
      }

      const termRows = db
        .select()
        .from(academicTerms)
        .orderBy(desc(academicTerms.academicYear), desc(academicTerms.semester))
        .all();

      const userRows = db.select().from(users).orderBy(asc(users.fullName)).all();
      const subjectRows = db.select().from(subjects).orderBy(asc(subjects.sortOrder)).all();

      const allClassRows = db.select().from(classes).orderBy(asc(classes.name)).all();
      const scopedClassRows =
        user.role === 'admin'
          ? allClassRows
          : allClassRows.filter((c) => c.teacherId === user.id);
      const scopedClassIds = scopedClassRows.map((c) => c.id);

      const studentRows =
        user.role === 'admin'
          ? db.select().from(students).orderBy(asc(students.nis)).all()
          : scopedClassIds.length > 0
            ? db
                .select()
                .from(students)
                .where(inArray(students.classId, scopedClassIds))
                .orderBy(asc(students.nis))
                .all()
            : [];

      const studentIds = studentRows.map((s) => s.id);
      const reportRows =
        studentIds.length > 0
          ? db
              .select()
              .from(reportCards)
              .where(inArray(reportCards.studentId, studentIds))
              .all()
          : [];

      const reportIds = reportRows.map((r) => r.id);
      const allScores =
        reportIds.length > 0
          ? db
              .select()
              .from(reportCardScores)
              .where(inArray(reportCardScores.reportCardId, reportIds))
              .all()
          : [];

      const scoresByReport = new Map<string, (typeof reportCardScores.$inferSelect)[]>();
      for (const score of allScores) {
        const list = scoresByReport.get(score.reportCardId) ?? [];
        list.push(score);
        scoresByReport.set(score.reportCardId, list);
      }

      return {
        user,
        settings: serializeSettings(settingsRow),
        terms: termRows.map(serializeTerm),
        users: userRows.map(toSafeUser),
        classes: scopedClassRows.map(serializeClass),
        students: studentRows.map(serializeStudent),
        subjects: subjectRows.map(serializeSubject),
        reports: reportRows.map((row) =>
          serializeReportCard(row, scoresByReport.get(row.id) ?? []),
        ),
      };
    })

    // Upsert Report Card + Scores (atomic transaction)
    .put(
      '/reports/:studentId',
      ({ params, body, request, set }) => {
        const user = requireUser(request, set);
        if (!user) return { message: 'Sesi masuk tidak ditemukan.' };

        const student = db
          .select()
          .from(students)
          .where(eq(students.id, params.studentId))
          .get();
        if (!student) {
          set.status = 404;
          return { message: 'Data santri tidak ditemukan.' };
        }
        if (!teacherOwnsClass(user, student.classId)) {
          set.status = 403;
          return { message: 'Anda tidak memiliki akses untuk menilai santri di kelas lain.' };
        }

        const validScores = body.scores.filter((s) => s.score !== null);
        const totalScore = validScores.reduce((acc, s) => acc + (s.score ?? 0), 0);
        const averageScore =
          validScores.length > 0
            ? Math.round((totalScore / validScores.length) * 10) / 10
            : 0;
        const now = new Date().toISOString();

        const saved = db.transaction((tx) => {
          const existing = tx
            .select()
            .from(reportCards)
            .where(
              and(
                eq(reportCards.studentId, params.studentId),
                eq(reportCards.termId, body.termId),
              ),
            )
            .get();

          const reportCardId = existing?.id || body.id || `rc-${params.studentId}-${body.termId}`;

          if (existing) {
            tx.update(reportCards)
              .set({
                status: body.status,
                spiritualRatingsJson: JSON.stringify(body.spiritualRatings),
                spiritualDesc: body.spiritualDesc,
                spiritualManual: body.spiritualManual,
                socialRatingsJson: JSON.stringify(body.socialRatings),
                socialDesc: body.socialDesc,
                socialManual: body.socialManual,
                tahsinCapaian: body.tahsinCapaian,
                tahsinHalAyat: body.tahsinHalAyat,
                tahsinPredicate: body.tahsinPredicate,
                tahfidzCapaian: body.tahfidzCapaian,
                tahfidzAyat: body.tahfidzAyat,
                tahfidzPredicate: body.tahfidzPredicate,
                teacherNote: body.teacherNote,
                sickDays: body.sickDays,
                permitDays: body.permitDays,
                absentDays: body.absentDays,
                totalScore,
                averageScore,
                teacherNameSnapshot: body.teacherNameSnapshot,
                headNameSnapshot: body.headNameSnapshot,
                updatedBy: user.id,
                updatedAt: now,
              })
              .where(eq(reportCards.id, reportCardId))
              .run();
          } else {
            tx.insert(reportCards)
              .values({
                id: reportCardId,
                studentId: params.studentId,
                termId: body.termId,
                status: body.status,
                spiritualRatingsJson: JSON.stringify(body.spiritualRatings),
                spiritualDesc: body.spiritualDesc,
                spiritualManual: body.spiritualManual,
                socialRatingsJson: JSON.stringify(body.socialRatings),
                socialDesc: body.socialDesc,
                socialManual: body.socialManual,
                tahsinCapaian: body.tahsinCapaian,
                tahsinHalAyat: body.tahsinHalAyat,
                tahsinPredicate: body.tahsinPredicate,
                tahfidzCapaian: body.tahfidzCapaian,
                tahfidzAyat: body.tahfidzAyat,
                tahfidzPredicate: body.tahfidzPredicate,
                teacherNote: body.teacherNote,
                sickDays: body.sickDays,
                permitDays: body.permitDays,
                absentDays: body.absentDays,
                totalScore,
                averageScore,
                teacherNameSnapshot: body.teacherNameSnapshot,
                headNameSnapshot: body.headNameSnapshot,
                updatedBy: user.id,
                updatedAt: now,
              })
              .run();
          }

          tx.delete(reportCardScores)
            .where(eq(reportCardScores.reportCardId, reportCardId))
            .run();

          if (body.scores.length > 0) {
            tx.insert(reportCardScores)
              .values(
                body.scores.map((item) => ({
                  id: `${reportCardId}-${item.subjectId}`,
                  reportCardId,
                  subjectId: item.subjectId,
                  subjectNameSnapshot: item.subjectName,
                  kkmSnapshot: item.kkm,
                  score: item.score,
                  predicate: item.predicate,
                  description: item.description,
                  isManualDesc: item.isManualDesc,
                  sortOrder: item.sortOrder,
                })),
              )
              .run();
          }

          const cardRow = tx
            .select()
            .from(reportCards)
            .where(eq(reportCards.id, reportCardId))
            .get()!;
          const scoreRows = tx
            .select()
            .from(reportCardScores)
            .where(eq(reportCardScores.reportCardId, reportCardId))
            .all();
          return serializeReportCard(cardRow, scoreRows);
        });

        return saved;
      },
      {
        body: t.Object({
          id: t.Optional(t.String()),
          studentId: t.String(),
          termId: t.String({ minLength: 1 }),
          status: t.Union([t.Literal('draft'), t.Literal('final')]),
          spiritualRatings: t.Record(t.String(), t.String()),
          spiritualDesc: t.String(),
          spiritualManual: t.Boolean(),
          socialRatings: t.Record(t.String(), t.String()),
          socialDesc: t.String(),
          socialManual: t.Boolean(),
          tahsinCapaian: t.String(),
          tahsinHalAyat: t.String(),
          tahsinPredicate: t.String(),
          tahfidzCapaian: t.String(),
          tahfidzAyat: t.String(),
          tahfidzPredicate: t.String(),
          scores: t.Array(
            t.Object({
              subjectId: t.String(),
              subjectName: t.String(),
              kkm: t.Number({ minimum: 1, maximum: 100 }),
              score: t.Union([t.Number({ minimum: 0, maximum: 100 }), t.Null()]),
              predicate: t.String(),
              description: t.String(),
              isManualDesc: t.Boolean(),
              sortOrder: t.Number(),
            }),
          ),
          teacherNote: t.String(),
          sickDays: t.Number({ minimum: 0 }),
          permitDays: t.Number({ minimum: 0 }),
          absentDays: t.Number({ minimum: 0 }),
          teacherNameSnapshot: t.String(),
          headNameSnapshot: t.String(),
          updatedAt: t.Optional(t.String()),
        }),
      },
    )

    // Students CRUD + Bulk CSV Import
    .post(
      '/students',
      ({ body, request, set }) => {
        const user = requireUser(request, set);
        if (!user) return { message: 'Sesi masuk tidak ditemukan.' };
        if (!teacherOwnsClass(user, body.classId)) {
          set.status = 403;
          return { message: 'Anda hanya dapat menambah santri pada kelas binaan Anda.' };
        }

        const existing = db
          .select()
          .from(students)
          .where(eq(students.nis, body.nis.trim()))
          .get();
        if (existing) {
          set.status = 409;
          return {
            message: `Nomor Induk ${body.nis.trim()} sudah terdaftar atas nama ${existing.fullName}.`,
          };
        }

        const created = {
          id: makeId('stu'),
          nis: body.nis.trim(),
          fullName: body.fullName.trim(),
          nickname:
            body.nickname.trim() || body.fullName.trim().split(/\s+/)[0] || body.fullName.trim(),
          classId: body.classId,
          defaultJilid: body.defaultJilid.trim(),
          status: body.status ?? ('active' as const),
          createdAt: new Date().toISOString(),
        };
        db.insert(students).values(created).run();
        set.status = 201;
        return serializeStudent(created);
      },
      {
        body: t.Object({
          nis: t.String({ minLength: 1 }),
          fullName: t.String({ minLength: 1 }),
          nickname: t.String(),
          classId: t.String({ minLength: 1 }),
          defaultJilid: t.String(),
          status: t.Optional(t.Union([t.Literal('active'), t.Literal('inactive')])),
        }),
      },
    )

    .patch(
      '/students/:id',
      ({ params, body, request, set }) => {
        const user = requireUser(request, set);
        if (!user) return { message: 'Sesi masuk tidak ditemukan.' };

        const current = db.select().from(students).where(eq(students.id, params.id)).get();
        if (!current) {
          set.status = 404;
          return { message: 'Data santri tidak ditemukan.' };
        }
        const nextClassId = body.classId ?? current.classId;
        if (!teacherOwnsClass(user, current.classId) || !teacherOwnsClass(user, nextClassId)) {
          set.status = 403;
          return { message: 'Anda tidak memiliki akses untuk mengubah santri kelas lain.' };
        }

        const nextNis = (body.nis ?? current.nis).trim();
        const dup = db.select().from(students).where(eq(students.nis, nextNis)).get();
        if (dup && dup.id !== params.id) {
          set.status = 409;
          return {
            message: `Nomor Induk ${nextNis} sudah terdaftar atas nama ${dup.fullName}.`,
          };
        }

        db.update(students)
          .set({
            nis: nextNis,
            fullName: (body.fullName ?? current.fullName).trim(),
            nickname: (body.nickname ?? current.nickname).trim(),
            classId: nextClassId,
            defaultJilid: (body.defaultJilid ?? current.defaultJilid).trim(),
            status: body.status ?? current.status,
          })
          .where(eq(students.id, params.id))
          .run();

        const updated = db.select().from(students).where(eq(students.id, params.id)).get()!;
        return serializeStudent(updated);
      },
      {
        body: t.Object({
          id: t.Optional(t.String()),
          nis: t.Optional(t.String({ minLength: 1 })),
          fullName: t.Optional(t.String({ minLength: 1 })),
          nickname: t.Optional(t.String()),
          classId: t.Optional(t.String({ minLength: 1 })),
          defaultJilid: t.Optional(t.String()),
          status: t.Optional(t.Union([t.Literal('active'), t.Literal('inactive')])),
        }),
      },
    )

    .delete('/students/:id', ({ params, request, set }) => {
      const admin = requireAdmin(request, set);
      if (!admin) {
        return { message: set.status === 403 ? 'Hanya admin yang dapat menghapus data santri.' : 'Sesi masuk tidak ditemukan.' };
      }
      db.delete(students).where(eq(students.id, params.id)).run();
      set.status = 204;
      return '';
    })

    .post(
      '/students/import',
      ({ body, request, set }) => {
        const user = requireUser(request, set);
        if (!user) return { message: 'Sesi masuk tidak ditemukan.' };

        for (const item of body.items) {
          if (!teacherOwnsClass(user, item.classId)) {
            set.status = 403;
            return { message: 'Terdapat baris impor yang mengarah ke kelas di luar binaan Anda.' };
          }
        }

        const now = new Date().toISOString();
        const createdList = db.transaction((tx) => {
          const existingNis = new Set(
            tx
              .select({ nis: students.nis })
              .from(students)
              .all()
              .map((r) => r.nis.trim()),
          );

          const inserted: (typeof students.$inferSelect)[] = [];
          for (const item of body.items) {
            const cleanNis = item.nis.trim();
            const cleanName = item.fullName.trim();
            if (!cleanNis || !cleanName || existingNis.has(cleanNis)) continue;

            const row = {
              id: makeId('stu'),
              nis: cleanNis,
              fullName: cleanName,
              nickname: cleanName.split(/\s+/)[0] || cleanName,
              classId: item.classId,
              defaultJilid: item.defaultJilid.trim(),
              status: 'active' as const,
              createdAt: now,
            };
            tx.insert(students).values(row).run();
            existingNis.add(cleanNis);
            inserted.push(row);
          }
          return inserted;
        });

        set.status = 201;
        return createdList.map(serializeStudent);
      },
      {
        body: t.Object({
          items: t.Array(
            t.Object({
              nis: t.String(),
              fullName: t.String(),
              classId: t.String({ minLength: 1 }),
              defaultJilid: t.String(),
            }),
          ),
        }),
      },
    )

    // Classes (Admin only)
    .post(
      '/classes',
      ({ body, request, set }) => {
        const admin = requireAdmin(request, set);
        if (!admin) {
          return { message: set.status === 403 ? 'Hanya admin yang dapat menambah kelas.' : 'Sesi masuk tidak ditemukan.' };
        }
        const row = {
          id: makeId('cls'),
          name: body.name.trim(),
          teacherId: body.teacherId,
          termId: body.termId,
          createdAt: new Date().toISOString(),
        };
        db.insert(classes).values(row).run();
        set.status = 201;
        return serializeClass(row);
      },
      {
        body: t.Object({
          name: t.String({ minLength: 1 }),
          teacherId: t.String({ minLength: 1 }),
          termId: t.String({ minLength: 1 }),
        }),
      },
    )

    .patch(
      '/classes/:id',
      ({ params, body, request, set }) => {
        const admin = requireAdmin(request, set);
        if (!admin) {
          return { message: set.status === 403 ? 'Hanya admin yang dapat mengubah kelas.' : 'Sesi masuk tidak ditemukan.' };
        }
        const current = db.select().from(classes).where(eq(classes.id, params.id)).get();
        if (!current) {
          set.status = 404;
          return { message: 'Data kelas tidak ditemukan.' };
        }
        db.update(classes)
          .set({
            name: (body.name ?? current.name).trim(),
            teacherId: body.teacherId ?? current.teacherId,
            termId: body.termId ?? current.termId,
          })
          .where(eq(classes.id, params.id))
          .run();
        const updated = db.select().from(classes).where(eq(classes.id, params.id)).get()!;
        return serializeClass(updated);
      },
      {
        body: t.Object({
          id: t.Optional(t.String()),
          name: t.Optional(t.String({ minLength: 1 })),
          teacherId: t.Optional(t.String({ minLength: 1 })),
          termId: t.Optional(t.String({ minLength: 1 })),
        }),
      },
    )

    .delete('/classes/:id', ({ params, request, set }) => {
      const admin = requireAdmin(request, set);
      if (!admin) {
        return {
          message:
            set.status === 403
              ? 'Hanya admin yang dapat menghapus kelas.'
              : 'Sesi masuk tidak ditemukan.',
        };
      }
      const current = db.select().from(classes).where(eq(classes.id, params.id)).get();
      if (!current) {
        set.status = 404;
        return { message: 'Data kelas tidak ditemukan.' };
      }
      const hasStudent = db
        .select({ id: students.id })
        .from(students)
        .where(eq(students.classId, params.id))
        .get();
      if (hasStudent) {
        set.status = 409;
        return {
          message:
            'Kelas ini masih memiliki santri. Pindahkan atau hapus santri terlebih dahulu sebelum menghapus kelas.',
        };
      }
      db.delete(classes).where(eq(classes.id, params.id)).run();
      set.status = 204;
      return '';
    })

    // Templates (Admin & Guru)
    .put(
      '/templates',
      ({ body, request, set }) => {
        const user = requireUser(request, set);
        if (!user) return { message: 'Sesi masuk tidak ditemukan.' };

        const now = new Date().toISOString();
        const result = db.transaction((tx) => {
          tx.update(institutionSettings)
            .set({
              spiritualTemplate: body.spiritualTemplate,
              socialTemplate: body.socialTemplate,
              defaultNoteTemplate: body.defaultNoteTemplate,
              subjectPatternTemplate: body.subjectPatternTemplate,
              updatedAt: now,
            })
            .where(eq(institutionSettings.id, 1))
            .run();

          for (const sub of body.subjects) {
            tx.update(subjects)
              .set({ competencyTemplate: sub.competencyTemplate })
              .where(eq(subjects.id, sub.id))
              .run();
          }

          const settingsRow = tx
            .select()
            .from(institutionSettings)
            .where(eq(institutionSettings.id, 1))
            .get()!;
          const subjectRows = tx
            .select()
            .from(subjects)
            .orderBy(asc(subjects.sortOrder))
            .all();

          return {
            settings: serializeSettings(settingsRow),
            subjects: subjectRows.map(serializeSubject),
          };
        });

        return result;
      },
      {
        body: t.Object({
          spiritualTemplate: t.String({ minLength: 1 }),
          socialTemplate: t.String({ minLength: 1 }),
          defaultNoteTemplate: t.String({ minLength: 1 }),
          subjectPatternTemplate: t.String({ minLength: 1 }),
          subjects: t.Array(
            t.Object({
              id: t.String({ minLength: 1 }),
              competencyTemplate: t.String({ minLength: 1 }),
            }),
          ),
        }),
      },
    )

    // Settings (Admin only)
    .put(
      '/settings',
      ({ body, request, set }) => {
        const admin = requireAdmin(request, set);
        if (!admin) {
          return { message: set.status === 403 ? 'Hanya admin yang dapat mengubah pengaturan kop.' : 'Sesi masuk tidak ditemukan.' };
        }

        const current = db
          .select()
          .from(institutionSettings)
          .where(eq(institutionSettings.id, 1))
          .get();

        const minA = Math.round(body.predicateMinA ?? current?.predicateMinA ?? 90);
        const minB = Math.round(body.predicateMinB ?? current?.predicateMinB ?? 80);
        const minC = Math.round(body.predicateMinC ?? current?.predicateMinC ?? 70);

        if (
          !Number.isFinite(minA) ||
          !Number.isFinite(minB) ||
          !Number.isFinite(minC) ||
          minC < 1 ||
          minA > 100 ||
          !(minC < minB && minB < minA)
        ) {
          set.status = 400;
          return {
            message:
              'Batas nilai predikat tidak valid. Pastikan urutan 1 <= batas C < batas B < batas A <= 100.',
          };
        }

        db.update(institutionSettings)
          .set({
            name: body.name.trim(),
            headTitle: body.headTitle.trim(),
            headName: body.headName.trim(),
            logoUrl: body.logoUrl.trim(),
            city: body.city.trim(),
            defaultNoteTemplate: body.defaultNoteTemplate,
            spiritualTemplate: body.spiritualTemplate,
            socialTemplate: body.socialTemplate,
            subjectPatternTemplate: body.subjectPatternTemplate,
            predicateMinA: minA,
            predicateMinB: minB,
            predicateMinC: minC,
            updatedAt: new Date().toISOString(),
          })
          .where(eq(institutionSettings.id, 1))
          .run();

        const updated = db
          .select()
          .from(institutionSettings)
          .where(eq(institutionSettings.id, 1))
          .get()!;
        return serializeSettings(updated);
      },
      {
        body: t.Object({
          name: t.String({ minLength: 1 }),
          headTitle: t.String({ minLength: 1 }),
          headName: t.String({ minLength: 1 }),
          logoUrl: t.String(),
          city: t.String({ minLength: 1 }),
          defaultNoteTemplate: t.String(),
          spiritualTemplate: t.String(),
          socialTemplate: t.String(),
          subjectPatternTemplate: t.String(),
          predicateMinA: t.Optional(t.Number({ minimum: 1, maximum: 100 })),
          predicateMinB: t.Optional(t.Number({ minimum: 1, maximum: 100 })),
          predicateMinC: t.Optional(t.Number({ minimum: 1, maximum: 100 })),
        }),
      },
    )

    // Terms (Admin only)
    .post(
      '/terms',
      ({ body, request, set }) => {
        const admin = requireAdmin(request, set);
        if (!admin) {
          return { message: set.status === 403 ? 'Hanya admin yang dapat menambah semester.' : 'Sesi masuk tidak ditemukan.' };
        }
        const row = db.transaction((tx) => {
          if (body.isActive) {
            tx.update(academicTerms).set({ isActive: false }).run();
          }
          const created = {
            id: makeId('term'),
            academicYear: body.academicYear.trim(),
            semester: body.semester,
            reportDate: body.reportDate.trim(),
            isActive: body.isActive,
            createdAt: new Date().toISOString(),
          };
          tx.insert(academicTerms).values(created).run();
          return created;
        });
        set.status = 201;
        return serializeTerm(row);
      },
      {
        body: t.Object({
          academicYear: t.String({ minLength: 4 }),
          semester: t.Union([t.Literal(1), t.Literal(2)]),
          reportDate: t.String({ minLength: 1 }),
          isActive: t.Boolean(),
        }),
      },
    )

    .patch(
      '/terms/:id',
      ({ params, body, request, set }) => {
        const admin = requireAdmin(request, set);
        if (!admin) {
          return { message: set.status === 403 ? 'Hanya admin yang dapat mengubah semester.' : 'Sesi masuk tidak ditemukan.' };
        }
        const current = db
          .select()
          .from(academicTerms)
          .where(eq(academicTerms.id, params.id))
          .get();
        if (!current) {
          set.status = 404;
          return { message: 'Semester tidak ditemukan.' };
        }
        const updated = db.transaction((tx) => {
          if (body.isActive) {
            tx.update(academicTerms).set({ isActive: false }).run();
          }
          tx.update(academicTerms)
            .set({
              academicYear: (body.academicYear ?? current.academicYear).trim(),
              semester: body.semester ?? current.semester,
              reportDate: (body.reportDate ?? current.reportDate).trim(),
              isActive: body.isActive ?? current.isActive,
            })
            .where(eq(academicTerms.id, params.id))
            .run();
          return tx.select().from(academicTerms).where(eq(academicTerms.id, params.id)).get()!;
        });
        return serializeTerm(updated);
      },
      {
        body: t.Object({
          id: t.Optional(t.String()),
          academicYear: t.Optional(t.String({ minLength: 4 })),
          semester: t.Optional(t.Union([t.Literal(1), t.Literal(2)])),
          reportDate: t.Optional(t.String({ minLength: 1 })),
          isActive: t.Optional(t.Boolean()),
        }),
      },
    )

    // Subjects (Admin only)
    .post(
      '/subjects',
      ({ body, request, set }) => {
        const admin = requireAdmin(request, set);
        if (!admin) {
          return { message: set.status === 403 ? 'Hanya admin yang dapat menambah mapel.' : 'Sesi masuk tidak ditemukan.' };
        }
        const created = {
          id: makeId('sub'),
          code: body.code.trim().toLowerCase(),
          name: body.name.trim(),
          kkmDefault: body.kkmDefault,
          sortOrder: body.sortOrder,
          competencyTemplate: body.competencyTemplate.trim(),
        };
        db.insert(subjects).values(created).run();
        set.status = 201;
        return serializeSubject(created);
      },
      {
        body: t.Object({
          code: t.String({ minLength: 1 }),
          name: t.String({ minLength: 1 }),
          kkmDefault: t.Number({ minimum: 1, maximum: 100 }),
          sortOrder: t.Number({ minimum: 1 }),
          competencyTemplate: t.String({ minLength: 1 }),
        }),
      },
    )

    .patch(
      '/subjects/:id',
      ({ params, body, request, set }) => {
        const admin = requireAdmin(request, set);
        if (!admin) {
          return { message: set.status === 403 ? 'Hanya admin yang dapat mengubah mapel.' : 'Sesi masuk tidak ditemukan.' };
        }
        const current = db.select().from(subjects).where(eq(subjects.id, params.id)).get();
        if (!current) {
          set.status = 404;
          return { message: 'Muatan pelajaran tidak ditemukan.' };
        }
        db.update(subjects)
          .set({
            name: (body.name ?? current.name).trim(),
            kkmDefault: body.kkmDefault ?? current.kkmDefault,
            sortOrder: body.sortOrder ?? current.sortOrder,
            competencyTemplate: (body.competencyTemplate ?? current.competencyTemplate).trim(),
          })
          .where(eq(subjects.id, params.id))
          .run();
        const updated = db.select().from(subjects).where(eq(subjects.id, params.id)).get()!;
        return serializeSubject(updated);
      },
      {
        body: t.Object({
          id: t.Optional(t.String()),
          code: t.Optional(t.String()),
          name: t.Optional(t.String({ minLength: 1 })),
          kkmDefault: t.Optional(t.Number({ minimum: 1, maximum: 100 })),
          sortOrder: t.Optional(t.Number({ minimum: 1 })),
          competencyTemplate: t.Optional(t.String({ minLength: 1 })),
        }),
      },
    )

    .delete('/subjects/:id', ({ params, request, set }) => {
      const admin = requireAdmin(request, set);
      if (!admin) {
        return {
          message:
            set.status === 403
              ? 'Hanya admin yang dapat menghapus muatan pelajaran.'
              : 'Sesi masuk tidak ditemukan.',
        };
      }

      const used = db
        .select({ id: reportCardScores.id })
        .from(reportCardScores)
        .where(eq(reportCardScores.subjectId, params.id))
        .get();
      if (used) {
        set.status = 409;
        return {
          message:
            'Muatan pelajaran ini sudah tercatat pada arsip rapot sehingga tidak dapat dihapus.',
        };
      }

      db.delete(subjects).where(eq(subjects.id, params.id)).run();
      set.status = 204;
      return '';
    })

    // Users (Admin only)
    .post(
      '/users',
      async ({ body, request, set }) => {
        const admin = requireAdmin(request, set);
        if (!admin) {
          return { message: set.status === 403 ? 'Hanya admin yang dapat menambah akun.' : 'Sesi masuk tidak ditemukan.' };
        }
        const cleanUsername = body.username.trim().toLowerCase();
        const dup = db.select().from(users).where(eq(users.username, cleanUsername)).get();
        if (dup) {
          set.status = 409;
          return { message: `Username "${cleanUsername}" sudah digunakan.` };
        }
        const passwordHash = await Bun.password.hash(body.password, { algorithm: 'argon2id' });
        const created = {
          id: makeId('usr'),
          username: cleanUsername,
          passwordHash,
          fullName: body.fullName.trim(),
          role: body.role,
          isActive: body.isActive ?? true,
          createdAt: new Date().toISOString(),
        };
        db.insert(users).values(created).run();
        set.status = 201;
        return toSafeUser(created);
      },
      {
        body: t.Object({
          username: t.String({ minLength: 3 }),
          fullName: t.String({ minLength: 2 }),
          role: t.Union([t.Literal('admin'), t.Literal('guru')]),
          password: t.String({ minLength: 6 }),
          isActive: t.Optional(t.Boolean()),
        }),
      },
    )

    .patch(
      '/users/:id',
      async ({ params, body, request, set }) => {
        const admin = requireAdmin(request, set);
        if (!admin) {
          return { message: set.status === 403 ? 'Hanya admin yang dapat mengubah akun.' : 'Sesi masuk tidak ditemukan.' };
        }
        const current = db.select().from(users).where(eq(users.id, params.id)).get();
        if (!current) {
          set.status = 404;
          return { message: 'Akun pengguna tidak ditemukan.' };
        }
        if (params.id === admin.id && body.isActive === false) {
          set.status = 400;
          return { message: 'Anda tidak dapat menonaktifkan akun Anda sendiri.' };
        }
        if (params.id === admin.id && body.role && body.role !== 'admin') {
          set.status = 400;
          return { message: 'Anda tidak dapat menurunkan peran admin pada akun Anda sendiri.' };
        }
        const nextUsername = (body.username ?? current.username).trim().toLowerCase();
        const dup = db.select().from(users).where(eq(users.username, nextUsername)).get();
        if (dup && dup.id !== params.id) {
          set.status = 409;
          return { message: `Username "${nextUsername}" sudah digunakan.` };
        }
        const nextHash = body.password
          ? await Bun.password.hash(body.password, { algorithm: 'argon2id' })
          : current.passwordHash;

        db.transaction((tx) => {
          tx.update(users)
            .set({
              username: nextUsername,
              fullName: (body.fullName ?? current.fullName).trim(),
              role: body.role ?? current.role,
              isActive: body.isActive ?? current.isActive,
              passwordHash: nextHash,
            })
            .where(eq(users.id, params.id))
            .run();

          if (body.password || body.isActive === false) {
            tx.delete(sessions).where(eq(sessions.userId, params.id)).run();
          }
        });

        const updated = db.select().from(users).where(eq(users.id, params.id)).get()!;
        return toSafeUser(updated);
      },
      {
        body: t.Object({
          id: t.Optional(t.String()),
          username: t.Optional(t.String({ minLength: 3 })),
          fullName: t.Optional(t.String({ minLength: 2 })),
          role: t.Optional(t.Union([t.Literal('admin'), t.Literal('guru')])),
          password: t.Optional(t.String({ minLength: 6 })),
          isActive: t.Optional(t.Boolean()),
        }),
      },
    );

  return app;
}
