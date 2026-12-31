# 02: Hapus modul Masalah (Issues)

**Spec:** `.scratch/vehiq-v1/spec.md` — User Stories 1–11, 52

**What to build:** Modul Masalah dihapus seluruhnya dari VehiQ sesuai ADR-0004: pengguna tidak lagi melihat menu, tab, modal, kartu, notifikasi, laporan, atau ekspor Masalah; endpoint Masalah mengembalikan 404; tabel dan record seed Masalah hilang; kategori masalah pada Tindak Lanjut dan pengingat dihapus. Aplikasi harus tetap setara perilaku v1 pada alur lain dan smoke test tetap hijau.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] Navigasi, halaman kendaraan, halaman Pemeliharaan, QR Passport, dan halaman terkait tidak lagi menampilkan menu, tab, bagian, atau aksi Masalah.
- [ ] Endpoint Masalah untuk daftar, pembuatan, perubahan, penghapusan, dan pengingat mengembalikan 404.
- [ ] Respons detail kendaraan dan QR Passport tidak lagi memuat field koleksi `issues`.
- [ ] Skema database tidak lagi memiliki tabel Masalah beserta indeksnya; seed tidak membuat record Masalah.
- [ ] Tipe data, validasi, izin kendaraan, query, mutasi, komponen modal, dan label yang hanya dipakai Masalah dihapus.
- [ ] Kategori pengingat dan Tindak Lanjut tidak lagi mengenal kategori masalah; pengingat hanya mendukung servis dan dokumen.
- [ ] Notifikasi, audit log, dashboard, laporan, dan ekspor CSV tidak memuat data atau tautan Masalah.
- [ ] Smoke test yang diperbarui di tiket ini membuktikan endpoint Masalah 404, tidak ada teks atau tautan modul Masalah pada halaman utama, laporan dan ekspor bersih dari Masalah, dan seluruh pemeriksaan lain tetap lulus terhadap database uji berisi 73 kendaraan.
- [ ] `npm run build` lulus dengan TypeScript strict.
