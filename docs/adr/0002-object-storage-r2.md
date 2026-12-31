# Cloudflare R2 untuk file fisik, bukan BLOB di database

VehiQ hanya menyimpan metadata dokumen di database; tidak ada file fisik yang diunggah pada v1. Bila fitur unggah file (scan STNK, foto kendaraan, bukti servis) ditambahkan, file disimpan di **Cloudflare R2 Free** dalam bucket privat dan metadata (kunci objek, tipe MIME, ukuran, pemilik) tetap di Turso. API memeriksa sesi dan izin lebih dulu, menerbitkan URL presigned berumur pendek untuk unggah/unduh langsung dari browser, dan memakai kunci objek yang dibuat server.

## Considered Options

- **BLOB/base64 di Turso** — ditolak karena membebani database dan koneksi.
- **Netlify Blobs** — berbagi kuota credit dengan hosting.
- **Supabase Storage** — terbatas 1 GB dan ikut terdampak jeda idle proyek Supabase.
- **Backblaze B2 / UploadThing** — kuota gratis lebih terbatas atau egress tidak sesuai.

## Consequences

- Fitur unggah file tetap di luar scope v1; bucket dan kredensial R2 belum perlu dibuat sekarang.
- Saat diimplementasikan, perlu env `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_ENDPOINT`, validasi MIME/ukuran, dan pembersihan objek yatim.
