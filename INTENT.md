# INTENT — VehiQ Vehicle Management System

Dokumen ini mendefinisikan tujuan produk (*product intent*), batasan ruang lingkup, aturan peran, dan keputusan arsitektur untuk **VehiQ VMS** berdasarkan hasil wawancara (`docs/grill-notes.md`).

---

## 1. Tujuan Utama (*Core Intent*)
Menyediakan sistem terpusat berbasis web intranet untuk:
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
- **Integrasi Notifikasi Eksternal** (WhatsApp/Email) pada tahap percobaan intranet awal.

---

## 4. Keputusan Arsitektur (*Architecture Decisions*)
- **ADR-01 (Deployment Awal):** Aplikasi dijalankan di **jaringan intranet kantor pusat** menggunakan Node.js/Next.js + **SQLite** (`data/vehiq.db`) sebagai database lokal yang mudah di-backup.
- **ADR-02 (Autentikasi QR):** QR Code berisi token unik (`/scan/[token]`), tetapi seluruh pembacaan data dan aksi pembaruan tetap memerlukan sesi login internal.
- **ADR-03 (Data Master):** Nomor polisi bersifat unik (`COLLATE NOCASE`); unit baru tanpa plat menggunakan prefix `PENDING-*` hingga plat resmi terbit.

---

## 5. Rencana Eksekusi Penyesuaian Prototype
Agar *prototype* saat ini selaras 100% dengan `INTENT.md`:
1. **Fase 1 — Pembersihan Scope:** Hapus modul & menu *Masalah* serta *Follow-Up* dari UI dan navigasi.
2. **Fase 2 — Penyesuaian Akses Gate:** Buka akses baca ringkasan, scan QR, dan update odometer bagi `GATE` untuk seluruh kategori (`OPERATIONAL`, `LOGISTIC`, `PERSONAL`) di cabangnya, sambil membatasi edit/hapus master data untuk `GATE`.
3. **Fase 3 — Fitur Gate Keluar/Masuk (*Check-out / Check-in*):** Tambahkan tabel/log pergerakan gerbang (status `OUT` / `IN`, pengemudi, tujuan, odometer) pada halaman Scan & Passport QR.
