# VehiQ — Vehicle Management System

**VehiQ** adalah sistem manajemen kendaraan berbasis web (database + aplikasi) dengan **QR Vehicle Passport** sebagai inti. Setiap kendaraan mendapat kartu QR yang ketika dipindai membuka *passport* kendaraan berisi data *live* dari database — odometer, jadwal servis, dokumen, masalah, dan tindak lanjut — sekaligus menjadi pintu masuk pembaruan data di lapangan sesuai hak akses.

- **Stack:** Next.js 16 (App Router) · React 19 · TypeScript (strict) · Tailwind CSS 4 · SQLite (`node:sqlite`, built-in Node) · Zod · `qrcode` · `@zxing/browser`
- **Bahasa antarmuka:** Indonesia
- **Database:** file SQLite lokal (`data/vehiq.db`), otomatis dibuat & di-*seed* saat pertama kali diakses

---

## 1. Latar belakang & tujuan

**Masalah.** Pencatatan kendaraan operasional dan pribadi biasanya tersebar di spreadsheet, buku servis, dan grup chat. Akibatnya:

- Security gate kesulitan memverifikasi kendaraan yang keluar-masuk dan mencatat odometer terbaru.
- Servis terlewat karena odometer/tanggal tidak dipantau, dan odometer tidak pernah diperbarui di lapangan.
- Masa berlaku STNK, pajak, asuransi, dan uji kir terlewat tanpa peringatan.
- Masalah kendaraan dari lapangan tidak tercatat rapi dan tidak ada penanggung jawab tindak lanjut.
- Manajemen tidak punya gambaran kepatuhan armada lintas cabang.

**Tujuan.**

1. Satu sumber kebenaran untuk data kendaraan, dokumen, servis, odometer, masalah, dan tindak lanjut.
2. **QR Vehicle Passport** sebagai identitas digital kendaraan: satu tempelan QR, data selalu *live*, dapat dirotasi bila bocor.
3. Alur registrasi yang mencegah duplikasi nomor polisi dan memastikan STNK tercatat sebelum QR diterbitkan.
4. Alur monitoring & pemeliharaan: identifikasi kendaraan → perbarui odometer → evaluasi jadwal servis → beri notifikasi & catat tindak lanjut.
5. Hak akses berbasis peran yang ketat (ditegakkan di server, bukan hanya di UI), termasuk pembatasan per cabang dan kepemilikan kendaraan.
6. Laporan kepatuhan dan ekspor CSV untuk manajemen, serta jejak audit untuk administrator.

---

## 2. Fitur utama

| Area | Fitur |
|---|---|
| **QR Vehicle Passport** | Pemindaian kamera (`@zxing/browser`), unggah foto QR, input manual nomor polisi/token/URL; halaman passport *standalone* yang responsif; kartu QR siap cetak (A4) & unduh PNG; rotasi token QR (khusus Admin) yang langsung menonaktifkan QR lama. |
| **Registrasi kendaraan** | Wizard 3 tahap: informasi kendaraan (dengan saran otomatis target servis & tanggal) → verifikasi duplikat nomor polisi + STNK wajib + dokumen opsional (pajak, asuransi, uji kir) → QR terbit. |
| **Dashboard** | Ringkasan peran: jumlah kendaraan, perlu tindakan, jatuh tempo dekat, tindak lanjut aktif, prioritas tindakan, dokumen perlu perhatian, kesehatan armada (donut), sebaran per cabang, aktivitas terbaru. |
| **Kendaraan** | Daftar + filter (pencarian, kepemilikan, status kesehatan), detail dengan tab (Ringkasan, Servis & Odometer, Dokumen, Masalah, QR & Scan), edit, hapus (dengan konfirmasi). |
| **Pemeliharaan** | Tab **Jadwal Servis** (kartu servis dengan odometer, target, progres, aksi cepat: update odometer, catat servis, ingatkan, tindak lanjut) dan **Laporan Masalah** (filter status/tingkat, ubah status & catatan penyelesaian). |
| **Dokumen** | Ringkasan berlaku / segera habis / kedaluwarsa, filter jenis & status, tambah/edit/hapus dokumen, pengingat per dokumen (default H-30). |
| **Tindak Lanjut** | Tugas perbaikan/dokumen/masalah dengan kategori, PIC, tenggat, status (Terbuka / Dikerjakan / Selesai); notifikasi in-app ke PIC & pembuat. |
| **Pengingat** | Kirim pengingat in-app ke admin cabang & security gate kendaraan terkait (tercatat di log aktivitas). |
| **Notifikasi** | Lonceng notifikasi dengan jumlah belum dibaca, tandai satu / semua dibaca. |
| **Laporan** | KPI kepatuhan pemeliharaan & dokumen, tabel kepatuhan per cabang, komposisi kepemilikan, daftar kendaraan prioritas, ekspor CSV (`fleet`, `maintenance`, `documents`, UTF-8 BOM). |
| **Log Aktivitas** | Jejak audit seluruh perubahan (kendaraan, servis, odometer, dokumen, masalah, tindak lanjut, pengingat, rotasi QR, pemindaian) — khusus Admin. |
| **Keamanan** | Sesi cookie `httpOnly` bertanda tangan HMAC, kata sandi di-hash `scrypt`, validasi input Zod di server, otorisasi per peran/cabang/kepemilikan di setiap endpoint. |

---

## 3. Peran & hak akses

| Kemampuan | ADMIN | BRANCH_ADMIN | GATE | MANAGEMENT |
|---|---|---|---|---|
| Melihat kendaraan | Semua cabang | Cabang sendiri (operasional + pribadi) | Cabang sendiri, **operasional saja** | Semua cabang |
| Registrasi kendaraan | Semua cabang, semua kepemilikan | Cabang sendiri | **Operasional** di cabang sendiri | – |
| Edit kendaraan | ✔ | ✔ (cabang sendiri) | ✔ (operasional cabang sendiri) | – |
| Hapus kendaraan | ✔ | – | ✔ (operasional cabang sendiri) | – |
| Update odometer | ✔ | ✔ | ✔ | – |
| Catat servis | ✔ | ✔ | ✔ (tambah saja) | – |
| Hapus catatan servis | ✔ | ✔ | – | – |
| Kelola dokumen (tambah/edit/hapus) | ✔ | ✔ | – | – |
| Lihat dokumen | ✔ | ✔ | ✔ (operasional cabang) | ✔ |
| Laporkan masalah | ✔ | ✔ | ✔ | – |
| Ubah status masalah / resolusi | ✔ | ✔ | – | ✔ |
| Tindak lanjut (buat/edit/selesai) | ✔ | ✔ (cabang sendiri) | – | ✔ (semua cabang) |
| Kirim pengingat | ✔ | ✔ | – | ✔ |
| Rotasi token QR | ✔ | – | – | – |
| Laporan & ekspor CSV | ✔ | – | – | ✔ |
| Log aktivitas (audit) | ✔ | – | – | – |

Catatan penting:

- **Security Gate** hanya melihat/mengelola kendaraan **operasional** di cabangnya. Kendaraan pribadi di cabang yang sama tidak terlihat dan tidak dapat dipindai (403).
- Pembatasan cabang berlaku di semua lapisan: daftar kendaraan, detail, dokumen, tindak lanjut, laporan, dan pemindaian QR. Membuka kendaraan cabang lain lewat URL akan diarahkan kembali ke dashboard.
- Menu sidebar, tombol aksi, dan halaman dilindungi sesuai peran; namun sumber kebenarannya tetap pengecekan di server (`lib/permissions.ts`, `lib/mutations.ts`).

---

## 4. Alur utama

### 4.1 Registrasi kendaraan

```
Isi data kendaraan ──► Validasi klien ──► Verifikasi (server)
  identitas, cabang,                     ├─ Cek duplikat nomor polisi (GET /api/vehicles/check)
  pengguna, odometer & jadwal            ├─ STNK wajib + dokumen opsional
        │                                └─ Ringkasan checklist
        └──────────── kembali ◄──────────────┘
                                               │ semua valid
                                               ▼
                     POST /api/vehicles  ──► kendaraan + dokumen + QR token (16 char)
                                               │
                                               ▼
                         QR terbit: tautan /scan/<token>, unduh PNG, cetak label,
                         buka detail kendaraan
```

- Format nomor polisi dinormalisasi otomatis (`b1284kzj` → `B 1284 KZJ`).
- Nomor polisi duplikat → `409` dengan `field: "plateNumber"`; wizard kembali ke langkah verifikasi dan menampilkan kendaraan yang sudah terdaftar.
- STNK wajib diisi (nomor minimal 5 karakter + tanggal berlaku). Pajak, Asuransi, dan Uji Kir opsional saat registrasi.
- Target servis berikutnya disarankan otomatis: `odometer + interval km` dan `hari ini + interval bulan`.

### 4.2 Monitoring & pemeliharaan (QR sebagai passport)

```
Scan QR / unggah gambar / input plat  ──►  POST /api/scan  ──►  /scan/<token>?via=<metode>
                                              │
        ┌─────────────────────────────────────┼────────────────────────────────────┐
        ▼                                     ▼                                    ▼
  Token valid &                       Kendaraan di luar                    Token tidak ada
  dalam cakupan                       cakupan (403)                        (404)
        │
        ▼
  Vehicle Passport (data live): identitas, status kesehatan, odometer,
  jadwal servis, dokumen, masalah, riwayat servis, PIC, tindak lanjut
        │
        ├─ Update Odometer ──► POST /api/vehicles/:id/odometer
        │      • validasi: ≥ pembacaan terakhir, tanggal ≤ hari ini (WIB)
        │      • tercatat sebagai sumber QR_SCAN, odometer kendaraan diperbarui
        │      • dievaluasi ulang terhadap target servis → Overdue / Jatuh Tempo Dekat / Aman
        │
        ├─ Catat Servis ─────► POST /api/vehicles/:id/services
        │      • catatan terbaru memperbarui servis terakhir, tanggal servis berikutnya
        │        (+interval bulan) dan target odometer (+interval km)
        │      • bila odometer servis > odometer saat ini, dibuat pembacaan SERVICE & odometer maju
        │
        └─ Laporkan Masalah ─► POST /api/vehicles/:id/issues
               • notifikasi ke Branch Admin cabang (kecuali pelapor)
               • Management / Branch Admin menindaklanjuti: OPEN → IN_REVIEW → RESOLVED
                 (wajib catatan penyelesaian) → notifikasi ke pelapor
```

Setiap pemindaian yang membuka passport dicatat di `scan_logs` **dan** `activity_logs` (aksi `qr.scan`). Saat scanner meneruskan pengguna ke `/scan/<token>?via=<metode>`, passport tidak mencatat log kedua kali; akses langsung ke tautan passport dicatat sebagai `QR_URL`.

### 4.3 Evaluasi pemeliharaan & kesehatan

- **Servis** (`lib/health.ts`):
  - `OVERDUE` — sisa jarak ≤ 0 km **atau** tanggal servis berikutnya sudah lewat.
  - `DUE_SOON` — sisa ≤ 1.000 km **atau** ≤ 30 hari.
  - `OK` — selain itu.
  - `INACTIVE` — status unit `INACTIVE`.
- **Dokumen** — dihitung per dokumen dari `expiry_date` dan `reminder_days` (default 30 hari): `OVERDUE` (sudah lewat), `DUE_SOON` (≤ hari pengingat), `OK`.
- **Kesehatan armada** = level terburuk antara servis dan dokumen.
- Semua perbandingan tanggal memakai zona waktu **Asia/Jakarta (WIB)**.

### 4.4 Notifikasi & pengingat

| Kejadian | Penerima |
|---|---|
| Masalah baru dilaporkan | Branch Admin cabang kendaraan (kecuali pelapor) |
| Status masalah berubah | Pelapor masalah (kecuali yang mengubah) |
| Tindak lanjut dibuat dengan PIC | PIC (kecuali pembuat) |
| Tindak lanjut diperbarui | PIC baru + pembuat tindak lanjut (kecuali aktor) |
| Pengingat dikirim | Branch Admin + Security Gate cabang kendaraan (kecuali pengirim); fallback ke Admin lain lalu pengirim sendiri |

---

## 5. Arsitektur QR

- **Isi QR** = URL `https://<origin>/scan/<qr_token>`. Token acak 16 karakter base64url (96-bit), unik per kendaraan. **Tidak ada data kendaraan/pribadi yang tertanam di QR** — hanya tautan buram.
- Origin diambil dari `NEXT_PUBLIC_APP_URL` bila diatur; jika tidak, dari header request (`lib/origin.ts`). Untuk produksi di balik proxy, set `NEXT_PUBLIC_APP_URL=https://domain-anda`.
- **Data selalu live**: `/scan/[token]` memanggil `POST /api/scan` untuk me-resolve token → memeriksa cakupan pengguna → mengembalikan data kendaraan terbaru. Passport adalah halaman *standalone* (tanpa sidebar) agar nyaman di ponsel.
- **Rotasi QR** (Admin): `POST /api/vehicles/:id/rotate-qr` mengganti `qr_token`. QR lama langsung tidak dikenali (404); riwayat scan lama tetap tersimpan.
- **Gambar QR** dibuat di server dengan pustaka `qrcode` (PNG 900px, warna `#0E2A2B` di atas putih):
  - `GET /api/vehicles/:id/qr?format=json` → `{ url, token, plateNumber }`
  - `GET /api/vehicles/:id/qr?v=<token>` → PNG (dengan `&download=1` untuk unduhan)
- **Halaman cetak** `/vehicles/:id/qr`: kartu stiker siap cetak A4 (ukuran & warna dipertahankan saat dicetak, elemen kontrol disembunyikan lewat `@media print`).
- **Pemindai** `/scan`:
  - Kamera: `decodeFromConstraints` (kamera belakang), berhenti otomatis saat QR terbaca / komponen ditutup.
  - Unggah gambar: `decodeFromImageUrl` (JPG/PNG/WebP, maks 12 MB).
  - Manual: nomor polisi, token, atau URL `/scan/...`.
  - Setelah resolve, pengguna diarahkan ke passport dengan parameter `via` (`QR_CAMERA`, `QR_UPLOAD`, `QR_URL`, `MANUAL_PLATE`, `MANUAL_TOKEN`).

---

## 6. Akun demo

Semua akun memakai kata sandi yang sama: **`Vehiq#2026`**. Di halaman login, klik kartu akun demo untuk mengisi otomatis, lalu tekan **Masuk ke VehiQ**.

| Peran | Nama | Email | Cabang | Cakupan singkat |
|---|---|---|---|---|
| Administrator / IT | Raka Pradipta | `admin@vehiq.id` | Semua | Akses penuh + rotasi QR + log aktivitas |
| Security Gate | Yusuf Hidayat | `gate@vehiq.id` | Jakarta | Scan QR, kendaraan operasional Jakarta, odometer, servis, lapor masalah |
| Branch Admin | Sinta Maharani | `branch@vehiq.id` | Jakarta | Kelola kendaraan, dokumen, servis, masalah, tindak lanjut Jakarta |
| Management / Leader | Dewi Anggraini | `mgmt@vehiq.id` | Semua | Pantau seluruh cabang, tindak lanjut, pengingat, laporan & ekspor CSV |

Tersedia 6 pengguna lain (Branch Admin Surabaya/Bandung/Medan dan Security Gate Surabaya/Bandung/Medan) untuk skenario lintas cabang — lihat `lib/seed.ts`.

**Data demo** (relatif terhadap tanggal saat database dibuat, WIB):

- 4 cabang: Jakarta (JKT), Surabaya (SBY), Bandung (BDG), Medan (MDN).
- 16 kendaraan: Jakarta 8 (5 operasional + 3 pribadi), Surabaya 4, Bandung 2, Medan 2 — dengan campuran status kesehatan (Overdue, Jatuh Tempo Dekat, Aman), termasuk contoh `B 1284 KZJ` (Toyota Avanza, Jakarta, Overdue servis) dan `B 9021 KZJ`.
- Dokumen (STNK, pajak, asuransi, uji kir) dengan berbagai masa berlaku, masalah kendaraan (terbuka/ditinjau/selesai), tindak lanjut, notifikasi, riwayat odometer & servis, log scan, dan log aktivitas.

> Data demo bersifat relatif terhadap tanggal seed. Setelah beberapa hari, status "Jatuh Tempo Dekat" bisa berubah menjadi "Overdue" — jalankan `npm run db:reset` untuk menyegarkan data.

---

## 7. Menjalankan aplikasi

**Prasyarat:** Node.js **22.5+** (diuji pada Node 26.13, Windows). Aplikasi memakai modul bawaan `node:sqlite`, jadi tidak perlu server database terpisah. Di Windows PowerShell yang memblokir `npm.ps1`, gunakan `npm.cmd` / `npx.cmd`.

```powershell
# 1. Install dependensi
npm.cmd install

# 2. (Opsional) siapkan environment
Copy-Item .env.example .env.local

# 3. Jalankan mode pengembangan
npm.cmd run dev
# → http://localhost:3000
```

Mode produksi:

```powershell
npm.cmd run build
npm.cmd run start
```

Database (`data/vehiq.db`) dibuat dan di-seed **otomatis** saat aplikasi pertama kali diakses. Tidak ada langkah migrasi manual.

### Environment variables

| Variabel | Wajib | Default | Keterangan |
|---|---|---|---|
| `VMS_DB_PATH` | – | `./data/vehiq.db` | Lokasi file SQLite (relatif terhadap root proyek atau absolut). |
| `AUTH_SECRET` | Produksi | fallback pengembangan + peringatan | Secret HMAC untuk cookie sesi `vehiq_session` (min. 32 karakter acak). Jika kosong saat produksi, server memakai secret pengembangan dan menulis peringatan di log — **wajib** diatur di produksi. |
| `NEXT_PUBLIC_APP_URL` | – | origin request | Origin publik yang ditanam di URL QR, mis. `https://vms.perusahaan.co.id`. |
| `COOKIE_SECURE` | – | otomatis dari protokol | Set `true` untuk memaksa atribut `Secure` pada cookie sesi (berguna di balik reverse proxy TLS). |

### Script npm

| Script | Fungsi |
|---|---|
| `npm run dev` | Server pengembangan Next.js (`http://localhost:3000`). |
| `npm run build` | Build produksi + pemeriksaan TypeScript. |
| `npm run start` | Menjalankan hasil build produksi. |
| `npm run db:reset` | Menghapus file database (+ `-wal`/`-shm`). Hentikan server terlebih dahulu; database akan di-seed ulang otomatis saat aplikasi diakses berikutnya. |
| `npm run test:smoke` | Uji asap API end-to-end terhadap server yang sedang berjalan (lihat bagian 12). |

---

## 8. Skema database (ERD)

```mermaid
erDiagram
    branches ||--o{ users : "memiliki"
    branches ||--o{ vehicles : "mengelola"
    users ||--o{ vehicles : "membuat"
    vehicles ||--o{ documents : "memiliki"
    vehicles ||--o{ odometer_readings : "mencatat"
    vehicles ||--o{ service_records : "mencatat"
    vehicles ||--o{ issues : "memiliki"
    vehicles ||--o{ follow_ups : "memiliki"
    vehicles ||--o{ notifications : "terkait"
    vehicles ||--o{ scan_logs : "dipindai"
    vehicles ||--o{ activity_logs : "diaudit"
    users ||--o{ odometer_readings : "mencatat"
    users ||--o{ service_records : "mencatat"
    users ||--o{ issues : "melaporkan"
    users ||--o{ follow_ups : "PIC / membuat"
    users ||--o{ notifications : "menerima"
    users ||--o{ scan_logs : "memindai"
    users ||--o{ activity_logs : "aktor"

    branches {
        int id PK
        text code UK "JKT, SBY, BDG, MDN"
        text name
        text city
    }
    users {
        int id PK
        text name
        text email UK
        text role "ADMIN | GATE | BRANCH_ADMIN | MANAGEMENT"
        text title
        int branch_id FK "nullable untuk ADMIN/MANAGEMENT"
        text password_hash "scrypt"
    }
    vehicles {
        int id PK
        text qr_token UK
        text plate_number UK "case-insensitive"
        text brand
        text model
        text variant
        int year
        text color
        text vehicle_type "CAR | MOTORCYCLE | VAN | TRUCK"
        text ownership_type "PERSONAL | OPERATIONAL"
        int branch_id FK
        text assigned_user_name
        text assigned_user_phone
        text assigned_user_email
        text status "ACTIVE | IN_SERVICE | INACTIVE"
        int current_odometer
        text odometer_updated_at
        int service_interval_km
        int service_interval_months
        text last_service_date
        int last_service_odometer
        text next_service_date
        int next_service_odometer
        text notes
    }
    documents {
        int id PK
        int vehicle_id FK
        text type "STNK | TAX | INSURANCE | KIR | OTHER"
        text document_number
        text expiry_date
        int reminder_days
        text notes
    }
    odometer_readings {
        int id PK
        int vehicle_id FK
        int reading
        text reading_date
        text source "QR_SCAN | MANUAL | SERVICE"
        int recorded_by FK
        text notes
    }
    service_records {
        int id PK
        int vehicle_id FK
        text service_date
        int odometer
        text service_type "PERIODIC | REPAIR | INSPECTION | TIRES | OTHER"
        text description
        text workshop
        int cost
        int created_by FK
    }
    issues {
        int id PK
        int vehicle_id FK
        text title
        text description
        text severity "LOW | MEDIUM | HIGH"
        text status "OPEN | IN_REVIEW | RESOLVED"
        int reported_by FK
        text resolution_note
    }
    follow_ups {
        int id PK
        int vehicle_id FK
        text category "MAINTENANCE | DOCUMENT | ISSUE"
        text title
        text notes
        int pic_user_id FK
        text due_date
        text status "OPEN | IN_PROGRESS | DONE"
        int created_by FK
        int updated_by FK
    }
    notifications {
        int id PK
        int user_id FK
        int vehicle_id FK
        text title
        text message
        text type "INFO | ISSUE | FOLLOWUP | REMINDER"
        text link
        int is_read
    }
    activity_logs {
        int id PK
        int user_id FK
        text actor_name
        text actor_role
        text action "mis. vehicle.create, qr.scan"
        text entity_type
        int entity_id
        int vehicle_id FK
        text description
    }
    scan_logs {
        int id PK
        int vehicle_id FK
        int user_id FK
        text method "QR_CAMERA | QR_UPLOAD | QR_URL | MANUAL_PLATE | MANUAL_TOKEN"
        text created_at
    }
```

Seluruh foreign key `ON DELETE CASCADE` pada data turunan kendaraan (dokumen, odometer, servis, masalah, tindak lanjut, notifikasi terkait) sehingga menghapus kendaraan bersih; `scan_logs.vehicle_id` dan `activity_logs.vehicle_id` memakai `SET NULL` agar jejak audit tetap ada. Waktu disimpan sebagai ISO-8601 UTC; tanggal murni (`YYYY-MM-DD`) untuk tanggal servis, kedaluwarsa dokumen, dan tenggat.

---

## 9. Referensi API

Semua endpoint (kecuali login & health) memerlukan cookie sesi `vehiq_session`. Kesalahan dikembalikan sebagai JSON `{ "error": "...", "field"?: "...", "details"?: ... }` dengan status `400` (validasi), `401` (belum masuk), `403` (tidak berizin / di luar cakupan), `404` (tidak ditemukan), `409` (duplikat).

### Autentikasi & umum

| Metode | Path | Akses | Keterangan |
|---|---|---|---|
| `POST` | `/api/auth/login` | Publik | `{ email, password }` → `{ ok, user }` + cookie sesi (7 hari). |
| `POST` | `/api/auth/logout` | Sesi | Menghapus cookie sesi. |
| `GET` | `/api/health` | Publik | `{ status: "ok", app, vehicles, time }`. |
| `GET` | `/api/users` | Admin, Branch Admin, Management | Daftar pengguna untuk pilihan PIC (`{ users }`). |
| `GET` | `/api/notifications` | Sesi | 30 notifikasi terbaru milik pengguna + jumlah belum dibaca. |
| `POST` | `/api/notifications` | Sesi | `{ id }` atau `{ all: true }` → tandai dibaca. |

### Kendaraan & QR

| Metode | Path | Akses | Keterangan |
|---|---|---|---|
| `GET` | `/api/vehicles` | Sesi | Daftar kendaraan sesuai cakupan peran. |
| `POST` | `/api/vehicles` | Admin, Branch Admin, Gate | Registrasi kendaraan + dokumen + QR → `201 { ok, id, qrToken, plateNumber }`. Gate: wajib `OPERATIONAL` & cabang sendiri. |
| `GET` | `/api/vehicles/check?plate=` | Sesi | Cek format & duplikat nomor polisi → `{ available, valid, plate, existing, message }`. |
| `GET` | `/api/vehicles/:id` | Sesi (dalam cakupan) | Detail lengkap kendaraan (`{ vehicle }`) termasuk dokumen, servis, odometer, masalah, tindak lanjut, izin efektif. |
| `PATCH` | `/api/vehicles/:id` | Admin, Branch Admin, Gate | Perbarui data kendaraan (partial). |
| `DELETE` | `/api/vehicles/:id` | Admin, Gate (operasional cabang) | Hapus kendaraan beserta data turunannya. |
| `POST` | `/api/vehicles/:id/rotate-qr` | Admin | Rotasi token QR → `{ ok, qrToken }`. |
| `GET` | `/api/vehicles/:id/qr` | Sesi (dalam cakupan) | `?format=json` → `{ url, token, plateNumber }`; default PNG (`?v=<token>`, `&download=1`). |
| `POST` | `/api/scan` | Sesi | `{ code, via?, log?, detail? }` → resolve token/URL/plat → `{ ok, vehicleId, token, plateNumber, method, vehicle? }`; mencatat scan + log aktivitas bila `log` (default `true`). |
| `POST` | `/api/vehicles/:id/reminders` | Admin, Branch Admin, Management | `{ category, message }` → kirim pengingat in-app → `{ ok, recipients }`. |

### Odometer, servis, dokumen, masalah, tindak lanjut

| Metode | Path | Akses | Keterangan |
|---|---|---|---|
| `POST` | `/api/vehicles/:id/odometer` | Admin, Branch Admin, Gate | `{ reading, readingDate, notes?, source? }` → `{ ok, reading, readingDate, currentOdometer }`. |
| `POST` | `/api/vehicles/:id/services` | Admin, Branch Admin, Gate | `{ serviceDate, odometer, serviceType, description, workshop?, cost? }` → `201 { ok, id, scheduleUpdated, currentOdometer, nextServiceDate, nextServiceOdometer }`. |
| `DELETE` | `/api/vehicles/:id/services/:serviceId` | Admin, Branch Admin | Hapus catatan servis; bila catatan terbaru, jadwal dihitung ulang dari catatan tersisa. |
| `POST` | `/api/vehicles/:id/documents` | Admin, Branch Admin | Tambah dokumen → `201 { ok, id }`. Satu dokumen per jenis (kecuali `OTHER`). |
| `PATCH` | `/api/vehicles/:id/documents/:docId` | Admin, Branch Admin | Perbarui dokumen. |
| `DELETE` | `/api/vehicles/:id/documents/:docId` | Admin, Branch Admin | Hapus dokumen. |
| `POST` | `/api/vehicles/:id/issues` | Admin, Branch Admin, Gate | `{ title, description, severity }` → `201 { ok, id }`; notifikasi Branch Admin cabang. |
| `PATCH` | `/api/vehicles/:id/issues/:issueId` | Admin, Branch Admin, Management | `{ status, resolutionNote? }` — `RESOLVED` wajib `resolutionNote` (min. 3 karakter). |
| `POST` | `/api/follow-ups` | Admin, Branch Admin, Management | `{ vehicleId, category, title, notes?, picUserId?, dueDate?, status? }` → `201 { ok, id }`. |
| `PATCH` | `/api/follow-ups/:id` | Admin, Branch Admin (cabang), Management | Perbarui kategori/judul/catatan/PIC/tenggat/status. |

### Laporan

| Metode | Path | Akses | Keterangan |
|---|---|---|---|
| `GET` | `/api/reports/export?type=fleet\|maintenance\|documents` | Admin, Management | CSV UTF-8 dengan BOM, `Content-Disposition: attachment`. |

---

## 10. Halaman aplikasi

| Rute | Akses | Isi |
|---|---|---|
| `/login` | Publik | Login dengan kartu akun demo. |
| `/` | – | Redirect ke `/login` atau `/dashboard`. |
| `/dashboard` | Sesi | Ringkasan & prioritas tindakan sesuai peran. |
| `/vehicles` | Sesi | Daftar kendaraan, ringkasan kesehatan, filter. |
| `/vehicles/new` | Admin, Branch Admin, Gate | Wizard registrasi kendaraan. |
| `/vehicles/[id]` | Sesi (dalam cakupan) | Detail kendaraan dengan 5 tab. |
| `/vehicles/[id]/qr` | Sesi (dalam cakupan) | Kartu QR siap cetak (standalone) + unduh PNG. |
| `/scan` | Sesi | Pemindai QR (kamera / unggah gambar / manual) + riwayat scan terakhir. |
| `/scan/[token]` | Sesi (dalam cakupan) | **QR Vehicle Passport** (standalone, mobile-first). |
| `/maintenance` | Sesi | Jadwal servis & laporan masalah. |
| `/documents` | Sesi | Daftar dokumen lintas kendaraan dalam cakupan. |
| `/follow-ups` | Sesi | Daftar, filter, dan kelola tindak lanjut (Gate hanya dapat melihat; tombol kelola disembunyikan). |
| `/reports` | Admin, Management | Laporan kepatuhan & ekspor CSV (peran lain diarahkan ke `/dashboard`). |
| `/activity` | Admin | Log aktivitas/audit (peran lain diarahkan ke `/dashboard`). |

---

## 11. Struktur proyek

```
app/
  (app)/                 # Halaman dengan shell (sidebar, topbar, notifikasi)
    dashboard/ vehicles/ vehicles/new/ vehicles/[id]/ scan/
    maintenance/ documents/ follow-ups/ reports/ activity/
  scan/[token]/          # QR Vehicle Passport (standalone)
  vehicles/[id]/qr/      # Kartu QR cetak (standalone)
  login/                 # Halaman & form login
  api/                   # Route handler REST (lihat bagian 9)
  icon.svg               # Favicon
components/
  actions/               # Modal aksi: Odometer, Service, Issue, IssueStatus,
                         #   Document, FollowUp, VehicleEdit, Reminder
  shell/AppShell.tsx     # Sidebar responsif, topbar, notifikasi, menu pengguna
  ui/                    # Button, LinkButton, Badge/Pill, Plate, Form, Modal,
                         #   PageHeader, Toast
lib/
  schema.ts seed.ts db.ts      # Skema SQL, data demo, koneksi SQLite + auto-seed
  auth.ts password.ts api.ts   # Sesi HMAC, scrypt, guard API
  permissions.ts               # RBAC murni (dipakai server & klien)
  queries.ts mutations.ts      # Lapisan baca & tulis + validasi Zod
  health.ts format.ts labels.ts types.ts client.ts origin.ts page-auth.ts
scripts/
  reset-db.mjs           # npm run db:reset
  smoke-test.mjs         # npm run test:smoke
data/vehiq.db            # Dibuat otomatis (tidak di-commit)
```

---

## 12. Pengujian & verifikasi

### Uji asap API (`npm run test:smoke`)

Jalankan server lebih dulu (`npm run dev` atau `npm run build && npm run start`), lalu di terminal lain:

```powershell
npm.cmd run test:smoke
# Opsi: $env:SMOKE_BASE_URL="http://localhost:3000"; $env:SMOKE_PASSWORD="Vehiq#2026"
```

Skrip (`scripts/smoke-test.mjs`, tanpa dependensi tambahan) menguji **123 pemeriksaan** melintasi:

1. Health check, akses tanpa sesi (401), redirect halaman tanpa sesi.
2. Login 4 peran, login gagal (401), logout.
3. Cakupan peran: Gate hanya operasional Jakarta; Branch Admin seluruh kendaraan Jakarta; Management & Admin seluruh cabang.
4. Batas akses baca/ubah/hapus lintas cabang & lintas kepemilikan, termasuk Management yang *read-only* untuk data kendaraan.
5. Cek duplikat nomor polisi.
6. Registrasi kendaraan (201 + QR), duplikat (409), larangan Gate registrasi pribadi/cabang lain (403), larangan Management (403).
7. QR: JSON URL, PNG, scan via plat/URL/token, `detail=true`, token/plat tidak dikenal (404), scan di luar cakupan (403).
8. Odometer: validasi mundur/tanggal masa depan (400), pembaruan sukses, evaluasi ulang, larangan peran.
9. Servis: penambahan memperbarui jadwal & odometer, pembacaan `SERVICE`, penghapusan menghitung ulang jadwal.
10. Dokumen: wajib satu per jenis (409), status `DUE_SOON`/`OK` sesuai sisa hari, edit, hapus, larangan Gate.
11. Masalah: pelaporan Gate, notifikasi ke Branch Admin, tinjau Branch Admin, resolusi Management (catatan wajib), notifikasi ke pelapor.
12. Tindak lanjut: pembuatan Management, pembaruan Admin, notifikasi ke pembuat, larangan Gate.
13. Pengingat: penerima tercatat, notifikasi `REMINDER` ke Gate & Branch Admin.
14. Rotasi QR: khusus Admin; token lama 404; token baru berfungsi; QR JSON mengikuti token baru.
15. Ekspor CSV (BOM, `text/csv`, `attachment`) untuk Management/Admin; 403 untuk Gate/Branch Admin.
16. Halaman SSR per peran + guard redirect (`/reports`, `/activity`, kendaraan cabang lain), halaman 404 kustom.
17. Pembersihan: kendaraan uji dihapus (Gate untuk kendaraan operasional; Admin membuat & menghapus kendaraan uji kedua) dan jumlah kendaraan kembali ke 16.

Skrip membuat satu kendaraan sementara lalu menghapusnya di akhir. Karena mengubah data (log scan, notifikasi, dsb.), jalankan `npm run db:reset` bila ingin data demo benar-benar segar.

### Verifikasi manual di browser

Selain uji asap, alur berikut telah diverifikasi langsung di Chromium (viewport sempit/tablet untuk memastikan tata letak responsif):

- Login tiap peran via kartu akun demo, logout via menu, redirect setelah login.
- Dashboard, daftar kendaraan, detail kendaraan (tab), pemeliharaan (kedua tab), dokumen, tindak lanjut, laporan, log aktivitas, kartu QR cetak.
- Pemindaian dengan **unggah gambar QR** → redirect ke passport `?via=QR_UPLOAD` → **Update Odometer** dari passport → toast sukses & data passport langsung dievaluasi ulang.
- Wizard registrasi: deteksi duplikat → ubah nomor polisi → isi STNK + dokumen opsional → QR terbit (gambar 900px, tautan passport) → buka detail → hapus kendaraan dengan dialog konfirmasi.
- Branch Admin: tambah & hapus dokumen; lonceng notifikasi menampilkan tugas baru dari Management.
- Management: membuat tindak lanjut dengan PIC, ekspor CSV armada (file terunduh `vehiq-armada-YYYY-MM-DD.csv`, berisi BOM UTF-8 dan 16 baris kendaraan).

---

## 13. Asumsi & keterbatasan

- **Lingkungan demo satu node**: SQLite + `node:sqlite` cocok untuk satu server / satu perusahaan. Untuk skala besar atau multi-instance, ganti lapisan database (skema & query mudah dipindahkan ke PostgreSQL/MySQL).
- **Kamera** memerlukan `localhost` atau HTTPS (batasan browser). Bila kamera tidak tersedia/ditolak, gunakan unggah gambar QR atau input manual — keduanya tetap berfungsi.
- **Notifikasi & pengingat bersifat in-app** (tabel `notifications`); belum ada pengiriman email/WhatsApp/push. Titik integrasi tersedia di `lib/mutations.ts` (`notify`, `sendReminder`).
- **Pengingat dokumen belum dijadwalkan otomatis** (tidak ada cron): status dokumen dihitung *live* saat halaman dibuka, dan pengingat dikirim manual oleh peran yang berwenang. Notifikasi seed menggambarkan pengingat yang pernah dikirim.
- **Penghapusan catatan servis terakhir** mengosongkan field servis terakhir & terakhir-odometer, tetapi **target servis berikutnya tetap** (tanggal & km hasil jadwal servis yang dihapus) dan pembacaan odometer otomatis `SERVICE` yang sudah tercatat tidak ikut dihapus. Bila ada catatan servis lain yang tersisa, jadwal dihitung ulang dari catatan terbaru tersebut.
- **File dokumen tidak diunggah** — sistem hanya menyimpan metadata dokumen (jenis, nomor, masa berlaku, pengingat, catatan), bukan hasil pindaian PDF/foto.
- **Gate boleh menghapus kendaraan operasional cabangnya** sesuai matriks hak akses; aksi tercatat di log aktivitas. Ini dapat diubah menjadi khusus Admin dengan satu baris di `lib/permissions.ts` (`GATE.canDelete`).
- **Zona waktu**: logika tanggal memakai Asia/Jakarta (WIB) dengan offset tetap +7 (tanpa DST). Tanggal input `<input type="date">` mengikuti locale browser pengguna.
- **Keamanan sesi**: cookie `vehiq_session` bersifat `httpOnly` + `SameSite=Lax`, dan otomatis bertanda `Secure` bila aplikasi diakses lewat HTTPS (atau set `COOKIE_SECURE=true`). Di produksi, layani aplikasi lewat HTTPS dan atur `AUTH_SECRET` yang kuat (minimal 32 karakter acak).
- **Rate limiting / lockout login** belum diterapkan; untuk produksi tambahkan di lapisan proxy/API gateway.
- Tidak ada unggah/hapus pengguna lewat UI (akun demo dikelola lewat seed); endpoint `GET /api/users` hanya untuk pilihan PIC.

---

## 14. Pemecahan masalah

| Gejala | Penyebab & solusi |
|---|---|
| `npm.ps1 cannot be loaded` (PowerShell) | Execution policy memblokir `npm.ps1`. Gunakan `npm.cmd` / `npx.cmd` seperti pada contoh perintah. |
| `npm run db:reset` gagal `EBUSY` / `EPERM` | Server masih berjalan dan mengunci file SQLite. Hentikan `npm run dev`/`start` (Ctrl+C), lalu jalankan ulang. |
| QR mengarah ke `http://localhost:3000` padahal diakses dari ponsel | Isi `NEXT_PUBLIC_APP_URL` dengan origin yang dapat dijangkau ponsel (mis. `http://192.168.1.10:3000` atau domain HTTPS), lalu build ulang / restart. |
| Kamera tidak mau aktif | Pastikan situs dibuka via `localhost` atau HTTPS dan izin kamera diberikan. Gunakan unggah foto QR atau nomor polisi manual. |
| Status "Jatuh Tempo Dekat" berubah sendiri menjadi "Overdue" | Data demo di-seed relatif terhadap tanggal saat dibuat. Jalankan `npm run db:reset` untuk menyegarkan. |
| Smoke test gagal karena jumlah kendaraan bukan 16 | Database sudah termodifikasi. Jalankan `npm run db:reset` (server dihentikan dulu), start ulang server, lalu ulangi `npm run test:smoke`. |
| Peringatan `ExperimentalWarning: SQLite is an experimental feature` | Normal pada sebagian versi Node untuk `node:sqlite`; tidak memengaruhi fungsi aplikasi. |
