import { Elysia } from 'elysia';
import { and, asc, desc, eq, gt, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { AppDb } from '../db/client';
import { academicTerms, dailyPlans, dailySettings, dailyUsage, subjects, users } from '../db/schema';
import { resolveSessionUser } from '../lib/auth';
import { defaultSettings, today, type Plan } from './model';
import { generateContent, requestPlan, aiConfigured, type Generator } from './generate';
import { headerSchema, planSchema, settingsSchema, validateContent } from './validation';

const now = () => new Date().toISOString();

export function dailyRoutes(db: AppDb, generator?: Generator) {
  db.insert(dailySettings).values({ id: 1, config: defaultSettings }).onConflictDoNothing().run();
  const singleton = eq(dailySettings.id, 1);
  const settings = () => db.select().from(dailySettings).where(singleton).get()!;
  const ready = () => Boolean(generator || aiConfigured());
  const noQuota = { message: 'Kuota AI habis. Hubungi pengembang untuk menambah kuota.' };
  const notFound = { message: 'Daily Plan tidak ditemukan.' };

  return new Elysia({ prefix: '/daily-plan' })
    .resolve(({ request, set, status }) => {
      set.headers['cache-control'] = 'private, no-store';
      const user = resolveSessionUser(db, request.headers.get('cookie'));
      if (!user) return status(401, { message: 'Silakan masuk kembali.' });
      const admin = user.role === 'admin';
      const owned = eq(dailyPlans.ownerId, user.id);
      return { user, admin, owned, visible: admin ? undefined : owned };
    })
    .get('/', ({ user, admin, visible }) => {
      const history = db.select({
        id: dailyPlans.id, ownerId: dailyPlans.ownerId, owner: users.fullName,
        createdAt: dailyPlans.createdAt, header: sql<string>`json_extract(${dailyPlans.plan}, '$.header')`,
      }).from(dailyPlans).innerJoin(users, eq(users.id, dailyPlans.ownerId))
        .where(visible).orderBy(desc(dailyPlans.createdAt)).all()
        .map(row => ({ ...row, header: JSON.parse(row.header) }));
      const usage = admin ? db.select().from(dailyUsage).orderBy(desc(dailyUsage.id)).all() : [];
      const subjectNames = db.select({ name: subjects.name }).from(subjects)
        .orderBy(asc(subjects.sortOrder), asc(subjects.name)).all().map(row => row.name);
      const term = db.select({ year: academicTerms.academicYear, semester: academicTerms.semester })
        .from(academicTerms).where(eq(academicTerms.isActive, true)).get();
      return { user, ...settings(), history, usage, aiReady: ready(), subjectNames, term };
    })
    .get('/plans/:id', ({ params, visible, status }) => {
      const row = db.select().from(dailyPlans).where(and(eq(dailyPlans.id, params.id), visible)).get();
      return row ?? status(404, notFound);
    })
    .delete('/plans/:id', ({ params, owned, status }) => {
      const deleted = db.delete(dailyPlans).where(and(eq(dailyPlans.id, params.id), owned)).returning().get();
      return deleted ? { ok: true } : status(404, notFound);
    })
    .post('/save', ({ user, body, owned, status }) => {
      const parsed = z.object({ id: z.string().optional(), plan: planSchema }).safeParse(body);
      if (!parsed.success) return status(400, { message: 'Lengkapi semua bagian dan periksa panjang isian.' });
      const { id, plan } = parsed.data;
      const where = and(eq(dailyPlans.id, id ?? ''), owned);
      const prior = id ? db.select().from(dailyPlans).where(where).get() : undefined;
      if (id && !prior) return status(404, notFound);
      const config = settings().config;
      const labels = prior?.plan.labels ?? { pillars: config.pillars, values: config.values };
      if (!validateContent(plan.content, { ...config, ...labels }, plan.header.minutes)) {
        return status(400, { message: 'Periksa pilihan centang dan total menit kegiatan.' });
      }
      const value = { ...plan, labels };
      if (prior) return db.update(dailyPlans).set({ plan: value }).where(where).returning().get();
      return db.insert(dailyPlans).values({
        id: crypto.randomUUID(), ownerId: user.id, createdAt: now(), plan: value,
      }).returning().get();
    })
    .post('/generate', async ({ user, body, request, status }) => {
      const parsed = headerSchema.safeParse(body);
      if (!parsed.success) return status(400, { message: 'Lengkapi identitas dan durasi pembelajaran.' });
      const { config, balance } = settings();
      if (!balance) return status(409, noQuota);
      if (!ready()) return status(503, { message: 'AI belum aktif di server.' });
      const header = parsed.data;
      const content = await generateContent(generator ?? requestPlan, header, config);
      if (!content) return status(502, { message: 'AI belum menghasilkan rencana yang valid. Kuota tetap utuh. Silakan coba lagi.' });
      if (resolveSessionUser(db, request.headers.get('cookie'))?.id !== user.id) {
        return status(401, { message: 'Sesi berakhir.' });
      }
      const plan: Plan = {
        header, content, date: today(), head: config.head, city: config.city, signature: header.author,
        labels: { pillars: config.pillars, values: config.values },
      };
      // A second request can spend the last credit while this one waits for AI.
      return db.transaction(tx => {
        const charged = tx.update(dailySettings).set({ balance: sql`${dailySettings.balance} - 1` })
          .where(and(singleton, gt(dailySettings.balance, 0))).returning().get();
        if (!charged) return status(409, noQuota);
        const createdAt = now();
        tx.insert(dailyUsage).values({ actor: user.fullName, change: -1, reason: header.topic, createdAt }).run();
        return tx.insert(dailyPlans).values({
          id: crypto.randomUUID(), ownerId: user.id, plan, createdAt,
        }).returning().get();
      });
    })
    .put('/settings', ({ admin, body, status }) => {
      if (!admin) return status(403, { message: 'Hanya admin yang dapat mengubah pengaturan.' });
      const parsed = settingsSchema.safeParse(body);
      if (!parsed.success) return status(400, { message: 'Periksa identitas, logo, dan daftar label. Hindari label ganda.' });
      db.update(dailySettings).set({ config: parsed.data }).where(singleton).run();
      return { ok: true };
    });
}
