# HIC Portal Rapot API (`server/`)

Backend self-hosted untuk aplikasi Rapot Santri **Rumah Qur'an Hidayatul Ilmi Cendekia** (`https://hicgroup.or.id/api/rapot`).

- **Runtime**: Bun (`bun:sqlite` native WAL mode)
- **Framework**: Elysia.js + `@elysiajs/cors`
- **ORM**: Drizzle ORM (`drizzle-orm/bun-sqlite`, `drizzle-kit`)
- **Auth**: Password Argon2id (`Bun.password`) + Session Token SHA-256 pada cookie `HttpOnly; SameSite=Lax`

---

## 1. Menjalankan Secara Lokal

```bash
cd server
cp .env.example .env
bun install
bun run db:seed
bun run dev
```

API aktif di `http://127.0.0.1:4100/api/rapot` (cek `GET http://127.0.0.1:4100/api/rapot/health`).

Untuk menyambungkan frontend Astro lokal di root proyek (`e:\yayasan`), set pada `.env` root:
```bash
PUBLIC_RAPOT_API_URL=http://127.0.0.1:4100/api/rapot
```

---

## 2. Deploy Self-Host di VPS (`hicgroup.or.id/api/rapot`)

### A. Build Frontend Astro
Pada root proyek, set `.env` produksi:
```bash
PUBLIC_RAPOT_API_URL=/api/rapot
```
Lalu jalankan `bun run build` dan unggah hasil `dist/`.

### B. Jalankan Backend di VPS

**Opsi 1: Docker Compose**
```bash
cd /opt/hic-rapot/server
SEED_ADMIN_PASSWORD="ganti-sandi-kuat-admin" \
SEED_GURU_PASSWORD="ganti-sandi-kuat-guru" \
docker compose up -d --build
```

**Opsi 2: Systemd + Bun langsung**
1. Salin folder `server/` ke `/opt/hic-rapot/server` dan buat `.env` dari `.env.example` (`COOKIE_SECURE=true`, `CORS_ORIGIN=https://hicgroup.or.id`, `DATABASE_PATH=/opt/hic-rapot/server/data/rapot.sqlite`).
2. Jalankan `bun install --production`.
3. Pasang unit service dari `deploy/hic-rapot-api.service`:
   ```bash
   sudo cp deploy/hic-rapot-api.service /etc/systemd/system/
   sudo systemctl daemon-reload
   sudo systemctl enable --now hic-rapot-api
   ```

### C. Reverse Proxy (`/api/rapot` -> `127.0.0.1:4100`)
- **Nginx**: lihat `deploy/nginx-rapot.conf.example`.
- **Caddy**: lihat `deploy/Caddyfile.example`.

### D. Backup Harian SQLite
Tambahkan cron harian untuk `deploy/backup-sqlite.sh` agar database WAL tersalin aman tanpa korup:
```cron
0 2 * * * /opt/hic-rapot/server/deploy/backup-sqlite.sh >> /var/log/hic-rapot-backup.log 2>&1
```

---

## 3. Pengujian & Skrip

```bash
bun test          # Integration test penuh (in-memory SQLite)
bun run db:push   # Sinkronisasi skema lewat Drizzle Kit
bun run db:seed   # Seed data awal secara idempoten
```
