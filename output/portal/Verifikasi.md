# Verifikasi portal HIC

Pengujian dilakukan secara lokal di Chrome dengan basis data SQLite sementara. Respons contoh PKN berasal dari data uji, sehingga mutu jawaban dari model AI produksi masih perlu dicek setelah penyedia diaktifkan. Konfigurasi tersedia di [panduan server](../../server/README.md).

## Alur pengguna

| Pemeriksaan | Hasil |
| --- | --- |
| Identitas interaktif | PASS. [Materi](create1280.png), [Kelas](kelas.png) dan [Jadwal](jadwal.png) diuji pada 14 lebar layar dari 320 sampai 3840 piksel. Pratinjau HP, tombol kembali, isian wajib dan pintasan pelajaran terakhir berfungsi. Tahun dan semester mengikuti periode aktif rapot. |
| Penyesuaian durasi | PASS. Durasi awal 2 JP masing-masing 30 menit menghasilkan pembagian 10, 40, 10. Perubahan ke 90 menit dengan tombol bagi ulang mempertahankan urutan dan isi kegiatan setelah disimpan. |
| Akses guru dan kepala sekolah | PASS. Kedua akun uji melihat [pilihan portal](choose1280.png). Guru dapat berpindah dari rapot ke Daily Plan melalui /login. Guru lain menerima HTTP 404 saat membaca, mengubah, atau menghapus dokumen tersebut. Admin dapat membaca dan mengunduhnya. |
| PKN, kelas 5/C, Week 17 | PASS dengan respons simulasi. Form menghitung 60 menit dari 2 JP @30 menit. Kegiatan terdiri dari 10 menit pembukaan, 40 menit inti dan 10 menit penutup. |
| Edit dan simpan | PASS. Mengubah pilihan Mandiri dan Inisiatif, menyimpan, mencari topik, membuka ulang dan mengecek centang. Unduhan berhasil dari editor dan riwayat. |
| Kuota | PASS. Saldo 300 menjadi 299 setelah hasil valid. Saat JSON dan durasi keliru dalam dua percobaan, saldo uji tetap 1. Dua permintaan bersamaan dengan saldo 1 menghasilkan satu sukses dan satu penolakan. Edit, isi manual dan unduhan tidak memakai kuota. |
| Saldo 0 | PASS. API mengembalikan 409 tanpa memanggil AI. Browser dengan [respons saldo 0](zero.png) menonaktifkan tombol AI dan tetap dapat mengunduh dari riwayat. Penambahan kuota membuka kembali akses. Saldo 300 ditambah 7 menjadi 307. |
| Pengaturan | PASS. Unggah PNG, simpan, muat ulang, cek logo lalu pulihkan logo HIC. Admin dapat membuka Data guru dan melihat pemakaian. |
| Isi ulang | Hanya pengembang dengan akses server yang dapat menambah kuota. Lihat [perintah dan batas akses](../../server/README.md#kuota-daily-plan-untuk-pengembang). |
| PDF | PASS. Ukuran halaman 595,28 × 841,89 pt. [Identitas](../pdf/Halaman-1.png), [tujuan dan kegiatan](../pdf/Halaman-2.png), [inti dan asesmen](../pdf/Halaman-3.png), [rubrik dan tanda tangan](../pdf/Halaman-4.png). Uji teks panjang mencapai halaman 5 dengan kalimat terakhir dan tanda tangan tetap ada. Panduan pengguna berjumlah satu halaman. |

## Pemeriksaan antislop

- R-02, R-16 PASS. Pencarian pada UI baru dan teks contoh tidak menemukan tanda pisah panjang atau slogan pemasaran.
- R-03 PASS. Lebar dokumen diperiksa pada 320, 390, 768, 1024, 1280 dan 3840 piksel untuk login, [pilihan di HP](choose320.png), form, editor, riwayat dan pengaturan. Tidak ada gulir horizontal.
- R-17, R-18, R-23, R-36, R-38 PASS. Kuota berasal dari server. Logo memakai aset HIC atau unggahan admin. Data contoh dipisahkan dari aplikasi.
- R-24, R-26, R-28 PASS. Tautan kedua portal, pengaturan akun dan navigasi kembali telah dibuka. Tidak ada bagian FAQ atau tautan kosong yang ditambahkan.
- R-25 PASS. Teks sekunder pada latar terang 5,80 banding 1, teks di panel biru 8,18 banding 1, tombol utama 6,25 banding 1, judul tabel cetak 4,69 banding 1.
- R-27 PASS. Status memuat, hasil pencarian kosong, kesalahan isian, kuota habis dan AI belum aktif memiliki tampilan tersendiri.
- R-32 PASS. Enter mengirim form dan membuka pilihan portal. Fokus terlihat, kontrol berupa tautan, tombol dan isian standar. Menu kecil tampil langsung tanpa lapisan penutup.
- R-33, R-34 PASS. Perubahan ada di sumber Astro, React dan CSS. Tema terang mengikuti tampilan rapot dan kertas cetak.
- R-35 PASS. Menjalankan dev, build, preview, TypeScript frontend dan backend, serta uji interaksi kedua peran. Tes server dapat diulang dengan `bun test --timeout 30000` dari direktori server.
- R-01, R-07, R-09, R-10, R-12, R-13 PASS. Latar polos mengikuti meja kerja rapot. Bayangan membedakan panel masuk dan bilah simpan dari konten yang bergulir.
- R-04, R-08, R-14, R-22 PASS. Buku dan kalender membedakan dua fungsi setara. Tanda arah menunjukkan perpindahan portal. Logo mengidentifikasi lembaga.
- R-05, R-06, R-11, R-15, R-20, R-21, R-29, R-30, R-31 PASS. Judul serif, bidang sans-serif dan biru HIC menyambungkan kedua portal. Panel memisahkan bagian dokumen. Tombol menyebut tindakan dan biaya kuota.
- R-19, R-37 PASS. Arah mengikuti portal rapot. ENERGY 1, RHYTHM 2, MOTION 1. Pilihan portal menjadi fokus setelah masuk. [Form dua kolom](create1280.png) berubah satu kolom di HP. Aksen sian menandai aksi utama dan efek hover memberi umpan balik.
- C-1 sampai C-5 PASS. Pengujian mencakup penyusunan manual, pembuatan dan penyusunan ulang dengan simulasi, penambahan dan penghapusan langkah, pencarian, perubahan, unduhan, penghapusan dokumen dan keluar akun.
