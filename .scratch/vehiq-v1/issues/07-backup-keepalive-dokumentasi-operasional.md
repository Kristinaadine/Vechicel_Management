# 07: Backup, keep-alive, dan dokumentasi operasional

**Spec:** `.scratch/vehiq-v1/spec.md` — User Stories 40, 44–49, 54–55

**What to build:** Operasional gratis VehiQ siap pakai: backup SQL berkala dari database Turso, prosedur restore yang sudah diuji, keep-alive ke endpoint health agar database Turso tidak terarsip, README dan contoh environment yang akurat untuk setup lokal, Turso, Netlify, backup/restore, keep-alive, batasan paket gratis, dan smoke test.

**Blocked by:** 06

**Status:** ready-for-agent

- [ ] Tersedia mekanisme backup SQL berkala (mingguan) dari database Turso yang menyimpan hasil di lokasi gratis di luar Turso, beserta petunjuk menjalankannya secara manual.
- [ ] Prosedur restore dari file backup ke database Turso diuji minimal sekali dan didokumentasikan langkah demi langkah, termasuk verifikasi jumlah 73 kendaraan dan health check setelah restore.
- [ ] Tersedia mekanisme keep-alive yang memanggil `GET /api/health` setiap 2–3 hari melalui penjadwal gratis (misalnya workflow terjadwal GitHub Actions atau cron eksternal), dengan asumsi database Turso terarsip setelah 10 hari tanpa aktivitas.
- [ ] Keep-alive dan backup tidak menyimpan secret di repository dan memakai secret/variabel environment yang sesuai.
- [ ] README diperbarui: gambaran scope v1 tanpa Masalah/Tindak Lanjut, 73 kendaraan master, arsitektur Netlify Free + Turso Free, setup lokal dengan libSQL, konfigurasi Turso, daftar environment, prosedur seed dan reset (lokal vs remote), deploy Netlify, backup/restore, keep-alive, batasan paket gratis, dan cara menjalankan smoke test.
- [ ] Contoh environment di repository mencantumkan semua variabel yang dibutuhkan (`TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `AUTH_SECRET`, `COOKIE_SECURE`, `NEXT_PUBLIC_APP_URL`, variabel smoke test) tanpa nilai rahasia.
- [ ] Dokumentasi tidak lagi memuat klaim lama yang salah seperti intranet kantor, 16 kendaraan, atau modul Masalah/Tindak Lanjut.
- [ ] Dokumentasi menjelaskan cara menjalankan smoke test yang mengubah data hanya terhadap database uji terisolasi, serta cara mengarahkan `SMOKE_BASE_URL` ke preview.
- [ ] Batasan yang diketahui dicatat: tidak ada rate limiting login, tidak ada UI manajemen pengguna, tidak ada unggah file fisik/R2 di v1, dan perubahan domain mengharuskan build ulang serta pencetakan ulang QR.
- [ ] Verifikasi akhir rilis di URL produksi mencatat health `ok` dengan 73 kendaraan, login berhasil, backup terbentuk, restore teruji, dan keep-alive terjadwal aktif.
- [ ] `npm run build` dan smoke test terhadap database uji terisolasi tetap lulus.
