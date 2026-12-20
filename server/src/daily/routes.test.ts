import { expect, test } from 'bun:test';
import { createRapotApp } from '../app';
import { createDb } from '../db/client';
import { seedDatabase } from '../db/seed';
import { users } from '../db/schema';
import { createSession } from '../lib/auth';
import { sampleContent, sampleHeader } from './example.test-data';
import { defaultSettings, totalMinutes } from './model';
import { runQuota } from './quota';

test('Daily Plan ownership, retries, continuity and atomic quota', async () => {
  const { db, sqlite } = createDb(':memory:');
  try {
    await seedDatabase(db);
    let responses: string[] = [];
    let calls = 0;
    const app = createRapotApp({ db, generate: async () => {
      calls++;
      return responses.shift() ?? JSON.stringify(sampleContent);
    } });
    const accounts = db.select().from(users).all();
    const teacher = accounts.find(u => u.role === 'guru')!;
    db.insert(users).values({ ...teacher, id: 'second', username: 'second' }).run();
    const cookie = (id: string) => 'hic_rapot_session=' + createSession(db, id).token;
    const guru = cookie(teacher.id);
    const other = cookie('second');
    const admin = cookie(accounts.find(u => u.role === 'admin')!.id);
    const call = (token: string, path = '', body?: unknown, method = body ? 'POST' : 'GET') =>
      app.handle(new Request('http://localhost/api/rapot/daily-plan/' + path, {
        headers: { cookie: token, 'content-type': 'application/json' }, method,
        body: body ? JSON.stringify(body) : undefined,
      }));
    const state = async (token = guru) => (await call(token)).json() as Promise<any>;
    expect((await call('')).status).toBe(401);
    expect((await state()).balance).toBe(300);
    expect((await state()).subjectNames).toContain("Tahfidz Al-Qur'an");
    expect((await state()).term.year).toBe('2025/2026');
    for (const token of [guru, admin]) {
      for (const mode of ['initial', 'add']) {
        expect((await call(token, 'quota', { mode, amount: 900 })).status).toBe(404);
      }
    }
    expect((await call(guru, 'settings', defaultSettings, 'PUT')).status).toBe(403);
    expect((await call(admin, 'settings', { ...defaultSettings, balance: 900 }, 'PUT')).status).toBe(400);
    expect((await call(admin, 'settings', defaultSettings, 'PUT')).status).toBe(200);
    expect((await state(admin)).usage).toHaveLength(0);
    expect(runQuota(sqlite, ['initial', '0'])).toEqual({ before: 300, balance: 0 });
    const generate = () => call(guru, 'generate', sampleHeader);
    expect((await generate()).status).toBe(409);
    expect(calls).toBe(0);
    runQuota(sqlite, ['add', '1']);
    responses = ['bad json', JSON.stringify({ ...sampleContent, steps: sampleContent.steps.slice(1) })];
    expect((await generate()).status).toBe(502);
    expect(calls).toBe(2);
    expect((await state()).balance).toBe(1);
    responses = ['{}'];
    const generated = await generate();
    expect(generated.status).toBe(200);
    expect(calls).toBe(4);
    const { id, plan } = await generated.json() as any;
    expect(totalMinutes(plan.content)).toBe(60);
    expect((await state()).balance).toBe(0);
    expect((await state()).usage).toHaveLength(0);
    expect((await state(other)).history).toHaveLength(0);
    expect((await state(admin)).history).toHaveLength(1);
    expect((await state(admin)).usage).toHaveLength(3);
    const path = 'plans/' + id;
    expect((await call(admin, path)).status).toBe(200);
    expect((await call(other, path)).status).toBe(404);
    expect((await call(other, path, undefined, 'DELETE')).status).toBe(404);
    delete plan.labels;
    plan.city = 'Bogor';
    expect((await call(other, 'save', { id, plan })).status).toBe(404);
    expect((await call(guru, 'save', { id, plan })).status).toBe(200);
    expect(((await (await call(guru, path)).json()) as any).plan.city).toBe('Bogor');
    expect((await generate()).status).toBe(409);
    expect(() => runQuota(sqlite, ['initial', '500'])).toThrow('sebelum transaksi pertama');
    runQuota(sqlite, ['add', '1']);
    const pair = await Promise.all([generate(), generate()]);
    expect(pair.map(r => r.status).sort()).toEqual([200, 409]);
    expect((await state()).balance).toBe(0);
    expect((await call(guru, path, undefined, 'DELETE')).status).toBe(200);
    expect((await state()).history).toHaveLength(1);
    runQuota(sqlite, ['add', '300']);
    runQuota(sqlite, ['add', '7']);
    expect((await state(admin)).usage[0]).toMatchObject({ actor: 'Pengembang', change: 7 });
    expect((await state()).balance).toBe(307);
    const manual = await call(guru, 'save', { plan });
    expect(manual.status).toBe(200);
    expect((await state()).balance).toBe(307);
    plan.content.questions.pop();
    expect((await call(guru, 'save', { plan })).status).toBe(400);
    expect((await state()).balance).toBe(307);
  } finally {
    sqlite.close();
  }
}, 30000);
