# Scope v1 dan aturan data master

Scope v1 VehiQ mencakup 14 atribut data master kendaraan (termasuk kategori `PERSONAL`/`OPERATIONAL`/`LOGISTIC` dan cabang `BRJ`/`BRA`/`BRK`/`BRY`), metadata dokumen/STNK, servis dan odometer, Gate check-out/check-in untuk semua kategori di cabang pengguna, dashboard, laporan CSV, dan audit log. Modul **Masalah (Issues)** dan **Tindak Lanjut (Follow-Up)** dihapus dari aplikasi; notifikasi eksternal (WhatsApp/Email) dan unggah file fisik tidak termasuk v1. Nomor polisi unik tanpa membedakan huruf besar/kecil (`COLLATE NOCASE`); unit baru tanpa nomor polisi memakai prefix `PENDING-*`.

## Considered Options

- **Mempertahankan modul Masalah/Tindak Lanjut** — ditolak agar alur tetap ringkas dan fokus pada kepatuhan STNK/servis serta gerbang.
- **Mengizinkan nomor polisi ganda/kosong** — ditolak karena merusak identitas kendaraan dan QR passport.
- **Membatasi Gate hanya untuk kendaraan operasional** — ditolak; Gate boleh scan semua kategori di cabangnya, tetapi tidak boleh mengedit/menghapus data master maupun dokumen.

## Consequences

- Route, UI, query, seed, laporan/ekspor, dan reminder yang masih mereferensikan Masalah/Tindak Lanjut perlu dibersihkan.
- Gate hanya boleh scan, mencatat check-out/check-in, dan memperbarui odometer; izin edit/hapus master data dan dokumen harus dicabut di server.
