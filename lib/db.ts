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
  migrateRemovedIssuesModule(db);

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
 * Ticket 02 removed the Issues module. Older local databases may still hold
 * the issues table, ISSUE follow-ups/reminders/activity rows, and the legacy
 * follow_ups CHECK constraint. Bring them in line with the final schema.
 */
function migrateRemovedIssuesModule(db: DatabaseSync): void {
  const followUpTable = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'follow_ups'")
    .get() as { sql: string } | undefined;

  if (!followUpTable || !followUpTable.sql.includes("'ISSUE'")) {
    db.exec("DROP TABLE IF EXISTS issues;");
  } else {
    db.exec("PRAGMA foreign_keys = OFF;");
    db.exec("BEGIN;");
    try {
      db.exec("DROP TABLE IF EXISTS issues;");
      db.exec("DROP TABLE IF EXISTS follow_ups_new;");
      db.exec(`
        CREATE TABLE follow_ups_new (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          vehicle_id INTEGER NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
          category TEXT NOT NULL CHECK (category IN ('MAINTENANCE','DOCUMENT')),
          title TEXT NOT NULL,
          notes TEXT,
          pic_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
          due_date TEXT,
          status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','IN_PROGRESS','DONE')),
          created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
          updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
      `);
      db.exec(`
        INSERT INTO follow_ups_new (id, vehicle_id, category, title, notes, pic_user_id, due_date, status, created_by, updated_by, created_at, updated_at)
        SELECT id, vehicle_id, category, title, notes, pic_user_id, due_date, status, created_by, updated_by, created_at, updated_at
        FROM follow_ups WHERE category IN ('MAINTENANCE','DOCUMENT');
      `);
      db.exec("DROP TABLE follow_ups;");
      db.exec("ALTER TABLE follow_ups_new RENAME TO follow_ups;");
      db.exec("CREATE INDEX IF NOT EXISTS idx_followups_vehicle ON follow_ups(vehicle_id, status);");
      db.exec("COMMIT;");
    } catch (error) {
      db.exec("ROLLBACK;");
      throw error;
    } finally {
      db.exec("PRAGMA foreign_keys = ON;");
    }
  }

  db.exec("DELETE FROM notifications WHERE type = 'ISSUE' OR link LIKE '%tab=masalah%' OR link LIKE '%/issues%';");
  db.exec("DELETE FROM activity_logs WHERE entity_type = 'issue' OR action IN ('issue.create','issue.update');");
  db.exec(`PRAGMA user_version = ${SCHEMA_VERSION};`);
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
