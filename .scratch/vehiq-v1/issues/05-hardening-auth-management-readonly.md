# 05: Hardening autentikasi, akun awal, dan Management read-only

**Spec:** `.scratch/vehiq-v1/spec.md` — User Stories 20, 31–36, 43, 50–51; ADR-0003

**What to build:** Autentikasi VehiQ aman untuk produksi: produksi mewajibkan `AUTH_SECRET` yang memadai tanpa fallback diam-diam, cookie sesi bertanda tangan HMAC memakai `Secure` di HTTPS, kartu akun demo tidak tampil di produksi, kata sandi akun awal berasal dari environment atau input operator dan bukan `Vehiq#2026`, serta Management benar-benar read-only. Gate tetap terbatas pada scan, gate log, dan odometer; semua pembatasan ditegakkan di server.

**Blocked by:** 04

**Status:** ready-for-agent

- [ ] Di produksi, aplikasi menolak berjalan atau menolak autentikasi dengan jelas bila `AUTH_SECRET` tidak tersedia atau terlalu lemah; secret pengembangan tidak dipakai diam-diam sebagai fallback.
- [ ] Cookie sesi tetap `httpOnly` dan `SameSite=Lax`, memakai `Secure` saat HTTPS/`COOKIE_SECURE=true`, dan sesi 7 hari bertahan setelah muat ulang halaman.
- [ ] Di produksi, kartu kredensial dan akun demo tidak ditampilkan di halaman login; tampilan itu hanya boleh muncul bila mode demo diaktifkan eksplisit di luar produksi.
- [ ] Seed akun awal tidak menanamkan atau menampilkan kata sandi demo `Vehiq#2026` di produksi; kata sandi awal dapat diberikan lewat environment atau input operator saat inisialisasi, dan tidak ada kata sandi yang di-hardcode di kode produksi.
- [ ] Pengguna yang sudah ada tetap dapat login dengan kata sandi yang tersimpan sebagai hash `scrypt`; login gagal tidak membocorkan apakah email atau kata sandi yang salah.
- [ ] Management hanya dapat membaca data dalam cakupannya, membuka dashboard, dan mengekspor CSV; seluruh mutasi termasuk pengingat, kendaraan, dokumen, servis, gate log, odometer, pengguna, dan rotasi QR ditolak 403.
- [ ] Gate hanya dapat memindai QR, membuka QR Passport, mencatat gate log, dan memperbarui odometer untuk kendaraan di cabangnya; seluruh aksi master data, dokumen, servis, pengingat, laporan, audit, dan rotasi QR ditolak 403 dan tidak tampil di UI.
- [ ] Branch Admin dibatasi pada data cabangnya dan ditolak 403 untuk aksi di luar cakupan; Admin tetap memiliki akses penuh sesuai peran.
- [ ] Semua pembatasan ditegakkan di server, bukan hanya dengan menyembunyikan elemen UI.
- [ ] Smoke test memakai kredensial uji dari environment (`SMOKE_PASSWORD`), memeriksa login/logout, 401 tanpa sesi, matriks 403 per peran, cookie sesi, dan memastikan pengingat hanya untuk peran serta kategori yang diizinkan.
- [ ] Smoke test dan build lulus terhadap database uji terisolasi; `npm run build` lulus TypeScript strict.
