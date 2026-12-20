# API Portal Guru dan Kepala Sekolah (`server/`)

Rapot Santri dan Daily Plan berbagi akun, sesi dan basis data di `/api/rapot`. Masuk lewat `/login`, lalu pilih `/rapot` atau `/daily-plan`.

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
PUBLIC_RAPOT_API_URL=/api/rapot
```

Vite meneruskan rute tersebut ke `http://127.0.0.1:4100`. Untuk memakai port backend lain, atur `RAPOT_DEV_API_TARGET` sebelum menjalankan Astro.

### Daily Plan

Jalankan `bun install` di direktori server sebelum memulai ulang API. Saat startup, server membuat tabel `daily_settings`, `daily_plans`, dan `daily_usage` bila belum ada. Kuota awal bersama sebesar 300 hanya diinisialisasi sekali. Perubahan saldo dan riwayat tetap tersedia setelah restart. Sertakan basis data SQLite yang sama saat melakukan pencadangan.

Pengisian manual, riwayat dan unduhan tersedia tanpa penyedia AI. Untuk mengaktifkan AI, isi variabel berikut di `server/.env` atau lingkungan layanan API, lalu mulai ulang layanan. Docker Compose juga membaca variabel ini.

| Variabel | Isi |
| --- | --- |
| `DAILY_PLAN_AI_URL` | URL lengkap endpoint yang kompatibel dengan Chat Completions dan mode JSON. Nilai bawaan `https://api.openai.com/v1/chat/completions`. |
| `DAILY_PLAN_AI_MODEL` | ID model yang tersedia di akun penyedia dan mendukung `json_object`. |
| `DAILY_PLAN_AI_KEY` | Kunci API penyedia, hanya di server. Jangan gunakan awalan `PUBLIC_`. |

Saat guru meminta bantuan AI, server mengirim identitas pembelajaran termasuk nama penyusun, pilihan pilar dan nilai sekolah, serta skema keluaran. Pilih penyedia yang disetujui lembaga. Logo dan data rapot santri tidak ikut dikirim. Beri waktu lebih dari 120 detik pada reverse proxy untuk dua percobaan jika respons pertama tidak valid.

Sebelum mengunduh dokumen resmi, kepala sekolah perlu memeriksa identitas contoh di **Daily Plan > Pengaturan**. Logo HIC muncul jika belum ada unggahan. Logo dan kop terbaru berlaku untuk seluruh unduhan. Setiap dokumen menyimpan salinan label pilar dan nilai agar perubahan pengaturan tidak mengubah centang dokumen lama.

Jalankan `bun test --timeout 30000` di direktori server. Tes memakai SQLite sementara, respons contoh dan server HTTP lokal. Tidak diperlukan kunci penyedia dan tidak ada pemakaian kuota produksi.

### Kuota Daily Plan untuk pengembang

Guru dan kepala sekolah dapat melihat sisa kuota. Kepala sekolah juga dapat melihat riwayat. Tidak ada endpoint HTTP untuk mengisi kuota. Batasi akses shell, Docker dan hak tulis berkas SQLite ke pengembang yang berwenang dan proses layanan.

Jalankan perintah dari direktori `server/` dengan `DATABASE_PATH` yang sama seperti layanan API. Periksa lokasi database yang dicetak oleh `status` sebelum mengisi kuota. Perintah ini hanya membuka database yang sudah ada.

```sh
bun run quota status
bun run quota add 300
```

Untuk Docker Compose, jalankan perintah berikut di direktori yang memuat `docker-compose.yml`. Pilih salah satu cara agar kuota tidak bertambah dua kali.

```sh
docker compose exec rapot-api bun run quota status
docker compose exec rapot-api bun run quota add 300
```

Setiap pemanggilan `add` yang berhasil menambahkan jumlah tersebut ke sisa saldo dan mencatatnya sebagai transaksi Pengembang. Gunakan bilangan bulat 1 sampai 100000. Muat ulang Daily Plan untuk melihat saldo baru tanpa memulai ulang layanan.

Bila perlu, tetapkan kuota awal satu kali sebelum transaksi pertama dengan `bun run quota initial 300`. Rentang kuota awal 0 sampai 100000. Lewati langkah ini jika saldo bawaan 300 sudah sesuai.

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
