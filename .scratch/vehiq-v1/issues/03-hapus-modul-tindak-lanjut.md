# 03: Hapus modul Tindak Lanjut (Follow-Up)

**Spec:** `.scratch/vehiq-v1/spec.md` — User Stories 1–11, 52

**What to build:** Modul Tindak Lanjut dihapus seluruhnya dari VehiQ sesuai ADR-0004: halaman Tindak Lanjut dan endpoint-nya hilang, halaman Pemeliharaan hanya berisi jadwal servis, dashboard, laporan, ekspor CSV, notifikasi, izin, audit log, dan seed bersih dari Tindak Lanjut. Aplikasi tetap memenuhi perilaku v1 lainnya dan smoke test tetap hijau.

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] Navigasi, tautan, kartu dashboard, hitungan, dan aksi Tindak Lanjut dihapus dari UI; membuka URL halaman Tindak Lanjut mengembalikan 404.
- [ ] Endpoint Tindak Lanjut untuk daftar, pembuatan, perubahan, status, penghapusan, dan pengingat mengembalikan 404.
- [ ] Respons detail kendaraan dan QR Passport tidak lagi memuat field koleksi `followUps`, dan QR Passport tidak menampilkan daftar Tindak Lanjut atau PIC-nya.
- [ ] Halaman Pemeliharaan hanya menampilkan jadwal servis tanpa tab atau daftar Masalah/Tindak Lanjut.
- [ ] Pengingat in-app tetap tersedia bagi Admin dan Branch Admin sesuai cakupan kendaraan, hanya untuk kategori servis dan dokumen, dengan penerima dan isi yang mengikuti aturan notifikasi tanpa referensi Tindak Lanjut.
- [ ] Notifikasi hanya memakai jenis yang masih berlaku (`INFO`, `REMINDER`, `ALERT`); seluruh tautan notifikasi dan aktivitas mengarah ke halaman yang masih ada.
- [ ] Dashboard Admin dan Management tidak menampilkan jumlah atau kartu Tindak Lanjut maupun Masalah; ringkasan dan daftar prioritas hanya berasal dari STNK, servis, dokumen, dan kendaraan.
- [ ] Laporan dan ekspor CSV armada, pemeliharaan, serta dokumen tidak memuat kolom, agregat, atau baris Tindak Lanjut.
- [ ] Skema database tidak lagi memiliki tabel Tindak Lanjut beserta indeksnya; seed, tipe data, izin kendaraan, komponen modal, label, query, dan mutasi yang hanya dipakai Tindak Lanjut dihapus.
- [ ] Smoke test diperbarui untuk membuktikan halaman dan endpoint Tindak Lanjut 404, halaman Pemeliharaan dan dashboard bersih dari modul terkait, CSV bersih, pengingat valid hanya untuk kategori yang diizinkan, serta seluruh pemeriksaan lain tetap lulus terhadap database uji berisi 73 kendaraan.
- [ ] `npm run build` lulus dengan TypeScript strict.
