import { describe, expect, test } from 'bun:test';
import { createDb } from './db/client';
import { seedDatabase } from './db/seed';
import { createRapotApp } from './app';

async function setupTestApp() {
  const { db, sqlite } = createDb(':memory:');
  await seedDatabase(db);
  const app = createRapotApp({ db, cookieSecure: false });

  async function loginAs(username: string, password: string) {
    const res = await app.handle(
      new Request('http://localhost/api/rapot/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      }),
    );
    const setCookie = res.headers.get('set-cookie') || '';
    const cookie = setCookie.split(';')[0] || '';
    return { res, cookie };
  }

  return { app, db, sqlite, loginAs };
}

describe('HIC Rapot API (/api/rapot)', () => {
  test('health endpoint returns ok and protected routes reject unauthenticated calls', async () => {
    const { app, sqlite } = await setupTestApp();
    try {
      const healthRes = await app.handle(new Request('http://localhost/api/rapot/health'));
      expect(healthRes.status).toBe(200);
      const health = (await healthRes.json()) as { ok: boolean; db: string };
      expect(health.ok).toBe(true);
      expect(health.db).toBe('sqlite');

      const unauthRes = await app.handle(new Request('http://localhost/api/rapot/bootstrap'));
      expect(unauthRes.status).toBe(401);
    } finally {
      sqlite.close();
    }
  });

  test('auth login, /auth/me, bootstrap, and logout lifecycle', async () => {
    const { app, sqlite, loginAs } = await setupTestApp();
    try {
      const bad = await loginAs('kepala', 'sandi-salah');
      expect(bad.res.status).toBe(401);

      const ok = await loginAs('kepala', 'hic2026');
      expect(ok.res.status).toBe(200);
      expect(ok.cookie).toContain('hic_rapot_session=');

      const meRes = await app.handle(
        new Request('http://localhost/api/rapot/auth/me', {
          headers: { Cookie: ok.cookie },
        }),
      );
      expect(meRes.status).toBe(200);
      const me = (await meRes.json()) as { user: { username: string; role: string } };
      expect(me.user.username).toBe('kepala');
      expect(me.user.role).toBe('admin');

      const bootRes = await app.handle(
        new Request('http://localhost/api/rapot/bootstrap', {
          headers: { Cookie: ok.cookie },
        }),
      );
      expect(bootRes.status).toBe(200);
      const boot = (await bootRes.json()) as {
        students: { nis: string }[];
        subjects: unknown[];
        reports: { termId: string }[];
      };
      expect(boot.students[0].nis).toBe('25260001');
      expect(boot.subjects.length).toBe(6);
      expect(boot.reports.length).toBe(2);

      const logoutRes = await app.handle(
        new Request('http://localhost/api/rapot/auth/logout', {
          method: 'POST',
          headers: { Cookie: ok.cookie },
        }),
      );
      expect(logoutRes.status).toBe(204);

      const afterLogout = await app.handle(
        new Request('http://localhost/api/rapot/auth/me', {
          headers: { Cookie: ok.cookie },
        }),
      );
      expect(afterLogout.status).toBe(401);
    } finally {
      sqlite.close();
    }
  });

  test('RBAC: guru can save templates and own class reports, blocked from admin routes', async () => {
    const { app, sqlite, loginAs } = await setupTestApp();
    try {
      const guru = await loginAs('nurhidayah', 'hic2026');
      expect(guru.res.status).toBe(200);

      // Guru ditolak ubah pengaturan kop lembaga (403)
      const forbiddenSettings = await app.handle(
        new Request('http://localhost/api/rapot/settings', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Cookie: guru.cookie },
          body: JSON.stringify({
            name: 'Coba Ubah',
            headTitle: 'Kepala',
            headName: 'Regy',
            logoUrl: '/images/program-quran-640.png',
            city: 'Bogor',
            defaultNoteTemplate: 'Catatan',
            spiritualTemplate: 'Sp {nama}',
            socialTemplate: 'So {nama}',
            subjectPatternTemplate: 'Sub {nama}',
          }),
        }),
      );
      expect(forbiddenSettings.status).toBe(403);

      // Guru diizinkan menyimpan Template Deskripsi via PUT /templates
      const tplRes = await app.handle(
        new Request('http://localhost/api/rapot/templates', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Cookie: guru.cookie },
          body: JSON.stringify({
            spiritualTemplate: 'Ananda {nama} {ibadah} dalam ibadah.',
            socialTemplate: 'Ananda {nama} {santun} dalam santun.',
            defaultNoteTemplate: 'Semangat selalu Ananda {nama}.',
            subjectPatternTemplate: 'Ananda {nama} {predikat} pada {kompetensi}.',
            subjects: [
              {
                id: 'sub-tahfidz',
                competencyTemplate: 'MasyaAllah, {nama} {predikat} dalam hafalan Al-Qur\'an.',
              },
            ],
          }),
        }),
      );
      expect(tplRes.status).toBe(200);
      const tplData = (await tplRes.json()) as {
        settings: { spiritualTemplate: string };
        subjects: { id: string; competencyTemplate: string }[];
      };
      expect(tplData.settings.spiritualTemplate).toContain('{nama}');
      expect(
        tplData.subjects.find((s) => s.id === 'sub-tahfidz')?.competencyTemplate,
      ).toContain('MasyaAllah');

      // Guru menyimpan nilai rapot Rasya (kelas Ibnu Sina) secara atomik
      const bootRes = await app.handle(
        new Request('http://localhost/api/rapot/bootstrap', {
          headers: { Cookie: guru.cookie },
        }),
      );
      const boot = (await bootRes.json()) as { reports: Record<string, unknown>[] };
      const sem2 = boot.reports.find((r) => r.termId === 'term-2025-2026-2') as Record<
        string,
        unknown
      >;
      const scores = (sem2.scores as { subjectId: string; score: number; predicate: string }[]).map(
        (s) => (s.subjectId === 'sub-tahfidz' ? { ...s, score: 92, predicate: 'A' } : s),
      );

      const saveRes = await app.handle(
        new Request('http://localhost/api/rapot/reports/stu-25260001', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Cookie: guru.cookie },
          body: JSON.stringify({ ...sem2, status: 'final', scores }),
        }),
      );
      expect(saveRes.status).toBe(200);
      const saved = (await saveRes.json()) as {
        status: string;
        scores: { subjectId: string; score: number }[];
      };
      expect(saved.status).toBe('final');
      expect(saved.scores.find((s) => s.subjectId === 'sub-tahfidz')?.score).toBe(92);
    } finally {
      sqlite.close();
    }
  });

  test('student CRUD, duplicate NIS rejection (409), bulk CSV import, and term activation', async () => {
    const { app, sqlite, loginAs } = await setupTestApp();
    try {
      const admin = await loginAs('kepala', 'hic2026');

      // Duplikat NIS ditolak 409
      const dupRes = await app.handle(
        new Request('http://localhost/api/rapot/students', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: admin.cookie },
          body: JSON.stringify({
            nis: '25260001',
            fullName: 'Duplikat Uji',
            nickname: 'Duplikat',
            classId: 'cls-ibnu-sina',
            defaultJilid: '3',
          }),
        }),
      );
      expect(dupRes.status).toBe(409);

      // Import bulk santri (1 duplikat di-skip, 2 baru masuk)
      const importRes = await app.handle(
        new Request('http://localhost/api/rapot/students/import', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: admin.cookie },
          body: JSON.stringify({
            items: [
              { nis: '25260001', fullName: 'Rasya Lama', classId: 'cls-ibnu-sina', defaultJilid: '3' },
              { nis: '25260002', fullName: 'Santri Uji Dua', classId: 'cls-ibnu-sina', defaultJilid: '2' },
              { nis: '25260003', fullName: 'Santri Uji Tiga', classId: 'cls-ibnu-sina', defaultJilid: '1' },
            ],
          }),
        }),
      );
      expect(importRes.status).toBe(201);
      const imported = (await importRes.json()) as { id: string; nis: string }[];
      expect(imported.length).toBe(2);

      // Admin tambah semester baru 2026/2027 aktif
      const termRes = await app.handle(
        new Request('http://localhost/api/rapot/terms', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: admin.cookie },
          body: JSON.stringify({
            academicYear: '2026/2027',
            semester: 1,
            reportDate: '19 Desember 2026',
            isActive: true,
          }),
        }),
      );
      expect(termRes.status).toBe(201);

      // Admin hapus santri uji
      const delRes = await app.handle(
        new Request(`http://localhost/api/rapot/students/${imported[0].id}`, {
          method: 'DELETE',
          headers: { Cookie: admin.cookie },
        }),
      );
      expect(delRes.status).toBe(204);
    } finally {
      sqlite.close();
    }
  });

  test('password change for guru/admin and admin password reset revokes old sessions', async () => {
    const { app, sqlite, loginAs } = await setupTestApp();
    try {
      // Guru login di 2 sesi berbeda
      const guruSessionA = await loginAs('nurhidayah', 'hic2026');
      const guruSessionB = await loginAs('nurhidayah', 'hic2026');
      expect(guruSessionA.res.status).toBe(200);
      expect(guruSessionB.res.status).toBe(200);

      // Ganti sandi gagal bila sandi lama salah
      const wrongOld = await app.handle(
        new Request('http://localhost/api/rapot/auth/change-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: guruSessionA.cookie },
          body: JSON.stringify({ currentPassword: 'salah', newPassword: 'baru2027' }),
        }),
      );
      expect(wrongOld.status).toBe(400);

      // Guru ganti sandi sendiri via sesi A -> sesi A tetap aktif, sesi B dicabut
      const changeOk = await app.handle(
        new Request('http://localhost/api/rapot/auth/change-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: guruSessionA.cookie },
          body: JSON.stringify({ currentPassword: 'hic2026', newPassword: 'baru2027' }),
        }),
      );
      expect(changeOk.status).toBe(200);

      const meA = await app.handle(
        new Request('http://localhost/api/rapot/auth/me', {
          headers: { Cookie: guruSessionA.cookie },
        }),
      );
      expect(meA.status).toBe(200);

      const meB = await app.handle(
        new Request('http://localhost/api/rapot/auth/me', {
          headers: { Cookie: guruSessionB.cookie },
        }),
      );
      expect(meB.status).toBe(401);

      // Login sandi lama ditolak, sandi baru diterima
      const oldLogin = await loginAs('nurhidayah', 'hic2026');
      expect(oldLogin.res.status).toBe(401);
      const newLogin = await loginAs('nurhidayah', 'baru2027');
      expect(newLogin.res.status).toBe(200);

      // Admin reset sandi guru -> semua sesi guru dicabut
      const admin = await loginAs('kepala', 'hic2026');
      const resetRes = await app.handle(
        new Request('http://localhost/api/rapot/users/usr-guru-1', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Cookie: admin.cookie },
          body: JSON.stringify({ password: 'reset2027' }),
        }),
      );
      expect(resetRes.status).toBe(200);

      const afterResetMe = await app.handle(
        new Request('http://localhost/api/rapot/auth/me', {
          headers: { Cookie: newLogin.cookie },
        }),
      );
      expect(afterResetMe.status).toBe(401);

      const resetLogin = await loginAs('nurhidayah', 'reset2027');
      expect(resetLogin.res.status).toBe(200);
    } finally {
      sqlite.close();
    }
  }, 15000);

  test('admin can add and delete unused subject, while used subject is protected (409)', async () => {
    const { app, sqlite, loginAs } = await setupTestApp();
    try {
      const admin = await loginAs('kepala', 'hic2026');

      // Hapus mapel yang sudah dipakai di rapot seed -> ditolak 409
      const delUsed = await app.handle(
        new Request('http://localhost/api/rapot/subjects/sub-tahfidz', {
          method: 'DELETE',
          headers: { Cookie: admin.cookie },
        }),
      );
      expect(delUsed.status).toBe(409);

      // Tambah mapel baru ke-7
      const addRes = await app.handle(
        new Request('http://localhost/api/rapot/subjects', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: admin.cookie },
          body: JSON.stringify({
            code: 'bahasa-arab',
            name: 'Bahasa Arab Dasar',
            kkmDefault: 70,
            sortOrder: 7,
            competencyTemplate:
              'Alhamdulillah, ananda {nama} {predikat} dalam mengenal kosakata Bahasa Arab dasar.',
          }),
        }),
      );
      expect(addRes.status).toBe(201);
      const created = (await addRes.json()) as { id: string; name: string };
      expect(created.name).toBe('Bahasa Arab Dasar');

      // Hapus mapel baru yang belum dipakai -> 204
      const delUnused = await app.handle(
        new Request(`http://localhost/api/rapot/subjects/${created.id}`, {
          method: 'DELETE',
          headers: { Cookie: admin.cookie },
        }),
      );
      expect(delUnused.status).toBe(204);
    } finally {
      sqlite.close();
    }
  });

  test('admin can configure custom predicate thresholds and invalid ordering is rejected (400)', async () => {
    const { app, sqlite, loginAs } = await setupTestApp();
    try {
      const admin = await loginAs('kepala', 'hic2026');
      const bootRes = await app.handle(
        new Request('http://localhost/api/rapot/bootstrap', {
          headers: { Cookie: admin.cookie },
        }),
      );
      const boot = (await bootRes.json()) as {
        settings: Record<string, unknown> & {
          predicateMinA: number;
          predicateMinB: number;
          predicateMinC: number;
        };
      };
      expect(boot.settings.predicateMinA).toBe(90);
      expect(boot.settings.predicateMinB).toBe(80);
      expect(boot.settings.predicateMinC).toBe(70);

      // Urutan batas salah (B >= A) ditolak 400
      const invalidRes = await app.handle(
        new Request('http://localhost/api/rapot/settings', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Cookie: admin.cookie },
          body: JSON.stringify({
            ...boot.settings,
            predicateMinA: 85,
            predicateMinB: 85,
            predicateMinC: 75,
          }),
        }),
      );
      expect(invalidRes.status).toBe(400);

      // Batas valid (A >= 92, B >= 83, C >= 75) tersimpan
      const validRes = await app.handle(
        new Request('http://localhost/api/rapot/settings', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Cookie: admin.cookie },
          body: JSON.stringify({
            ...boot.settings,
            predicateMinA: 92,
            predicateMinB: 83,
            predicateMinC: 75,
          }),
        }),
      );
      expect(validRes.status).toBe(200);
      const saved = (await validRes.json()) as {
        predicateMinA: number;
        predicateMinB: number;
        predicateMinC: number;
      };
      expect(saved.predicateMinA).toBe(92);
      expect(saved.predicateMinB).toBe(83);
      expect(saved.predicateMinC).toBe(75);
    } finally {
      sqlite.close();
    }
  });

  test('guru can update own profile and admin can edit guru account while self-lockout is prevented', async () => {
    const { app, sqlite, loginAs } = await setupTestApp();
    try {
      // Guru ubah nama profil sendiri via PATCH /auth/profile
      const guru = await loginAs('nurhidayah', 'hic2026');
      const profileRes = await app.handle(
        new Request('http://localhost/api/rapot/auth/profile', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Cookie: guru.cookie },
          body: JSON.stringify({ fullName: 'Ustadzah Nur Hidayah, S.Pd.I.' }),
        }),
      );
      expect(profileRes.status).toBe(200);
      const profileBody = (await profileRes.json()) as { user: { fullName: string } };
      expect(profileBody.user.fullName).toBe('Ustadzah Nur Hidayah, S.Pd.I.');

      // Kepala/Admin edit akun guru (nama, username, status nonaktif lalu aktif kembali)
      const admin = await loginAs('kepala', 'hic2026');
      const editGuruRes = await app.handle(
        new Request('http://localhost/api/rapot/users/usr-guru-1', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Cookie: admin.cookie },
          body: JSON.stringify({
            username: 'ustadzah.nur',
            fullName: 'Ustadzah Nur Hidayah, M.Pd.',
            role: 'guru',
            isActive: true,
          }),
        }),
      );
      expect(editGuruRes.status).toBe(200);
      const editedGuru = (await editGuruRes.json()) as { username: string; fullName: string };
      expect(editedGuru.username).toBe('ustadzah.nur');
      expect(editedGuru.fullName).toBe('Ustadzah Nur Hidayah, M.Pd.');

      // Login dengan username baru guru berhasil
      const loginNewUsername = await loginAs('ustadzah.nur', 'hic2026');
      expect(loginNewUsername.res.status).toBe(200);

      // Admin tidak boleh menonaktifkan atau menurunkan peran akunnya sendiri
      const selfDeactivate = await app.handle(
        new Request('http://localhost/api/rapot/users/usr-admin-1', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Cookie: admin.cookie },
          body: JSON.stringify({ isActive: false }),
        }),
      );
      expect(selfDeactivate.status).toBe(400);

      const selfDemote = await app.handle(
        new Request('http://localhost/api/rapot/users/usr-admin-1', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Cookie: admin.cookie },
          body: JSON.stringify({ role: 'guru' }),
        }),
      );
      expect(selfDemote.status).toBe(400);
    } finally {
      sqlite.close();
    }
  }, 15000);

  test('admin can edit class teacher/name and delete empty class while non-empty class is protected (409)', async () => {
    const { app, sqlite, loginAs } = await setupTestApp();
    try {
      const admin = await loginAs('kepala', 'hic2026');
      const bootRes = await app.handle(
        new Request('http://localhost/api/rapot/bootstrap', {
          headers: { Cookie: admin.cookie },
        }),
      );
      const boot = (await bootRes.json()) as {
        classes: { id: string; termId: string }[];
      };
      const existingClassId = boot.classes[0].id;
      const existingTermId = boot.classes[0].termId;

      // Hapus kelas yang masih punya santri -> ditolak 409
      const delUsed = await app.handle(
        new Request(`http://localhost/api/rapot/classes/${existingClassId}`, {
          method: 'DELETE',
          headers: { Cookie: admin.cookie },
        }),
      );
      expect(delUsed.status).toBe(409);

      // Tambah kelas kosong lalu ubah nama & guru pengampunya -> 200
      const createRes = await app.handle(
        new Request('http://localhost/api/rapot/classes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: admin.cookie },
          body: JSON.stringify({
            name: 'Al-Khawarizmi',
            teacherId: 'usr-admin-1',
            termId: existingTermId,
          }),
        }),
      );
      expect(createRes.status).toBe(201);
      const created = (await createRes.json()) as { id: string; name: string; teacherId: string };

      const patchRes = await app.handle(
        new Request(`http://localhost/api/rapot/classes/${created.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Cookie: admin.cookie },
          body: JSON.stringify({
            name: 'Al-Khawarizmi A',
            teacherId: 'usr-guru-1',
          }),
        }),
      );
      expect(patchRes.status).toBe(200);
      const updated = (await patchRes.json()) as { name: string; teacherId: string };
      expect(updated.name).toBe('Al-Khawarizmi A');
      expect(updated.teacherId).toBe('usr-guru-1');

      // Hapus kelas kosong -> 204
      const delEmpty = await app.handle(
        new Request(`http://localhost/api/rapot/classes/${created.id}`, {
          method: 'DELETE',
          headers: { Cookie: admin.cookie },
        }),
      );
      expect(delEmpty.status).toBe(204);
    } finally {
      sqlite.close();
    }
  });
});
