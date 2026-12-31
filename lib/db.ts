import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { SCHEMA_SQL, SCHEMA_VERSION } from "./schema";
import { seedDatabase } from "./seed";

type DbGlobal = typeof globalThis & { __vehiqDb?: DatabaseSync };

export function getDbPath(): string {
  const configured = process.env.VMS_DB_PATH || path.join("data", "vehiq.db");
  return path.isAbsolute(configured) ? configured : path.join(/* turbopackIgnore: true */ process.cwd(), configured);
}

function createDb(): DatabaseSync {
  const dbPath = getDbPath();
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA busy_timeout = 5000;");
  db.exec(SCHEMA_SQL);

  const userCount = db.prepare("SELECT COUNT(*) AS count FROM users").get() as { count: number };
  if (Number(userCount.count) === 0) {
    db.exec("BEGIN");
    try {
      seedDatabase(db);
      db.exec(`PRAGMA user_version = ${SCHEMA_VERSION};`);
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      db.close();
      throw error;
    }
  }
  return db;
}

/**
 * Singleton SQLite connection. The database is created and seeded automatically
 * on first access, so `npm run dev` works with zero setup.
 */
export function getDb(): DatabaseSync {
  const g = globalThis as DbGlobal;
  if (!g.__vehiqDb) {
    g.__vehiqDb = createDb();
  }
  return g.__vehiqDb;
}
