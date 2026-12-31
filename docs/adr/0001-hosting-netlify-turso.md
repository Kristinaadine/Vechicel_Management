# Hosting Netlify Free dan database Turso Free

VehiQ tidak dapat di-host di server kantor/intranet dan tidak memiliki anggaran untuk VPS, jadi aplikasi dan database harus berjalan di layanan online gratis. Aplikasi Next.js 16 di-host di **Netlify Free** (runtime Node, memperbolehkan proyek komersial) dan database dipindahkan dari SQLite lokal (`node:sqlite`) ke **Turso Free** yang memakai dialek SQLite, sehingga skema dan query dapat dipertahankan dan perubahan utama ada pada driver async (`@libsql/client`). Kode saat ini masih memakai SQLite lokal sampai tiket migrasi database dan deploy dikerjakan.

## Considered Options

- **Vercel Hobby** — ditolak karena paket gratis dibatasi untuk penggunaan personal/non-komersial.
- **Cloudflare Workers + D1** — ditolak untuk v1 karena batas CPU paket gratis (10 ms/request) berbenturan dengan `scryptSync` saat login dan beban SSR Next.js; D1 juga memerlukan penulisan ulang driver.
- **Supabase Free (PostgreSQL)** — ditolak untuk v1 karena memerlukan migrasi dialek SQL dan tetap perlu keep-alive; dipertimbangkan kembali bila fitur Auth/Storage/RLS dibutuhkan.
- **Tetap intranet + SQLite lokal** — tidak memenuhi kebutuhan akses lintas cabang tanpa server kantor.

## Consequences

- Semua akses database menjadi async; `lib/db.ts` dan seluruh pemanggilnya perlu diubah ke `@libsql/client`.
- Turso Free mengarsipkan database setelah 10 hari tanpa aktivitas → perlu cron keep-alive ringan dan backup SQL berkala (PITR gratis hanya 1 hari).
- Netlify Free dibatasi 300 credits/bulan dengan hard cap → deploy harus hemat.
