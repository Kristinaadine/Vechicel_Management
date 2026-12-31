# 06: Deploy Netlify Free + Turso remote + QR produksi

**Spec:** `.scratch/vehiq-v1/spec.md` — User Stories 22–30, 49, 53–55; ADR-0001, ADR-0003

**What to build:** VehiQ live di URL HTTPS Netlify Free dengan database Turso Free berisi 73 kendaraan. Environment produksi terpasang di Netlify, login/logout, QR Passport, pemindai kamera, gate check-out/check-in, dan cetak kartu QR berjalan di domain produksi. Tiket ini memerlukan akses akun Netlify, Turso, dan GitHub Anda untuk provisioning serta verifikasi.

**Blocked by:** 05

**Status:** ready-for-human

- [ ] Situs Netlify terhubung ke repository GitHub dan deploy produksi dari branch `main` berhasil dengan runtime Node.
- [ ] Database Turso Free dibuat dan diinisialisasi dengan skema final serta seed 73 kendaraan; tidak ada data demo Masalah/Tindak Lanjut.
- [ ] Environment produksi di Netlify berisi `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `AUTH_SECRET`, `COOKIE_SECURE=true`, dan `NEXT_PUBLIC_APP_URL` berupa origin HTTPS produksi; tidak ada secret yang di-commit ke repository.
- [ ] Preview dan produksi memakai database atau kredensial yang terpisah.
- [ ] `GET /api/health` di URL produksi mengembalikan status `ok` dan 73 kendaraan, serta dapat diakses publik tanpa membocorkan data kendaraan atau data pribadi.
- [ ] Login dan logout empat peran berhasil di URL produksi; halaman yang membutuhkan sesi mengalihkan ke login dan halaman 404 kustom bekerja.
- [ ] QR yang mengarah ke `/scan/<token>` menggunakan origin HTTPS produksi dan memerlukan login; Admin dapat mencetak/mengunduh kartu QR; rotasi QR membatalkan token lama.
- [ ] Pemindai kamera bekerja melalui HTTPS di perangkat yang didukung, dan unggah gambar QR atau input manual tetap berfungsi sebagai fallback.
- [ ] Alur Gate check-out/check-in dan pembaruan odometer berjalan di produksi; Gate tidak dapat mengubah/menghapus data master atau dokumen.
- [ ] Verifikasi rilis di produksi hanya melakukan pemeriksaan read-only atau memakai database uji; smoke test yang mengubah data dijalankan terhadap database uji terisolasi melalui `SMOKE_BASE_URL`.
- [ ] Verifikasi manual di browser dilakukan untuk login tiap peran, pemindaian QR lewat HTTPS, check-out/check-in di ponsel, tampilan responsif, dan cetak kartu QR.
- [ ] Catatan rilis mencatat URL produksi, prosedur rollback/deploy ulang, dan peringatan bahwa perubahan domain mengharuskan pembaruan `NEXT_PUBLIC_APP_URL` serta pencetakan ulang label QR.
- [ ] Batasan paket gratis (Netlify 300 credit/bulan, Turso arsip setelah 10 hari idle, PITR 1 hari) dikonfirmasi dan menjadi masukan untuk tiket 07.
