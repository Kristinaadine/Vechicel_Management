# Autentikasi sesi kustom dan QR wajib login

VehiQ memakai autentikasi kustom: kata sandi di-hash dengan `scrypt`, sesi disimpan di cookie `vehiq_session` (`httpOnly`, `SameSite=Lax`, ditandatangani HMAC dengan `AUTH_SECRET`, berlaku 7 hari). QR Vehicle Passport hanya berisi token buram `/scan/<token>` dan tetap mewajibkan sesi login internal; tidak ada akses publik untuk pengemudi. Untuk v1 tidak ada migrasi ke Supabase Auth karena RBAC per peran/cabang dan alur login sudah berjalan, sementara database diarahkan ke Turso.

## Considered Options

- **Supabase Auth** — ditolak untuk v1 karena menambah ketergantungan pada Supabase dan perubahan alur login/RBAC.
- **QR berisi data kendaraan atau dapat diakses tanpa login** — ditolak karena membocorkan data dan melanggar batas akses.

## Consequences

- `AUTH_SECRET` wajib diatur di produksi dan `COOKIE_SECURE=true` dipakai di HTTPS.
- Rate limiting/lockout login dan pengelolaan pengguna lewat UI belum ada; akun demo (`Vehiq#2026`) wajib diganti sebelum produksi.
