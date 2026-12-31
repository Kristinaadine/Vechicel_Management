#!/usr/bin/env node
/**
 * VehiQ — reset the local SQLite database.
 *
 * Deletes the database file (plus WAL/SHM sidecar files). The database is
 * recreated and re-seeded automatically the next time the app accesses it
 * (first page load or API request).
 *
 * Usage:
 *   npm run db:reset
 *
 * Stop the dev/production server first so the file is not locked (especially
 * on Windows). If VMS_DB_PATH is set, that database is reset instead.
 */
import { existsSync, rmSync } from "node:fs";
import path from "node:path";

const configured = process.env.VMS_DB_PATH || path.join("data", "vehiq.db");
const dbPath = path.isAbsolute(configured) ? configured : path.join(process.cwd(), configured);
const targets = [dbPath, `${dbPath}-wal`, `${dbPath}-shm`];

const existing = targets.filter((file) => existsSync(file));
if (existing.length === 0) {
  console.log(`Tidak ada database di ${dbPath} — tidak ada yang perlu direset.`);
  console.log("Database akan dibuat dan di-seed otomatis saat aplikasi pertama kali diakses.");
  process.exit(0);
}

const removed = [];
for (const file of existing) {
  try {
    rmSync(file, { force: true });
    removed.push(path.relative(process.cwd(), file) || file);
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? error.code : "";
    console.error(`Gagal menghapus ${file}: ${error instanceof Error ? error.message : String(error)}`);
    if (code === "EBUSY" || code === "EPERM" || code === "EACCES") {
      console.error("File database sedang digunakan. Hentikan server (npm run dev / npm run start) lalu jalankan ulang perintah ini.");
    }
    process.exit(1);
  }
}

console.log(`Database VehiQ berhasil direset (${removed.join(", ")} dihapus).`);
console.log("Jalankan aplikasi (npm run dev) — data demo akan dibuat ulang secara otomatis, termasuk 4 akun demo:");
console.log("  admin@vehiq.id · gate@vehiq.id · branch@vehiq.id · mgmt@vehiq.id  (kata sandi: Vehiq#2026)");
