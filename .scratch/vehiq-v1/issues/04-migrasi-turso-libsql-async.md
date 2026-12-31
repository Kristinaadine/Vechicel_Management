# 04: Migrasi database ke libSQL/Turso async

**Spec:** `.scratch/vehiq-v1/spec.md` — User Stories 12–21, 50–51; ADR-0001

**What to build:** VehiQ memakai database libSQL melalui driver async `@libsql/client` menggantikan SQLite sinkron. Secara lokal aplikasi tetap berjalan tanpa setup memakai file libSQL lokal dan mengisi seed otomatis; di produksi aplikasi terhubung ke Turso lewat environment. Skema final tanpa tabel Masalah/Tindak Lanjut, seed idempotent berisi 4 cabang, akun awal, dan 73 kendaraan, seluruh transaksi tetap atomik, dan health melaporkan status koneksi beserta jumlah 73 kendaraan.

**Blocked by:** 03

**Status:** ready-for-agent

- [ ] Seluruh akses database (query, mutasi, autentikasi, health, halaman server, route handler, dan seed) memakai driver async; tidak ada lagi ketergantungan pada `node:sqlite`.
- [ ] Tanpa environment database, aplikasi berjalan lokal dengan file libSQL lokal, membuat skema secara idempotent, dan mengisi seed saat database kosong.
- [ ] Dengan `TURSO_DATABASE_URL` dan `TURSO_AUTH_TOKEN`, aplikasi terhubung ke Turso tanpa membutuhkan file database lokal.
- [ ] Skema final memuat tabel cabang, pengguna, kendaraan, dokumen, servis, gate log, scan log, notifikasi, dan audit log tanpa tabel Masalah/Tindak Lanjut.
- [ ] Seed mempertahankan hasil normalisasi data master: 73 kendaraan dengan 14 atribut, 4 cabang (`BRJ`, `BRA`, `BRK`, `BRY`), kategori `PERSONAL`/`OPERATIONAL`/`LOGISTIC`, nomor polisi unik tanpa membedakan huruf besar/kecil, dan penamaan sementara `PENDING-*`; data turunan contoh dibuat secukupnya.
- [ ] Seed idempotent: menjalankannya ulang tidak menggandakan cabang, pengguna, kendaraan, atau data turunan.
- [ ] Seed remote hanya berjalan lewat perintah eksplisit dan tidak dipicu otomatis oleh runtime server; perintah reset database hanya untuk database lokal dan menolak atau tidak menyentuh database remote.
- [ ] Pembuatan/perubahan kendaraan, servis, odometer, gate log, dokumen, dan rotasi QR tetap atomik dalam transaksi; kegagalan di tengah proses tidak menyisakan perubahan sebagian.
- [ ] Aturan domain dipertahankan: satu dokumen per jenis kecuali `OTHER`, odometer tidak boleh mundur, jadwal servis dihitung ulang saat servis ditambah/diubah/dihapus, status kesehatan kendaraan, dan tanggal memakai zona waktu Asia/Jakarta.
- [ ] Hasil query dinormalisasi ke tipe domain yang sama; ID dan angka tidak menjadi string atau BigInt yang bocor ke API.
- [ ] Health check melakukan query ringan, mengembalikan `{ status, app, vehicles, time }` dengan `vehicles` bernilai 73 pada seed segar, dan mengembalikan status gagal (503) bila database tidak dapat diakses.
- [ ] Seluruh halaman dan route handler menunggu operasi async dengan benar; `npm run build` lulus TypeScript strict dan tidak ada operasi database yang lupa di-await.
- [ ] Smoke test diperluas untuk health 73 kendaraan, alur kendaraan, dokumen, servis, gate log, rotasi QR, laporan CSV, dan guard SSR, lalu lulus terhadap database uji terisolasi; hasil smoke test tidak tercemar data lama.
- [ ] Dokumentasi singkat perintah seed dan reset lokal/remote ditambahkan agar operator dapat menyiapkan database Turso baru.
