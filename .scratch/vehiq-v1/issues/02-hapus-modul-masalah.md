# 02: Hapus modul Masalah (Issues)

**Spec:** `.scratch/vehiq-v1/spec.md` — User Stories 1–11, 52

**What to build:** Modul Masalah dihapus seluruhnya dari VehiQ sesuai ADR-0004: pengguna tidak lagi melihat menu, tab, modal, kartu, notifikasi, laporan, atau ekspor Masalah; endpoint Masalah mengembalikan 404; tabel dan record seed Masalah hilang; kategori masalah pada Tindak Lanjut dan pengingat dihapus. Aplikasi harus tetap setara perilaku v1 pada alur lain dan smoke test tetap hijau.

**Blocked by:** 01

**Status:** ready-for-agent

- [x] Navigasi, halaman kendaraan, halaman Pemeliharaan, QR Passport, dan halaman terkait tidak lagi menampilkan menu, tab, bagian, atau aksi Masalah.
- [x] Endpoint Masalah untuk daftar, pembuatan, perubahan, penghapusan, dan pengingat mengembalikan 404.
- [x] Respons detail kendaraan dan QR Passport tidak lagi memuat field koleksi `issues`.
- [x] Skema database tidak lagi memiliki tabel Masalah beserta indeksnya; seed tidak membuat record Masalah.
- [x] Tipe data, validasi, izin kendaraan, query, mutasi, komponen modal, dan label yang hanya dipakai Masalah dihapus.
- [x] Kategori pengingat dan Tindak Lanjut tidak lagi mengenal kategori masalah; pengingat hanya mendukung servis dan dokumen.
- [x] Notifikasi, audit log, dashboard, laporan, dan ekspor CSV tidak memuat data atau tautan Masalah.
- [x] Smoke test yang diperbarui di tiket ini membuktikan endpoint Masalah 404, tidak ada teks atau tautan modul Masalah pada halaman utama, laporan dan ekspor bersih dari Masalah, dan seluruh pemeriksaan lain tetap lulus terhadap database uji berisi 73 kendaraan.
- [x] `npm run build` lulus dengan TypeScript strict.

## Comments

- 2026-12-31 — Selesai. Modul Masalah dihapus dari skema, tipe, izin, label, query, mutasi, API (rute `/api/vehicles/[id]/issues*` dihapus), UI Pemeliharaan/detail kendaraan/Passport, notifikasi, audit, laporan, dan ekspor CSV. Pengingat dan Tindak Lanjut hanya menerima kategori `MAINTENANCE`/`DOCUMENT`. Migrasi idempoten di `lib/db.ts` membersihkan database lama: menghapus tabel `issues`, membangun ulang `follow_ups` dengan CHECK baru, serta membuang notifikasi/aktivitas Masalah.
- Verifikasi: `npm run build` lulus (TypeScript strict); smoke test terhadap server produksi lokal dengan `VMS_DB_PATH=data/smoke-t02.db` menghasilkan **154 passed, 0 failed** dan jumlah kendaraan kembali ke 73. Migrasi database lama diuji pada salinan `data/vehiq.db`: tabel `issues` hilang dan `follow_ups` memakai CHECK baru tanpa kehilangan data. Database uji sementara sudah dihapus.
