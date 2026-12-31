# VehiQ VMS — Grill & Intent Interview Notes

Catatan wawancara terstruktur (`grill-with-docs`) untuk merumuskan **Intent**, **Scope**, **Glossary**, dan **Keputusan Arsitektur** aplikasi Vehicle Management System (**VehiQ VMS**) sebelum masuk ke tahap pengembangan lanjutan.

- **Tanggal Mulai:** 2026-12-29
- **Status:** Selesai (3 Putaran) → dirangkum ke `INTENT.md` & `GLOSSARY.md`

---

## Putaran 1: Tujuan Utama, Scope Fitur, Akses QR, & Infrastruktur

### Pertanyaan
1. **Masalah utama & pengguna inti:** Dari peran yang ada (`Admin`, `Branch Admin`, `Security Gate`, `Management`), siapa pengguna harian paling krusial dan masalah utama apa yang ingin diselesaikan?
2. **Batasan fitur (*Scope*):** Apakah modul *Masalah* & *Tindak Lanjut (Follow-Up)* ingin dihilangkan seluruhnya agar fokus ke Master Data (14 atribut), Dokumen/STNK, Servis/Odometer, dan QR Scan, atau sebagian masih dipertahankan?
3. **Akses Scan QR di lapangan:** Siapa yang boleh memindai & memperbarui data lewat QR (hanya petugas internal yang login, atau termasuk pengemudi/pemegang kendaraan)?
4. **Target deployment & skala:** Aplikasi akan dijalankan secara lokal/intranet kantor atau di-host online untuk akses multi-cabang (`BRJ`, `BRA`, `BRK`, `BRY`)?

### Jawaban & Keputusan (Putaran 1)
1. **Fungsi Utama vs Pendukung:**
   - **Fungsi Utama:** (a) Kontrol jatuh tempo STNK & jadwal servis/KM agar tidak terlewat, dan (b) Pencatatan odometer & keluar-masuk unit di pos Security Gate.
   - **Fitur Pendukung:** Monitoring & laporan kepatuhan armada untuk Management serta sentralisasi 14 atribut Master Data lintas 4 cabang (`BRJ`, `BRA`, `BRK`, `BRY`).
2. **Batasan Scope:** Hapus semua modul **Masalah** dan **Tindak Lanjut (Follow-Up)**; fokus penuh ke **Master Data, Dokumen/STNK, Servis, Odometer, & QR**.
3. **Akses QR:** Wajib login akun internal (`Gate` / `Branch Admin` / `Admin`) untuk melakukan scan & pembaruan data.
4. **Infrastruktur Awal:** Dijalankan di **jaringan intranet kantor pusat** terlebih dahulu sebagai percobaan awal (SQLite + server lokal sudah memadai untuk tahap ini).

---

## Putaran 2: Aturan Bisnis, Gate Check-in/Out, & Validasi Data

### Pertanyaan
1. **Hak akses Security Gate terhadap kategori `PERSONAL`:** Apakah Gate tetap dibatasi hanya untuk `OPERATIONAL` & `LOGISTIC`, atau boleh scan/catat KM unit `PERSONAL` juga?
2. **Pencatatan Keluar-Masuk di Gate:** Apakah cukup `Scan QR + Update Odometer` (seperti sekarang), atau perlu pencatatan status eksplisit **Keluar / Masuk (Check-out / Check-in)** di pos Gate?
3. **Validasi Nomor Polisi & Data Master:** Apakah sistem ke depan wajib menolak plat nomor kosong/duplikat, atau tetap izinkan status sementara untuk unit baru?
4. **Pengingat STNK & Servis:** Untuk tahap percobaan intranet, apakah cukup notifikasi/peringatan di dashboard web, atau perlu integrasi WhatsApp/Email?

### Jawaban & Keputusan (Putaran 2)
1. **Hak Akses Security Gate:** Gate boleh scan & catat KM untuk **semua kategori** (`OPERATIONAL`, `LOGISTIC`, dan `PERSONAL`) di cabangnya.
2. **Alur Keluar-Masuk di Gate:** Diperlukan pencatatan eksplisit **Keluar / Masuk (Check-out / Check-in)** beserta nama pengemudi/tujuan saat scan di pos Gate.
3. **Validasi Nomor Polisi:** Nomor polisi wajib unik (data duplikat/kosong di master awal akan dibersihkan), namun tersedia opsi **"Belum Ada Plat"** (`PENDING-*`) untuk unit baru.
4. **Pengingat STNK & Servis:** Untuk tahap percobaan intranet, cukup menggunakan peringatan/badge dan daftar prioritas di Dashboard web (belum perlu WhatsApp/Email).

---

## Putaran 3: Batas Hak Akses Gate & Langkah Eksekusi

### Jawaban & Keputusan (Putaran 3)
1. **Batas Hak Akses Security Gate:** Gate hanya boleh **melihat ringkasan, mencatat Keluar/Masuk, dan memperbarui odometer (KM)** di cabangnya — **tidak boleh** mengedit/menghapus data master kendaraan maupun dokumen STNK.
2. **Rencana Lanjutan:** Menyusun `INTENT.md` dan `GLOSSARY.md` terlebih dahulu, lalu mengeksekusi penyesuaian kode secara bertahap.
