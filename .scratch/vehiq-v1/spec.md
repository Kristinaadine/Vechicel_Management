Status: ready-for-agent
Feature: vehiq-v1
Tanggal: 31 Desember 2026
Sumber: `INTENT.md`, `GLOSSARY.md`, `docs/adr/0001-hosting-netlify-turso.md`, `docs/adr/0002-object-storage-r2.md`, `docs/adr/0003-auth-session-kustom.md`, `docs/adr/0004-scope-v1.md`, `docs/grill-notes.md`

# Spec — VehiQ VMS v1 Online

## Problem Statement

VehiQ saat ini hanya berjalan lokal dengan file SQLite (`node:sqlite`) dan belum bisa diakses oleh cabang-cabang (`BRJ`, `BRA`, `BRK`, `BRY`) tanpa server kantor. Selain itu, aplikasi masih membawa modul **Masalah (Issues)** dan **Tindak Lanjut (Follow-Up)** yang sudah dikeluarkan dari `INTENT.md`, sehingga menu, API, laporan, notifikasi, dan data demo tidak sesuai dengan ruang lingkup v1. Kredensial demo, konfigurasi produksi, backup, dan mekanisme menjaga database tetap aktif juga belum disiapkan. Akibatnya VehiQ belum bisa dipakai sebagai satu sumber kebenaran daring untuk pemantauan STNK/servis, QR Vehicle Passport, dan pencatatan gerbang.

## Solution

VehiQ v1 dijalankan sebagai aplikasi web daring berbiaya nol:

- Aplikasi Next.js di-host di **Netlify Free** dengan HTTPS dan runtime Node; database dipindahkan ke **Turso Free** melalui driver async `@libsql/client`.
- Seluruh jejak modul **Masalah** dan **Tindak Lanjut** dihapus dari UI, API, query, seed, notifikasi, pengingat, dashboard, dan laporan/ekspor CSV.
- Scope v1 mengikuti ADR-0004: 14 atribut data master (73 kendaraan), metadata dokumen/STNK, servis dan odometer, Gate check-out/check-in untuk semua kategori di cabangnya, QR Vehicle Passport yang wajib login, dashboard, laporan CSV, dan audit log.
- Gate hanya dapat melihat kendaraan cabangnya, memindai QR, mencatat check-out/check-in, dan memperbarui odometer; tidak dapat mengubah/menghapus data master, dokumen, servis, atau memutar QR.
- Konfigurasi produksi wajib memakai secret yang kuat, cookie `Secure`, akun tanpa password demo default, backup SQL berkala, dan keep-alive agar database Turso tidak terarsip karena tidak aktif.
- Verifikasi rilis memakai satu seam pengujian: **HTTP API lewat smoke test yang diperluas** terhadap database uji terisolasi, ditambah pemeriksaan halaman SSR lewat HTTP GET.

## User Stories

### Pembersihan Masalah & Tindak Lanjut

1. Sebagai pengguna semua peran, saya tidak melihat menu atau tautan Masalah dan Tindak Lanjut di navigasi mana pun, sehingga tampilan sesuai dengan `INTENT.md`.
2. Sebagai pengguna yang membuka URL lama halaman Tindak Lanjut, saya mendapatkan halaman 404, sehingga tidak diarahkan ke modul yang sudah dihapus.
3. Sebagai pengguna yang membuka detail kendaraan, saya hanya melihat bagian Ringkasan, Servis & Odometer, Dokumen, dan QR & Scan, tanpa bagian Masalah atau Tindak Lanjut.
4. Sebagai Gate atau Admin yang membuka QR Vehicle Passport, saya hanya melihat identitas, status kesehatan, odometer, dokumen, riwayat servis, dan riwayat gerbang, tanpa daftar masalah, tindak lanjut, atau PIC.
5. Sebagai Branch Admin atau Admin di halaman Pemeliharaan, saya hanya melihat jadwal servis, tanpa tab atau daftar Masalah.
6. Sebagai pengguna, lonceng notifikasi tidak menampilkan notifikasi Masalah atau Tindak Lanjut, dan setiap tautan notifikasi mengarah ke halaman yang masih ada.
7. Sebagai Admin atau Branch Admin, saat mengirim pengingat in-app saya hanya dapat memilih kategori servis atau dokumen, tanpa kategori masalah.
8. Sebagai Admin atau Management, dashboard tidak menampilkan jumlah atau kartu Tindak Lanjut maupun Masalah; ringkasan dan daftar prioritas hanya berasal dari STNK, servis, dokumen, dan kendaraan.
9. Sebagai Admin atau Management, laporan dan ekspor CSV armada, pemeliharaan, serta dokumen tidak memuat kolom atau baris Masalah dan Tindak Lanjut.
10. Sebagai developer atau operator, database dan data seed bersih dari tabel, tipe notifikasi, dan contoh record Masalah/Tindak Lanjut, serta audit log tidak lagi mencatat aksi modul yang dihapus.
11. Sebagai penguji, endpoint Tindak Lanjut dan Masalah mengembalikan 404, dan respons detail kendaraan tidak lagi memuat field `issues` atau `followUps`.

### Database Turso & Migrasi Data

12. Sebagai developer, saya dapat menjalankan aplikasi secara lokal tanpa setup manual; aplikasi memakai database libSQL lokal, membuat skema, dan mengisi seed 73 kendaraan secara otomatis.
13. Sebagai operator, aplikasi produksi terhubung ke database Turso Free melalui URL dan token dari environment tanpa membutuhkan file database lokal.
14. Sebagai developer, seluruh akses database bersifat async, `npm run build` lolos pemeriksaan TypeScript strict, dan tidak ada lagi ketergantungan pada `node:sqlite`.
15. Sebagai pengguna, 73 kendaraan dengan 14 atribut data master, 4 cabang, kategori `PERSONAL`/`OPERATIONAL`/`LOGISTIC`, dan penamaan sementara `PENDING-*` tampil sama setelah migrasi.
16. Sebagai operator, inisialisasi database Turso memakai skema final dan seed yang idempotent; menjalankan seed ulang tidak menggandakan cabang, pengguna, atau kendaraan.
17. Sebagai Admin atau Branch Admin, pembuatan dan perubahan kendaraan, dokumen, servis, odometer, gate log, dan rotasi QR tetap berjalan dalam transaksi yang atomik.
18. Sebagai pengguna, aturan domain tetap berlaku setelah migrasi: nomor polisi unik tanpa membedakan huruf besar/kecil, satu dokumen per jenis kecuali `OTHER`, odometer tidak boleh mundur, jadwal servis dihitung ulang saat servis ditambah atau dihapus, dan tanggal memakai zona waktu Asia/Jakarta.
19. Sebagai developer, reset database lokal tetap tersedia dan hanya menghapus database lokal, tidak pernah menyentuh database remote.
20. Sebagai operator, tersedia cara untuk membuat akun awal dan menetapkan kata sandi dari environment atau input operator, tanpa kata sandi demo yang ditulis permanen di kode produksi.
21. Sebagai pengguna atau pemantau, endpoint health melaporkan status aplikasi dan koneksi database beserta jumlah kendaraan, dan mengembalikan status gagal bila database tidak dapat diakses.

### Deploy Netlify Free, Domain, dan QR

22. Sebagai pengguna lintas cabang, saya dapat membuka aplikasi melalui URL HTTPS tanpa VPN atau jaringan intranet kantor.
23. Sebagai pengguna, saya dapat login dan logout; cookie sesi bersifat `httpOnly`, `SameSite=Lax`, `Secure` di HTTPS, dan sesi tetap aktif saat halaman dimuat ulang.
24. Sebagai operator, deploy ke Netlify Free dari branch `main` berhasil, dan seluruh environment produksi diatur di pengaturan Netlify, bukan di repository.
25. Sebagai operator, origin publik produksi diatur melalui `NEXT_PUBLIC_APP_URL` sehingga URL QR dan tautan passport mengarah ke domain HTTPS yang benar.
26. Sebagai Admin, saya dapat mencetak dan mengunduh kartu QR yang mengarah ke URL produksi; bila domain berubah, saya tahu label QR lama harus dicetak ulang.
27. Sebagai Gate, pemindai kamera bekerja melalui HTTPS, dan unggah gambar QR atau input manual tetap menjadi fallback.
28. Sebagai operator, endpoint health dapat diakses publik untuk pemantauan dan keep-alive tanpa membocorkan data kendaraan atau data pribadi.
29. Sebagai pengguna, halaman 404 kustom dan pengalihan ke login untuk halaman yang membutuhkan sesi tetap bekerja di produksi.
30. Sebagai operator, preview dan produksi memakai database atau kredensial yang terpisah, dan frekuensi deploy dijaga karena paket gratis Netlify memiliki batas credit bulanan.

### Keamanan & Hardening

31. Sebagai pengguna, kartu akun demo dan kredensial default tidak ditampilkan di produksi; login hanya dapat dilakukan dengan kredensial resmi.
32. Sebagai operator, `AUTH_SECRET` wajib tersedia di produksi; aplikasi tidak diam-diam memakai secret pengembangan.
33. Sebagai operator, file `.env` dan secret tidak pernah masuk Git; hanya contoh environment tanpa nilai rahasia yang terdokumentasi.
34. Sebagai tim, kata sandi awal akun produksi dibuat dari secret yang kuat, dan kata sandi demo `Vehiq#2026` tidak dipakai di lingkungan produksi.
35. Sebagai Management, saya hanya dapat melihat dashboard, laporan, dan mengekspor CSV; seluruh aksi mutasi termasuk mengirim pengingat ditolak dengan 403.
36. Sebagai Gate, saya tidak dapat membuat, mengubah, atau menghapus data master, tidak dapat mengelola dokumen atau servis, dan tidak dapat memutar QR; aksi tersebut tidak tampil di UI dan ditolak server dengan 403.

### Gate Check-out/Check-in & RBAC

37. Sebagai Gate, saya melihat seluruh kendaraan di cabang saya lintas kategori `PERSONAL`, `OPERATIONAL`, dan `LOGISTIC`, tetapi tidak melihat kendaraan cabang lain.
38. Sebagai Gate, saya dapat memindai QR kendaraan semua kategori di cabang saya dan membuka QR Vehicle Passport-nya.
39. Sebagai Gate, saya dapat mencatat check-out dengan arah `OUT`, nama pengemudi, tujuan, odometer, dan catatan; data tersimpan, odometer maju bila lebih besar, dan aktivitas tercatat di audit log.
40. Sebagai Gate, saya dapat mencatat check-in dengan arah `IN` dan odometer; status keluar/masuk terakhir tampil di passport dan detail kendaraan.
41. Sebagai Gate, saya dapat memperbarui odometer dengan validasi tidak lebih kecil dari pembacaan terakhir dan tanggal tidak di masa depan; input tidak valid ditolak dengan pesan yang jelas.
42. Sebagai Admin atau Branch Admin, saya dapat melihat riwayat gate log dan status keluar/masuk terakhir kendaraan di cabang saya pada passport dan detail kendaraan.
43. Sebagai pengguna, semua pembatasan akses ditegakkan di server; UI hanya menyembunyikan aksi terlarang, dan pencatatan gate log tidak mewajibkan arah `OUT`/`IN` berselang-seling.

### Operasional Gratis, Backup, Keep-alive, dan Dokumentasi

44. Sebagai operator, saya dapat membuat backup SQL berkala dan memulihkan backup tersebut ke database Turso.
45. Sebagai operator, tersedia mekanisme keep-alive yang memanggil endpoint health setiap 2–3 hari agar database Turso tidak terarsip setelah 10 hari tanpa aktivitas.
46. Sebagai operator baru, README menjelaskan setup lokal, environment, migrasi dan seed Turso, deploy Netlify, backup dan restore, keep-alive, serta cara menjalankan smoke test.
47. Sebagai developer, contoh environment mencantumkan semua variabel yang dibutuhkan tanpa nilai rahasia.
48. Sebagai operator, batasan paket gratis (Turso mengarsipkan database setelah 10 hari idle, PITR gratis 1 hari, Netlify 300 credit/bulan) dan langkah mitigasinya terdokumentasi.
49. Sebagai developer, smoke test dapat diarahkan ke URL preview melalui `SMOKE_BASE_URL` dan pengujian terhadap produksi dibatasi pada pemeriksaan yang tidak merusak data.

### Verifikasi & Rilis

50. Sebagai developer, `npm run build` dan smoke test lulus terhadap database uji terisolasi yang berisi 73 kendaraan.
51. Sebagai QA, smoke test memeriksa login empat peran, penolakan 401 tanpa sesi, matriks 403, QR dan rotasi, odometer, dokumen, servis, gate log, laporan CSV, serta guard halaman SSR.
52. Sebagai QA, smoke test memastikan endpoint dan halaman Masalah/Tindak Lanjut mengembalikan 404 dan tidak ada teks modul tersebut pada halaman utama.
53. Sebagai penguji, verifikasi manual di browser dilakukan sebelum rilis untuk login tiap peran, pindai kamera lewat HTTPS, check-out/check-in, dan cetak QR.
54. Sebagai operator, rilis v1 diverifikasi di URL Netlify dengan health check yang melaporkan 73 kendaraan dan login yang berhasil.
55. Sebagai tim, perubahan yang lolos verifikasi di-commit dan di-push ke branch `main` GitHub, lalu Netlify melakukan deploy.

## Implementation Decisions

### Arsitektur dan keputusan yang berlaku

- Aplikasi tetap berupa satu aplikasi Next.js (App Router) yang menyajikan UI dan REST API route handler; otorisasi dan aturan bisnis hanya dijalankan di server.
- Keputusan hosting dan database mengikuti **ADR-0001**: Netlify Free untuk aplikasi dan Turso Free untuk database, menggantikan rencana intranet/SQLite lokal.
- Keputusan penyimpanan file mengikuti **ADR-0002**: v1 hanya menyimpan metadata dokumen; file fisik dan R2 tetap ditunda sampai fitur unggah menjadi kebutuhan nyata.
- Keputusan autentikasi mengikuti **ADR-0003**: cookie sesi kustom bertanda tangan HMAC dengan hash kata sandi `scrypt`, dan QR Passport selalu memerlukan sesi login internal.
- Keputusan scope mengikuti **ADR-0004**: 14 atribut data master, dokumen/STNK, servis/odometer, Gate check-out/check-in, dashboard, laporan CSV, audit; tanpa Masalah/Tindak Lanjut, tanpa notifikasi eksternal, tanpa unggah file.

### Pembersihan scope

- Modul Masalah dan Tindak Lanjut dihapus seluruhnya, bukan disembunyikan: halaman, endpoint API, fungsi query dan mutasi, tipe data, label, komponen modal, data seed, serta referensi di dashboard, laporan, notifikasi, pengingat, dan audit log.
- Bentuk detail kendaraan tidak lagi memiliki koleksi masalah atau tindak lanjut; bentuk izin kendaraan tidak lagi memiliki izin khusus Masalah/Tindak Lanjut.
- Halaman Pemeliharaan hanya memuat jadwal servis. Halaman kendaraan tetap memiliki Ringkasan, Servis & Odometer, Dokumen, serta QR & Scan. QR Passport menampilkan data kendaraan, kesehatan, riwayat servis, dokumen, dan gate log.
- Pengingat in-app hanya mendukung kategori servis dan dokumen, dikirim oleh Admin dan Branch Admin sesuai cakupan kendaraan; Management bersifat read-only dan tidak dapat mengirim pengingat.
- Jenis notifikasi yang dipakai hanya `INFO`, `REMINDER`, dan `ALERT`; tidak ada notifikasi atau tautan untuk Masalah/Tindak Lanjut.
- Laporan dan ekspor CSV tetap bertipe armada, pemeliharaan, dan dokumen, tetapi kolom serta agregasinya bersih dari Masalah/Tindak Lanjut.
- Skema database menghapus tabel `issues` dan `follow_ups` beserta indeksnya. Karena belum ada data produksi nyata, database Turso diinisialisasi dari skema final dan seed baru; data demo lama tidak dimigrasikan.
- README dan dokumentasi operasional diperbarui untuk mencerminkan scope, jumlah kendaraan, konfigurasi baru, dan prosedur operasional.

### Lapisan data dan migrasi Turso

- Driver database diganti ke `@libsql/client`; seluruh fungsi database, query, mutasi, autentikasi, halaman server, dan route handler yang memanggilnya menjadi async.
- Database lokal tetap menjadi default pengembangan tanpa setup: bila URL database tidak diatur, aplikasi memakai file libSQL lokal. Untuk Turso, URL dan token berasal dari `TURSO_DATABASE_URL` dan `TURSO_AUTH_TOKEN`.
- Skema dibuat secara idempotent. Seed hanya berjalan bila database kosong; untuk database remote, seed dijalankan lewat perintah eksplisit agar tidak ada seed otomatis yang tidak terkendali saat runtime serverless.
- Seed berisi 4 cabang (`BRJ`, `BRA`, `BRK`, `BRY`), akun awal sesuai peran, dan 73 kendaraan master dengan 14 atributnya beserta data turunan contoh yang relevan (dokumen, servis, odometer, gate log, scan, notifikasi, aktivitas). Seed tidak lagi membuat Masalah atau Tindak Lanjut.
- Penulisan multi-tabel memakai transaksi libSQL sehingga perubahan kendaraan, servis, gate log, dan rotasi QR tetap atomik. Hasil query dinormalisasi ke tipe domain yang sama seperti sebelumnya, termasuk konversi ID dan angka.
- Perintah reset database hanya bekerja pada database lokal dan menolak atau tidak menyentuh database remote. Inisialisasi dan seed remote memakai perintah terpisah yang idempotent.
- Aturan domain tidak diubah: validasi nomor polisi unik case-insensitive, format `PENDING-*`, satu dokumen per jenis kecuali `OTHER`, validasi odometer, perhitungan jadwal servis, status kesehatan, dan perhitungan tanggal WIB dipertahankan.

### Konfigurasi, deploy, dan domain

- Aplikasi di-deploy ke Netlify Free dari repository GitHub dengan branch produksi `main`; runtime memakai Node sehingga `scrypt` dan pembuatan QR tetap berjalan.
- Environment produksi di Netlify mencakup `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `AUTH_SECRET`, `COOKIE_SECURE=true`, dan `NEXT_PUBLIC_APP_URL` berisi origin HTTPS produksi. Contoh environment di repository hanya berisi nama variabel dan placeholder.
- Domain awal memakai subdomain Netlify; custom domain dapat ditambahkan kemudian. Karena QR menyimpan URL origin, perubahan domain mengharuskan `NEXT_PUBLIC_APP_URL` diperbarui, build ulang, dan label QR dicetak ulang. Rotasi QR tetap tersedia untuk membatalkan token yang bocor.
- Health endpoint tetap publik, melakukan query ringan ke database, dan mengembalikan status gagal bila database tidak dapat dijangkau. Endpoint ini menjadi target keep-alive dan verifikasi deploy.
- Preview dan produksi harus memakai database atau kredensial berbeda. Smoke test yang bersifat mengubah data hanya dijalankan terhadap database uji terisolasi, bukan database produksi.
- Penggunaan Netlify Free dibatasi 300 credit/bulan; alur rilis menghindari deploy berulang yang tidak perlu.

### Keamanan dan operasional

- Di produksi, aplikasi menolak berjalan tanpa `AUTH_SECRET` yang memadai dan tidak memakai secret pengembangan sebagai fallback diam-diam. Cookie sesi memakai atribut `Secure` di HTTPS.
- Seed dan tampilan login produksi tidak memakai kata sandi demo `Vehiq#2026`; kata sandi akun awal berasal dari environment atau input operator. Kartu akun demo hanya boleh muncul bila mode demo diaktifkan secara eksplisit di luar produksi.
- `TURSO_AUTH_TOKEN`, `AUTH_SECRET`, dan kredensial lain hanya disimpan di environment Netlify atau file lokal yang di-ignore; tidak pernah di-commit.
- Backup SQL dibuat berkala (mingguan) dari database Turso dan disimpan di lokasi gratis di luar Turso; prosedur restore didokumentasikan dan diuji minimal sekali.
- Keep-alive memanggil endpoint health setiap 2–3 hari melalui penjadwal gratis (misalnya workflow terjadwal GitHub Actions atau cron eksternal) agar database Turso tidak terarsip setelah 10 hari idle.
- Tidak ada rate limiting atau pengelolaan pengguna lewat UI baru di v1; kebutuhan tersebut dicatat sebagai batasan yang diketahui.

### Kontrak API dan RBAC

- Seluruh endpoint yang ada dipertahankan kecuali endpoint Masalah dan Tindak Lanjut yang dihapus dan harus mengembalikan 404.
- `GET /api/health` mengembalikan `{ status, app, vehicles, time }` dengan `vehicles` berjumlah 73 pada database seed segar; status 503 bila database gagal diakses.
- `GET /api/vehicles` dan `GET /api/vehicles/:id` mengembalikan data sesuai cakupan peran. Gate melihat seluruh kategori di cabangnya; kendaraan cabang lain dan cabang sendiri di luar cakupan tetap ditolak 403.
- Gate dapat memanggil endpoint scan, gate log, dan odometer untuk kendaraan dalam cakupannya. Gate ditolak 403 untuk pembuatan, perubahan, penghapusan kendaraan, pengelolaan dokumen, servis, pengingat, laporan, audit, dan rotasi QR.
- `POST /api/vehicles/:id/gate-logs` menerima arah `OUT` atau `IN`, nama pengemudi, tujuan opsional, odometer, catatan opsional, dan sumber `QR_SCAN` atau `MANUAL`; respons sukses mengembalikan ID, arah, odometer, dan waktu pencatatan. Odometer tidak boleh lebih kecil dari odometer kendaraan saat ini.
- Gate log bersifat catatan pergerakan; tidak ada aturan yang mewajibkan arah berselang-seling. Gate log terbaru ditampilkan sebagai status keluar/masuk terakhir.
- `POST /api/vehicles/:id/odometer` tetap memvalidasi odometer tidak mundur dan tanggal tidak di masa depan. `POST /api/vehicles/:id/services` memperbarui jadwal dan odometer sesuai aturan yang ada. Pengelolaan dokumen tetap hanya untuk Admin dan Branch Admin dalam cakupan.
- Management hanya dapat membaca data dalam cakupan, mengekspor CSV, dan melihat dashboard; seluruh mutasi termasuk pengingat ditolak 403.
- Pengingat in-app hanya untuk Admin dan Branch Admin, dengan kategori `MAINTENANCE` atau `DOCUMENT`, dan penerima tetap mengikuti aturan notifikasi yang ada tanpa referensi ke Masalah/Tindak Lanjut.
- Pesan error tetap memakai format `{ error, field?, details? }` dan status 400/401/403/404/409 yang sudah ada.

### Dokumentasi

- README memuat: gambaran scope v1 tanpa Masalah/Tindak Lanjut, 73 kendaraan master, setup lokal dengan libSQL, konfigurasi Turso dan Netlify, daftar environment, prosedur seed/reset, backup/restore, keep-alive, batasan paket gratis, smoke test, dan verifikasi rilis.
- Contoh environment di repository diperbarui dengan variabel Turso dan produksi tanpa nilai rahasia.

## Testing Decisions

- Tes yang baik hanya menguji perilaku eksternal yang teramati: respons HTTP, efek data yang terlihat lewat API, isi CSV, status redirect, dan teks halaman SSR. Tes tidak mengunci detail implementasi internal.
- **Seam utama dan satu-satunya untuk otomatisasi: HTTP API terhadap server yang berjalan**, memakai smoke test yang sudah ada dan diperluas. Pemeriksaan halaman SSR dilakukan melalui HTTP GET di skrip yang sama. Tidak ada framework unit test atau E2E browser baru di v1.
- Database uji terisolasi: smoke test dijalankan terhadap server dengan database libSQL lokal sementara atau database Turso khusus pengujian, lalu dibersihkan. Smoke test yang mengubah data tidak boleh dijalankan terhadap database produksi.
- Cakupan smoke test yang diperluas:
  - health check dan jumlah 73 kendaraan;
  - login empat peran, login gagal, logout, dan 401 untuk akses tanpa sesi;
  - cakupan peran dan matriks 403, termasuk Gate melihat semua kategori di cabangnya dan ditolak untuk mutasi terlarang;
  - siklus kendaraan: cek duplikat, registrasi, QR, rotasi, hapus, dan validasi input;
  - pemindaian QR dan Gate check-out/check-in beserta pembaruan odometer dan tampilan gate log terakhir;
  - dokumen, servis, dan validasi terkait;
  - endpoint Masalah/Tindak Lanjut mengembalikan 404 dan halaman terkait tidak tersedia;
  - laporan dan ekspor CSV bersih dari data modul yang dihapus;
  - pengingat in-app hanya untuk peran dan kategori yang diizinkan;
  - guard halaman SSR dan halaman 404;
  - pembersihan kendaraan uji di akhir sehingga jumlah kendaraan kembali ke 73.
- Smoke test memakai kredensial uji dari environment (`SMOKE_PASSWORD`) agar tidak bergantung pada kata sandi demo produksi. Basis URL dapat diarahkan lewat `SMOKE_BASE_URL` untuk preview; verifikasi produksi dibatasi pada pemeriksaan read-only atau database uji.
- Verifikasi manual di browser tetap dilakukan untuk hal yang tidak bisa dibuktikan lewat HTTP: izin kamera dan pemindaian QR di HTTPS, tampilan responsif, cetak kartu QR, dan alur check-out/check-in di ponsel.
- Prior art: smoke test end-to-end yang ada (17 seksi, helper permintaan HTTP, pemeriksaan status, dan pembersihan kendaraan sementara) dipertahankan sebagai pola; seksi Masalah/Tindak Lanjut dihapus dan ekspektasi jumlah kendaraan diperbarui dari data demo lama ke 73 kendaraan master.

## Out of Scope

- Unggah file fisik (scan STNK, foto kendaraan, bukti servis) dan penyimpanan Cloudflare R2; v1 hanya metadata dokumen sesuai ADR-0002 dan ADR-0004.
- Integrasi notifikasi eksternal WhatsApp/Email dan pengingat otomatis terjadwal; pengingat in-app dikirim manual.
- Migrasi ke Supabase Auth/Storage/PostgreSQL atau login SSO/OAuth.
- UI manajemen pengguna, reset kata sandi mandiri, verifikasi email, dan rate limiting login.
- Menambah framework unit test atau Playwright/E2E browser baru.
- Perubahan aturan domain di luar pembersihan scope dan migrasi database: ambang batas kesehatan, rumus jadwal servis, validasi odometer, dan aturan nomor polisi tetap.
- Migrasi data demo lama (Masalah, Tindak Lanjut, atau record contoh lama) ke database baru; database baru diisi dari seed final.
- Aplikasi mobile native, mode offline/PWA, multi-tenant, dan pembelian custom domain.
- Fitur baru di luar scope v1 yang tercantum di `INTENT.md`.

## Further Notes

- Database produksi berisi 73 kendaraan master dari data yang sudah dinormalisasi (duplikat plat dibersihkan, baris tanpa plat memakai `PENDING-*`, nilai KM/teks kotor dibersihkan). Seed harus mempertahankan hasil normalisasi tersebut.
- Gate check-out/check-in tidak memiliki aturan pergantian arah wajib; status terakhir ditampilkan apa adanya dan setiap pencatatan masuk ke audit log. Bila aturan itu dibutuhkan, buat keputusan domain baru.
- Akun awal seed mencakup empat peran utama dan akun cabang lain; di produksi kredensial awal harus diberikan dari secret operator, dan kartu akun demo tidak boleh tampil.
- Karena aplikasi berjalan di balik HTTPS Netlify, `NEXT_PUBLIC_APP_URL` wajib diisi agar QR tidak mengarah ke localhost atau origin internal. Perubahan domain berarti reprint label QR.
- Batasan gratis yang harus diingat: Turso mengarsipkan database setelah 10 hari tanpa aktivitas dan PITR gratis hanya 1 hari; Netlify Free memiliki batas 300 credit/bulan. Backup berkala dan keep-alive adalah bagian dari definisi selesai v1.
- Smoke test yang ada saat ini masih mengharapkan 16 kendaraan dan menguji Masalah/Tindak Lanjut; pembaruan smoke test adalah bagian dari pekerjaan, bukan pekerjaan terpisah di luar scope.
