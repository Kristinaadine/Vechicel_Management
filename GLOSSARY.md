# GLOSSARY — VehiQ VMS

Daftar istilah resmi domain **Vehicle Management System** agar konsisten antara bisnis, data master, dan kode aplikasi.

---

## 1. Kategori Kendaraan (*Category*)
- **`OPERATIONAL` (Operasional):** Kendaraan dinas / pool perusahaan yang digunakan untuk aktivitas operasional harian cabang.
- **`LOGISTIC` (Logistik):** Armada angkutan barang/distribusi (misal: Hino Dutro, Hino Ranger).
- **`PERSONAL` (Pribadi):** Kendaraan pribadi / fasilitas pimpinan atau karyawan yang administrasi STNK/servisnya ikut dipantau perusahaan.

## 2. Cabang (*Branch*)
Kode cabang resmi pada sistem:
- **`BRJ`** — Cabang BRJ
- **`BRA`** — Cabang BRA
- **`BRK`** — Cabang BRK
- **`BRY`** — Cabang BRY

## 3. 14 Atribut Data Master Kendaraan
1. **Plate Number (`plate_number`):** Nomor polisi unik kendaraan (atau `PENDING-<no>` jika unit baru belum berplat).
2. **User / Name / Owner (`assigned_user_name`):** Nama pemegang, penanggung jawab, atau unit pengguna (`Operational`, `Logistic`, nama staf).
3. **Category (`ownership_type`):** Kategori kendaraan (`PERSONAL`, `OPERATIONAL`, `LOGISTIC`).
4. **Branch (`branch_id`):** Cabang penempatan unit (`BRJ`, `BRA`, `BRK`, `BRY`).
5. **Merk / Brand (`brand`):** Merek pabrikan (Toyota, Daihatsu, Honda, Hino, BYD, dll.).
6. **Model (`model`):** Tipe/model kendaraan (Avanza, Innova, Dutro, Ranger, Denza, dll.).
7. **Color (`color`):** Warna fisik kendaraan.
8. **Year (`year`):** Tahun pembuatan kendaraan (opsional / boleh kosong jika belum tercatat).
9. **Vendor Service (`vendor_service`):** Bengkel langganan atau vendor servis resmi unit tersebut.
10. **Due Date STNK (`documents.expiry_date`):** Tanggal jatuh tempo perpanjangan STNK.
11. **Last Service KM (`last_service_odometer`):** Angka odometer (KM) saat servis terakhir dilakukan.
12. **Next Service KM (`next_service_odometer`):** Target odometer (KM) untuk jadwal servis berikutnya.
13. **Last Service Date (`last_service_date`):** Tanggal pelaksanaan servis terakhir.
14. **Next Service Date (`next_service_date`):** Tanggal target jadwal servis berikutnya.

## 4. Status Kesehatan & Gerbang
- **`OK` (Aman):** Jadwal servis dan masa berlaku STNK masih di atas ambang pengingat.
- **`DUE_SOON` (Jatuh Tempo Dekat):** STNK atau servis mendekati batas jatuh tempo (dalam jendela pengingat, misal H-30 atau sisa KM mendekati target).
- **`OVERDUE` (Terlambat / Kedaluwarsa):** STNK sudah melewati tanggal jatuh tempo atau odometer/tanggal servis sudah terlewat.
- **Gate Check-out (`OUT`):** Pencatatan kendaraan keluar dari area/pool cabang melalui pos Security Gate (mencatat pengemudi, tujuan, dan KM keluar).
- **Gate Check-in (`IN`):** Pencatatan kendaraan kembali masuk ke area/pool cabang melalui pos Security Gate (mencatat KM masuk).
