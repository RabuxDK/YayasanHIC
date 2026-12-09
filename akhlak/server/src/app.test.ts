import { describe, expect, test } from 'bun:test';
import { createAkhlakApp } from './app';
import { createDb } from './db/client';
import { seedAkhlakDatabase } from './db/seed';

async function setupApp() {
  const { db, sqlite } = createDb(':memory:');
  await seedAkhlakDatabase(db);
  const app = createAkhlakApp(db, { secureCookie: false });
  return { app, db, sqlite };
}

async function login(app: ReturnType<typeof createAkhlakApp>, username: string, password: string) {
  const res = await app.handle(
    new Request('http://localhost/api/akhlak/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    }),
  );
  const setCookie = res.headers.get('set-cookie') || '';
  const cookie = setCookie.split(';')[0] || '';
  return { res, cookie, data: await res.json() };
}

describe('Rapor Akhlak API', () => {
  test('health, login, bootstrap, dan profil guru bekerja', async () => {
    const { app, sqlite } = await setupApp();
    try {
      const health = await app.handle(new Request('http://localhost/api/akhlak/health'));
      expect(health.status).toBe(200);

      const unauth = await app.handle(new Request('http://localhost/api/akhlak/bootstrap'));
      expect(unauth.status).toBe(401);

      const { res, cookie } = await login(app, 'kepala', 'hic2026');
      expect(res.status).toBe(200);
      expect(cookie).toContain('hic_akhlak_session=');

      const bootRes = await app.handle(
        new Request('http://localhost/api/akhlak/bootstrap', {
          headers: { Cookie: cookie },
        }),
      );
      expect(bootRes.status).toBe(200);
      const boot = await bootRes.json();
      expect(boot.nobleValues.length).toBe(13);
      expect(boot.aspects.length).toBeGreaterThanOrEqual(30);
      expect(boot.classes.length).toBe(1);
      expect(boot.students.length).toBe(1);

      const profileRes = await app.handle(
        new Request('http://localhost/api/akhlak/auth/profile', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Cookie: cookie },
          body: JSON.stringify({ fullName: 'Regy Yulian Aurino, S.Kom., S.Pd.' }),
        }),
      );
      expect(profileRes.status).toBe(200);
      const prof = await profileRes.json();
      expect(prof.user.fullName).toBe('Regy Yulian Aurino, S.Kom., S.Pd.');
    } finally {
      sqlite.close();
    }
  });

  test('proteksi anti self-lockout dan RBAC fasilitator 1 & 2', async () => {
    const { app, sqlite } = await setupApp();
    try {
      const admin = await login(app, 'kepala', 'hic2026');

      // Admin tidak boleh menonaktifkan atau demote dirinya sendiri
      const selfDeactivate = await app.handle(
        new Request('http://localhost/api/akhlak/users/usr-admin-1', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Cookie: admin.cookie },
          body: JSON.stringify({ isActive: false }),
        }),
      );
      expect(selfDeactivate.status).toBe(400);

      const selfDemote = await app.handle(
        new Request('http://localhost/api/akhlak/users/usr-admin-1', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Cookie: admin.cookie },
          body: JSON.stringify({ role: 'guru' }),
        }),
      );
      expect(selfDemote.status).toBe(400);

      // Tambah fasilitator kedua
      const createFac2 = await app.handle(
        new Request('http://localhost/api/akhlak/users', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: admin.cookie },
          body: JSON.stringify({
            username: 'adinda',
            fullName: 'Adinda, S.Pd.',
            password: 'password123',
            role: 'guru',
          }),
        }),
      );
      expect(createFac2.status).toBe(201);
      const fac2Id = (await createFac2.json()).user.id as string;

      // Buat kelas baru dengan 2 fasilitator
      const createClass = await app.handle(
        new Request('http://localhost/api/akhlak/classes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: admin.cookie },
          body: JSON.stringify({
            name: '4 Tabuhan',
            gradeBand: '3-4',
            academicYearId: 'ay-2025-2026',
            facilitator1Id: 'usr-guru-1',
            facilitator2Id: fac2Id,
          }),
        }),
      );
      expect(createClass.status).toBe(201);
      const newClassId = (await createClass.json()).classItem.id as string;

      // Fasilitator 2 login -> hanya melihat kelas 4 Tabuhan, tidak melihat 4 Ibnu Sina
      const fac2Login = await login(app, 'adinda', 'password123');
      expect(fac2Login.res.status).toBe(200);
      const fac2BootRes = await app.handle(
        new Request('http://localhost/api/akhlak/bootstrap', {
          headers: { Cookie: fac2Login.cookie },
        }),
      );
      const fac2Boot = await fac2BootRes.json();
      expect(fac2Boot.classes.map((c: { id: string }) => c.id)).toEqual([newClassId]);

      // Fasilitator 2 tidak boleh menilai siswa di kelas 4 Ibnu Sina (bukan ampuannya)
      const forbiddenScore = await app.handle(
        new Request('http://localhost/api/akhlak/scores/batch', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Cookie: fac2Login.cookie },
          body: JSON.stringify({
            entries: [
              {
                studentId: 'stu-1',
                academicYearId: 'ay-2025-2026',
                aspectId: 'asp-01-1',
                monthIndex: 7,
                score: 3,
              },
            ],
          }),
        }),
      );
      expect(forbiddenScore.status).toBe(403);

      // Fasilitator 2 menambah siswa di kelasnya lalu input nilai bulanan dan hapus nilai
      const addStu = await app.handle(
        new Request('http://localhost/api/akhlak/students', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: fac2Login.cookie },
          body: JSON.stringify({
            nis: '25260099',
            fullName: 'Kanaya Rengganis',
            classId: newClassId,
          }),
        }),
      );
      expect(addStu.status).toBe(201);
      const kanayaId = (await addStu.json()).student.id as string;

      // Hapus kelas yang masih punya siswa ditolak 409
      const delOccupied = await app.handle(
        new Request(`http://localhost/api/akhlak/classes/${newClassId}`, {
          method: 'DELETE',
          headers: { Cookie: admin.cookie },
        }),
      );
      expect(delOccupied.status).toBe(409);

      // Simpan & hapus skor bulanan
      const saveScore = await app.handle(
        new Request('http://localhost/api/akhlak/scores/batch', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Cookie: fac2Login.cookie },
          body: JSON.stringify({
            entries: [
              {
                studentId: kanayaId,
                academicYearId: 'ay-2025-2026',
                aspectId: 'asp-01-1',
                monthIndex: 1,
                score: 3,
              },
              {
                studentId: kanayaId,
                academicYearId: 'ay-2025-2026',
                aspectId: 'asp-01-1',
                monthIndex: 2,
                score: 2,
              },
            ],
          }),
        }),
      );
      expect(saveScore.status).toBe(200);
      expect((await saveScore.json()).saved).toBe(2);

      const clearScore = await app.handle(
        new Request('http://localhost/api/akhlak/scores/batch', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Cookie: fac2Login.cookie },
          body: JSON.stringify({
            entries: [
              {
                studentId: kanayaId,
                academicYearId: 'ay-2025-2026',
                aspectId: 'asp-01-1',
                monthIndex: 2,
                score: null,
              },
            ],
          }),
        }),
      );
      expect(clearScore.status).toBe(200);
      expect((await clearScore.json()).deleted).toBe(1);

      // Hapus siswa lalu hapus kelas kosong berhasil
      const delStu = await app.handle(
        new Request(`http://localhost/api/akhlak/students/${kanayaId}`, {
          method: 'DELETE',
          headers: { Cookie: admin.cookie },
        }),
      );
      expect(delStu.status).toBe(200);

      const delEmpty = await app.handle(
        new Request(`http://localhost/api/akhlak/classes/${newClassId}`, {
          method: 'DELETE',
          headers: { Cookie: admin.cookie },
        }),
      );
      expect(delEmpty.status).toBe(200);
    } finally {
      sqlite.close();
    }
  });

  test('CRUD Nilai Mulia, Aspek, dan impor siswa massal bekerja', async () => {
    const { app, sqlite } = await setupApp();
    try {
      const admin = await login(app, 'kepala', 'hic2026');

      const addNv = await app.handle(
        new Request('http://localhost/api/akhlak/noble-values', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: admin.cookie },
          body: JSON.stringify({ title: 'Sabar & Santun' }),
        }),
      );
      expect(addNv.status).toBe(201);
      const nvId = (await addNv.json()).nobleValue.id as string;

      const addAsp = await app.handle(
        new Request('http://localhost/api/akhlak/aspects', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: admin.cookie },
          body: JSON.stringify({
            nobleValueId: nvId,
            text: 'Menunggu giliran antrean dengan tertib.',
            applies12: true,
            applies34: true,
            applies56: false,
          }),
        }),
      );
      expect(addAsp.status).toBe(201);

      const importRes = await app.handle(
        new Request('http://localhost/api/akhlak/students/import', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: admin.cookie },
          body: JSON.stringify({
            classId: 'cls-34-a',
            rows: [
              { nis: '25260002', fullName: 'Aisyah Putri' },
              { nis: '25260003', fullName: 'Zaid Al-Fatih' },
            ],
          }),
        }),
      );
      expect(importRes.status).toBe(200);
      const imp = await importRes.json();
      expect(imp.created).toBe(2);
    } finally {
      sqlite.close();
    }
  });
});
