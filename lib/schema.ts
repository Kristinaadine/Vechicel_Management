export const SCHEMA_VERSION = 1;

export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS branches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL CHECK (role IN ('ADMIN','GATE','BRANCH_ADMIN','MANAGEMENT')),
  title TEXT,
  branch_id INTEGER REFERENCES branches(id) ON DELETE SET NULL,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS vehicles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  qr_token TEXT NOT NULL UNIQUE,
  plate_number TEXT NOT NULL UNIQUE COLLATE NOCASE,
  brand TEXT NOT NULL,
  model TEXT NOT NULL,
  variant TEXT,
  year INTEGER CHECK (year IS NULL OR year BETWEEN 1980 AND 2100),
  color TEXT,
  vendor_service TEXT,
  vehicle_type TEXT NOT NULL DEFAULT 'CAR' CHECK (vehicle_type IN ('CAR','MOTORCYCLE','VAN','TRUCK')),
  ownership_type TEXT NOT NULL CHECK (ownership_type IN ('PERSONAL','OPERATIONAL','LOGISTIC')),
  branch_id INTEGER NOT NULL REFERENCES branches(id),
  assigned_user_name TEXT NOT NULL,
  assigned_user_phone TEXT,
  assigned_user_email TEXT,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','IN_SERVICE','INACTIVE')),
  current_odometer INTEGER NOT NULL DEFAULT 0 CHECK (current_odometer >= 0),
  odometer_updated_at TEXT,
  service_interval_km INTEGER NOT NULL DEFAULT 5000 CHECK (service_interval_km > 0),
  service_interval_months INTEGER NOT NULL DEFAULT 6 CHECK (service_interval_months > 0),
  last_service_date TEXT,
  last_service_odometer INTEGER,
  next_service_date TEXT,
  next_service_odometer INTEGER,
  notes TEXT,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_vehicles_branch ON vehicles(branch_id);
CREATE INDEX IF NOT EXISTS idx_vehicles_ownership ON vehicles(ownership_type);
CREATE INDEX IF NOT EXISTS idx_vehicles_next_service ON vehicles(next_service_date);

CREATE TABLE IF NOT EXISTS documents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  vehicle_id INTEGER NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('STNK','TAX','INSURANCE','KIR','OTHER')),
  document_number TEXT,
  expiry_date TEXT NOT NULL,
  reminder_days INTEGER NOT NULL DEFAULT 30 CHECK (reminder_days >= 0),
  notes TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_documents_vehicle ON documents(vehicle_id);
CREATE INDEX IF NOT EXISTS idx_documents_expiry ON documents(expiry_date);

CREATE TABLE IF NOT EXISTS odometer_readings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  vehicle_id INTEGER NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  reading INTEGER NOT NULL CHECK (reading >= 0),
  reading_date TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'MANUAL' CHECK (source IN ('QR_SCAN','MANUAL','SERVICE')),
  recorded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  notes TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_odometer_vehicle ON odometer_readings(vehicle_id, reading_date);

CREATE TABLE IF NOT EXISTS gate_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  vehicle_id INTEGER NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  direction TEXT NOT NULL CHECK (direction IN ('OUT','IN')),
  driver_name TEXT NOT NULL,
  destination TEXT,
  odometer INTEGER NOT NULL CHECK (odometer >= 0),
  notes TEXT,
  recorded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  recorded_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_gate_logs_vehicle ON gate_logs(vehicle_id, recorded_at);

CREATE TABLE IF NOT EXISTS service_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  vehicle_id INTEGER NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  service_date TEXT NOT NULL,
  odometer INTEGER NOT NULL CHECK (odometer >= 0),
  service_type TEXT NOT NULL CHECK (service_type IN ('PERIODIC','REPAIR','INSPECTION','TIRES','OTHER')),
  description TEXT NOT NULL,
  workshop TEXT,
  cost INTEGER NOT NULL DEFAULT 0 CHECK (cost >= 0),
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_service_vehicle ON service_records(vehicle_id, service_date);

CREATE TABLE IF NOT EXISTS issues (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  vehicle_id INTEGER NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('LOW','MEDIUM','HIGH')),
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','IN_REVIEW','RESOLVED')),
  reported_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  resolution_note TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_issues_vehicle ON issues(vehicle_id, status);

CREATE TABLE IF NOT EXISTS follow_ups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  vehicle_id INTEGER NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('MAINTENANCE','DOCUMENT','ISSUE')),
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
CREATE INDEX IF NOT EXISTS idx_followups_vehicle ON follow_ups(vehicle_id, status);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  vehicle_id INTEGER REFERENCES vehicles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'INFO',
  link TEXT,
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);

CREATE TABLE IF NOT EXISTS activity_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  actor_name TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id INTEGER,
  vehicle_id INTEGER REFERENCES vehicles(id) ON DELETE SET NULL,
  description TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_activity_created ON activity_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_activity_vehicle ON activity_logs(vehicle_id);

CREATE TABLE IF NOT EXISTS scan_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  vehicle_id INTEGER REFERENCES vehicles(id) ON DELETE SET NULL,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  method TEXT NOT NULL CHECK (method IN ('QR_CAMERA','QR_UPLOAD','QR_URL','MANUAL_PLATE','MANUAL_TOKEN')),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_scan_created ON scan_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_scan_vehicle ON scan_logs(vehicle_id);
`;
