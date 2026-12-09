# Portal Rapor Akhlak (akhlak.hicgroup.or.id)

Aplikasi mandiri untuk penilaian bulanan **13 Nilai Mulia** (skala 1 sampai 3) dan cetak A4 vektor **Rapor Akhlak** (dot-plot bulanan) serta **Grafik Pencapaian Siswa** (13 batang persentase 0 sampai 100%) milik Yayasan Hidayatul Ilmi Cendekia.

## Stack & Port
- Frontend: React 19 + Vite 6 + TypeScript + Lucide React + SheetJS (`xlsx`)
- Backend: Bun + Elysia + Drizzle ORM + SQLite (`server/data/akhlak.sqlite`)
- Dev frontend: `http://127.0.0.1:4325` (`bun run dev:web`)
- Dev/Prod server (API + SPA statis): `http://127.0.0.1:4200` (`bun run dev:api` / `bun run start`)

## Perintah Utama
```bash
bun install
bun test
bun run build
bun run start
```

## Akun Awal (Seed)
- Kepala Sekolah / Admin: `kepala` / `hic2026`
- Guru / Fasilitator: `nurhidayah` / `hic2026`
