# 01: Baseline smoke test 73 kendaraan & Gate check-out/check-in

**Spec:** `.scratch/vehiq-v1/spec.md` — User Stories 15, 37–43, 50–52, 54

**What to build:** `npm run test:smoke` yang diperluas menjadi verifikasi perilaku VehiQ v1 terhadap database uji terisolasi berisi 73 kendaraan: health melaporkan 73 kendaraan, Gate melihat dan memindai semua kategori kendaraan di cabangnya, Gate dapat mencatat check-out/check-in dan memperbarui odometer, sedangkan semua upaya Gate mengubah atau menghapus data master, dokumen, servis, pengingat, laporan, audit, dan QR ditolak 403. Perbaiki hanya bug produk yang menghalangi perilaku tersebut; jangan menambah fitur baru.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Smoke test dijalankan terhadap server dengan database uji terisolasi dan tidak menyisakan kendaraan, dokumen, servis, atau gate log uji setelah selesai; jumlah kendaraan kembali ke 73.
- [ ] Health check mengharapkan tepat 73 kendaraan, status `ok`, dan tetap berfungsi tanpa sesi.
- [ ] Login empat peran (`ADMIN`, `GATE`, `BRANCH_ADMIN`, `MANAGEMENT`), login gagal, logout, dan respons 401 untuk akses tanpa sesi diperiksa.
- [ ] Smoke test membuktikan Gate melihat seluruh kategori (`PERSONAL`, `OPERATIONAL`, `LOGISTIC`) di cabangnya dan tidak dapat melihat kendaraan cabang lain (403).
- [ ] Smoke test membuktikan Gate dapat memindai QR kendaraan semua kategori di cabangnya dan membuka QR Vehicle Passport.
- [ ] Smoke test membuktikan Gate dapat mencatat gate log `OUT` dan `IN` dengan nama pengemudi, tujuan, odometer, dan catatan; odometer kendaraan maju bila lebih besar; gate log terbaru tampil di passport dan detail kendaraan; aktivitas tercatat di audit log.
- [ ] Smoke test membuktikan Gate dapat memperbarui odometer, validasi odometer mundur dan tanggal masa depan ditolak, dan input tidak valid mengembalikan pesan yang jelas.
- [ ] Smoke test membuktikan Gate ditolak 403 untuk membuat/mengubah/menghapus kendaraan, mengelola dokumen, servis, pengingat, ekspor laporan, audit, dan rotasi QR.
- [ ] Smoke test membuktikan Management hanya dapat membaca data cakupannya dan ditolak 403 untuk seluruh mutasi, termasuk pengingat.
- [ ] Siklus kendaraan Admin (cekat duplikat nomor polisi tanpa membedakan huruf besar/kecil, registrasi, QR, rotasi QR, hapus) dan siklus dokumen/servis tetap lulus.
- [ ] Cakupan laporan CSV, guard halaman SSR, dan halaman 404 kustom tetap diperiksa lewat HTTP.
- [ ] `npm run build` lulus dengan TypeScript strict dan smoke test keluar dengan kode 0.
- [ ] Pengujian yang mengubah data dijalankan terhadap database uji terisolasi, bukan database produksi; `SMOKE_BASE_URL` dan `SMOKE_PASSWORD` tetap dapat diatur lewat environment.
