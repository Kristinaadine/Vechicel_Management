# INTENT — VehiQ Vehicle Management System

Dokumen ini mendefinisikan tujuan produk (*product intent*), batasan ruang lingkup, aturan peran, dan keputusan arsitektur untuk **VehiQ VMS** berdasarkan hasil wawancara (`docs/grill-notes.md`).

---

## 1. Tujuan Utama (*Core Intent*)
Menyediakan sistem terpusat berbasis web yang dapat diakses lintas cabang melalui internet untuk:
1. **Kontrol Kepatuhan STNK & Jadwal Servis:** Memastikan tidak ada kendaraan yang terlambat perpanjangan STNK atau melewati jadwal servis (berdasarkan KM maupun tanggal).
2. **Kontrol Gerbang (*Security Gate*) Berbasis QR:** Mencatat pergerakan kendaraan **Keluar / Masuk (*Check-out / Check-in*)** beserta nama pengemudi/tujuan dan pembaruan **Odometer (KM)** melalui pemindaian QR Code di pos jaga.

### Fungsi Pendukung
- **Sentralisasi 14 Atribut Data Master** kendaraan lintas 4 cabang (`BRJ`, `BRA`, `BRK`, `BRY`).
- **Monitoring & Laporan Kepatuhan** (dashboard ringkasan & ekspor CSV) untuk Management.

---

## 2. Pengguna & Hak Akses (*RBAC*)

| Peran | Cakupan Cabang | Hak Akses Utama |
| :--- | :--- | :--- |
| **Admin (`ADMIN`)** | Semua cabang | Akses penuh: kelola master data, dokumen STNK, servis, rotasi QR, pengguna, dan audit log. |
| **Branch Admin (`BRANCH_ADMIN`)** | Cabang sendiri | Kelola data master kendaraan, dokumen STNK, catatan servis, dan odometer di cabangnya. |
| **Security Gate (`GATE`)** | Cabang sendiri | Scan QR untuk **semua kategori** (`OPERATIONAL`, `LOGISTIC`, `PERSONAL`): melihat ringkasan unit, mencatat **Keluar/Masuk (*Check-out/Check-in*)**, dan memperbarui **Odometer (KM)**. **Tidak boleh** mengedit/menghapus data master atau dokumen. |
| **Management (`MANAGEMENT`)** | Semua cabang | *Read-only* monitoring dashboard, kepatuhan cabang, dan ekspor laporan CSV. |

---

## 3. Batasan Ruang Lingkup (*Scope*)

### Termasuk dalam Scope (*In-Scope*)
- Manajemen 14 atribut Data Master kendaraan (`Plate Number`, `User/Owner`, `Category`, `Branch`, `Merk`, `Model`, `Color`, `Year`, `Vendor Service`, `Due Date STNK`, `Last/Next Service KM`, `Last/Next Service Date`).
- Pemantauan jatuh tempo STNK & jadwal servis via **peringatan/badge & daftar prioritas di Dashboard web**.
- QR Vehicle Passport (`/scan/[token]`) yang **wajib login akun internal** untuk scan dan update.
- Pencatatan **Gate Check-out / Check-in** (status keluar/masuk, pengemudi, tujuan, dan KM).
- Validasi **Nomor Polisi unik**, dengan dukungan kode sementara (`PENDING-*`) untuk unit baru yang belum memiliki plat.

### Di luar Scope (*Out-of-Scope*)
- **Modul Laporan Masalah (*Issues*)** — dihilangkan agar alur tetap ringkas.
- **Modul Tindak Lanjut (*Follow-Up*)** — dihilangkan dari aplikasi.
- **Akses Publik/Driver tanpa login** pada halaman QR Passport.
- **Integrasi Notifikasi Eksternal** (WhatsApp/Email) pada v1.
- **Unggah file dokumen fisik** (scan STNK, foto, bukti servis) — v1 hanya menyimpan metadata dokumen; file fisik direncanakan di Cloudflare R2 (ADR-0002).

---

## 4. Keputusan Arsitektur (*Architecture Decisions*)

Keputusan arsitektur dicatat sebagai ADR di [`docs/adr/`](docs/adr/):

| ADR | Keputusan |
| :--- | :--- |
| [ADR-0001](docs/adr/0001-hosting-netlify-turso.md) | **Hosting & database:** aplikasi Next.js di **Netlify Free**, database di **Turso Free** (kompatibel SQLite); menggantikan rencana deployment intranet/SQLite lokal. Kode masih memakai SQLite lokal sampai tiket migrasi dikerjakan. |
| [ADR-0002](docs/adr/0002-object-storage-r2.md) | **File fisik:** bila fitur unggah ditambahkan, file disimpan di **Cloudflare R2 Free** (bucket privat, presigned URL); database hanya menyimpan metadata. |
| [ADR-0003](docs/adr/0003-auth-session-kustom.md) | **Autentikasi & QR:** cookie sesi kustom `vehiq_session` (HMAC) + password `scrypt`; QR berisi token buram dan wajib login; belum memakai Supabase Auth. |
| [ADR-0004](docs/adr/0004-scope-v1.md) | **Scope v1 & data master:** 14 atribut + kategori/cabang, dokumen/STNK, servis/odometer, Gate check-out/in, laporan, audit; tanpa Masalah/Tindak Lanjut; nomor polisi unik (`COLLATE NOCASE`) + prefix `PENDING-*`. |

---

## 5. Rencana Eksekusi Penyesuaian Prototype
Agar *prototype* saat ini selaras 100% dengan `INTENT.md`:
1. **Fase 1 — Pembersihan Scope:** Hapus modul & menu *Masalah* serta *Follow-Up* dari UI dan navigasi. *(masih berjalan)*
2. **Fase 2 — Penyesuaian Akses Gate:** Buka akses baca ringkasan, scan QR, dan update odometer bagi `GATE` untuk seluruh kategori (`OPERATIONAL`, `LOGISTIC`, `PERSONAL`) di cabangnya, sambil membatasi edit/hapus master data untuk `GATE`.
3. **Fase 3 — Fitur Gate Keluar/Masuk (*Check-out / Check-in*):** Tambahkan tabel/log pergerakan gerbang (status `OUT` / `IN`, pengemudi, tujuan, odometer) pada halaman Scan & Passport QR.
