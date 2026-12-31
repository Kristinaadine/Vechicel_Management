import { getDb } from "./db";
import { ForbiddenError, NotFoundError } from "./errors";
import { computeHealth, computeMaintenance, enrichDocument, worstDocLevel } from "./health";
import { canViewAllBranches, canViewVehicle, vehiclePermissions } from "./permissions";
import type {
  ActivityLogView,
  Branch,
  BranchStat,
  DashboardData,
  DocType,
  DocumentView,
  DocumentWithVehicle,
  FollowUpCategory,
  FollowUpStatus,
  FollowUpView,
  GateDirection,
  GateLogView,
  HealthInfo,
  IssueSeverity,
  IssueStatus,
  IssueView,
  NotificationView,
  OdometerReadingView,
  OwnershipType,
  ReportData,
  Role,
  ScanLogView,
  ScanMethod,
  ServiceRecordView,
  ServiceType,
  SessionUser,
  UserOption,
  VehicleDetail,
  VehicleListItem,
  VehicleStatus,
  VehicleType,
} from "./types";

// ---------------------------------------------------------------------------
// Raw row shapes
// ---------------------------------------------------------------------------

interface VehicleRow {
  id: number;
  qr_token: string;
  plate_number: string;
  brand: string;
  model: string;
  variant: string | null;
  year: number | null;
  color: string | null;
  vendor_service: string | null;
  vehicle_type: VehicleType;
  ownership_type: OwnershipType;
  branch_id: number;
  branch_name: string;
  branch_code: string;
  assigned_user_name: string;
  assigned_user_phone: string | null;
  assigned_user_email: string | null;
  status: VehicleStatus;
  current_odometer: number;
  odometer_updated_at: string | null;
  service_interval_km: number;
  service_interval_months: number;
  last_service_date: string | null;
  last_service_odometer: number | null;
  next_service_date: string | null;
  next_service_odometer: number | null;
  notes: string | null;
  created_by: number | null;
  created_at: string;
  updated_at: string;
}

interface DocRow {
  id: number;
  vehicle_id: number;
  type: DocType;
  document_number: string | null;
  expiry_date: string;
  reminder_days: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

interface ServiceRow {
  id: number;
  vehicle_id: number;
  service_date: string;
  odometer: number;
  service_type: ServiceType;
  description: string;
  workshop: string | null;
  cost: number;
  created_by: number | null;
  created_by_name: string | null;
  created_at: string;
}

interface ReadingRow {
  id: number;
  vehicle_id: number;
  reading: number;
  reading_date: string;
  source: "QR_SCAN" | "MANUAL" | "SERVICE";
  recorded_by: number | null;
  recorded_by_name: string | null;
  notes: string | null;
  created_at: string;
}

interface IssueRow {
  id: number;
  vehicle_id: number;
  title: string;
  description: string;
  severity: IssueSeverity;
  status: IssueStatus;
  reported_by: number | null;
  reported_by_name: string | null;
  resolution_note: string | null;
  created_at: string;
  updated_at: string;
  plate_number?: string;
  brand?: string;
  model?: string;
  branch_id?: number;
  branch_name?: string;
}

interface FollowUpRow {
  id: number;
  vehicle_id: number;
  category: FollowUpCategory;
  title: string;
  notes: string | null;
  pic_user_id: number | null;
  pic_name: string | null;
  due_date: string | null;
  status: FollowUpStatus;
  created_by: number | null;
  created_by_name: string | null;
  updated_by: number | null;
  updated_by_name: string | null;
  created_at: string;
  updated_at: string;
  plate_number?: string;
  brand?: string;
  model?: string;
  branch_id?: number;
  branch_name?: string;
}

const VEHICLE_SELECT = `
  SELECT v.*, b.name AS branch_name, b.code AS branch_code
  FROM vehicles v JOIN branches b ON b.id = v.branch_id
`;

function scopeClause(user: SessionUser, column = "v.branch_id"): { sql: string; params: (string | number)[] } {
  if (canViewAllBranches(user.role)) return { sql: "", params: [] };
  if (user.branchId === null) return { sql: " WHERE 1 = 0", params: [] };
  return { sql: ` WHERE ${column} = ?`, params: [user.branchId] };
}

function mapDocRow(r: DocRow): DocumentView {
  return enrichDocument({
    id: Number(r.id),
    vehicleId: Number(r.vehicle_id),
    type: r.type,
    documentNumber: r.document_number,
    expiryDate: r.expiry_date,
    reminderDays: Number(r.reminder_days),
    notes: r.notes,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  });
}

function buildListItem(
  row: VehicleRow,
  docs: DocumentView[],
  openIssues: number,
): VehicleListItem {
  const maintenance = computeMaintenance({
    currentOdometer: Number(row.current_odometer),
    lastServiceOdometer: row.last_service_odometer === null ? null : Number(row.last_service_odometer),
    nextServiceOdometer: row.next_service_odometer === null ? null : Number(row.next_service_odometer),
    nextServiceDate: row.next_service_date,
    serviceIntervalKm: Number(row.service_interval_km),
  });
  const health: HealthInfo = computeHealth(row.status, maintenance, docs);
  return {
    id: Number(row.id),
    plateNumber: row.plate_number,
    brand: row.brand,
    model: row.model,
    variant: row.variant,
    year: row.year === null ? null : Number(row.year),
    color: row.color,
    vendorService: row.vendor_service,
    vehicleType: row.vehicle_type,
    ownershipType: row.ownership_type,
    branchId: Number(row.branch_id),
    branchName: row.branch_name,
    branchCode: row.branch_code,
    assignedUserName: row.assigned_user_name,
    assignedUserPhone: row.assigned_user_phone,
    assignedUserEmail: row.assigned_user_email,
    status: row.status,
    currentOdometer: Number(row.current_odometer),
    odometerUpdatedAt: row.odometer_updated_at,
    serviceIntervalKm: Number(row.service_interval_km),
    serviceIntervalMonths: Number(row.service_interval_months),
    lastServiceDate: row.last_service_date,
    lastServiceOdometer: row.last_service_odometer === null ? null : Number(row.last_service_odometer),
    nextServiceDate: row.next_service_date,
    nextServiceOdometer: row.next_service_odometer === null ? null : Number(row.next_service_odometer),
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    maintenance,
    docLevel: worstDocLevel(docs),
    docsTotal: docs.length,
    docsExpired: docs.filter((d) => d.level === "OVERDUE").length,
    docsDueSoon: docs.filter((d) => d.level === "DUE_SOON").length,
    openIssues,
    health,
  };
}

// ---------------------------------------------------------------------------
// Master data
// ---------------------------------------------------------------------------

export function getBranches(): Branch[] {
  const db = getDb();
  const rows = db.prepare("SELECT id, code, name, city FROM branches ORDER BY id").all() as unknown as Branch[];
  return rows.map((b) => ({ id: Number(b.id), code: b.code, name: b.name, city: b.city }));
}

export function getUserOptions(): UserOption[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.role, u.title, u.branch_id, b.name AS branch_name
       FROM users u LEFT JOIN branches b ON b.id = u.branch_id
       ORDER BY CASE u.role WHEN 'ADMIN' THEN 0 WHEN 'BRANCH_ADMIN' THEN 1 WHEN 'GATE' THEN 2 ELSE 3 END, u.name`,
    )
    .all() as unknown as {
    id: number;
    name: string;
    email: string;
    role: Role;
    title: string | null;
    branch_id: number | null;
    branch_name: string | null;
  }[];
  return rows.map((u) => ({
    id: Number(u.id),
    name: u.name,
    email: u.email,
    role: u.role,
    title: u.title,
    branchId: u.branch_id === null ? null : Number(u.branch_id),
    branchName: u.branch_name,
  }));
}

// ---------------------------------------------------------------------------
// Vehicles
// ---------------------------------------------------------------------------

export function listVehicles(user: SessionUser): VehicleListItem[] {
  const db = getDb();
  const scope = scopeClause(user);
  const rows = db.prepare(`${VEHICLE_SELECT}${scope.sql} ORDER BY v.plate_number`).all(...scope.params) as unknown as VehicleRow[];

  const docRows = db.prepare("SELECT * FROM documents ORDER BY expiry_date ASC").all() as unknown as DocRow[];
  const docsByVehicle = new Map<number, DocumentView[]>();
  for (const r of docRows) {
    const doc = mapDocRow(r);
    const list = docsByVehicle.get(doc.vehicleId) ?? [];
    list.push(doc);
    docsByVehicle.set(doc.vehicleId, list);
  }

  const openIssueRows = db
    .prepare("SELECT vehicle_id, COUNT(*) AS c FROM issues WHERE status != 'RESOLVED' GROUP BY vehicle_id")
    .all() as unknown as { vehicle_id: number; c: number }[];
  const openIssueMap = new Map(openIssueRows.map((r) => [Number(r.vehicle_id), Number(r.c)]));

  return rows.map((row) => buildListItem(row, docsByVehicle.get(Number(row.id)) ?? [], openIssueMap.get(Number(row.id)) ?? 0));
}

function mapServiceRow(r: ServiceRow): ServiceRecordView {
  return {
    id: Number(r.id),
    vehicleId: Number(r.vehicle_id),
    serviceDate: r.service_date,
    odometer: Number(r.odometer),
    serviceType: r.service_type,
    description: r.description,
    workshop: r.workshop,
    cost: Number(r.cost),
    createdBy: r.created_by === null ? null : Number(r.created_by),
    createdByName: r.created_by_name,
    createdAt: r.created_at,
  };
}

function mapReadingRow(r: ReadingRow): OdometerReadingView {
  return {
    id: Number(r.id),
    vehicleId: Number(r.vehicle_id),
    reading: Number(r.reading),
    readingDate: r.reading_date,
    source: r.source,
    recordedBy: r.recorded_by === null ? null : Number(r.recorded_by),
    recordedByName: r.recorded_by_name,
    notes: r.notes,
    createdAt: r.created_at,
  };
}

function mapIssueRow(r: IssueRow): IssueView {
  return {
    id: Number(r.id),
    vehicleId: Number(r.vehicle_id),
    title: r.title,
    description: r.description,
    severity: r.severity,
    status: r.status,
    reportedBy: r.reported_by === null ? null : Number(r.reported_by),
    reportedByName: r.reported_by_name,
    resolutionNote: r.resolution_note,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    ...(r.plate_number !== undefined
      ? {
          plateNumber: r.plate_number,
          brand: r.brand,
          model: r.model,
          branchId: r.branch_id === undefined ? undefined : Number(r.branch_id),
          branchName: r.branch_name,
        }
      : {}),
  };
}

function mapFollowUpRow(r: FollowUpRow): FollowUpView {
  return {
    id: Number(r.id),
    vehicleId: Number(r.vehicle_id),
    category: r.category,
    title: r.title,
    notes: r.notes,
    picUserId: r.pic_user_id === null ? null : Number(r.pic_user_id),
    picName: r.pic_name,
    dueDate: r.due_date,
    status: r.status,
    createdBy: r.created_by === null ? null : Number(r.created_by),
    createdByName: r.created_by_name,
    createdAt: r.created_at,
    updatedBy: r.updated_by === null ? null : Number(r.updated_by),
    updatedByName: r.updated_by_name,
    updatedAt: r.updated_at,
    ...(r.plate_number !== undefined
      ? {
          plateNumber: r.plate_number,
          brand: r.brand,
          model: r.model,
          branchId: r.branch_id === undefined ? undefined : Number(r.branch_id),
          branchName: r.branch_name,
        }
      : {}),
  };
}

export function getVehicleDetail(user: SessionUser, vehicleId: number): VehicleDetail {
  const db = getDb();

  const row = db.prepare(`${VEHICLE_SELECT} WHERE v.id = ?`).get(vehicleId) as unknown as VehicleRow | undefined;
  if (!row) throw new NotFoundError("Kendaraan tidak ditemukan.");

  if (
    !canViewVehicle(
      { id: user.id, role: user.role, branchId: user.branchId },
      { branchId: Number(row.branch_id), ownershipType: row.ownership_type },
    )
  ) {
    throw new ForbiddenError("Kendaraan ini berada di luar cakupan cabang Anda.");
  }

  const docs = (
    db.prepare("SELECT * FROM documents WHERE vehicle_id = ? ORDER BY expiry_date ASC").all(vehicleId) as unknown as DocRow[]
  ).map(mapDocRow);

  const serviceRecords = (
    db
      .prepare(
        `SELECT s.*, u.name AS created_by_name FROM service_records s
         LEFT JOIN users u ON u.id = s.created_by
         WHERE s.vehicle_id = ? ORDER BY s.service_date DESC, s.id DESC`,
      )
      .all(vehicleId) as unknown as ServiceRow[]
  ).map(mapServiceRow);

  const odometerReadings = (
    db
      .prepare(
        `SELECT r.*, u.name AS recorded_by_name FROM odometer_readings r
         LEFT JOIN users u ON u.id = r.recorded_by
         WHERE r.vehicle_id = ? ORDER BY r.reading_date DESC, r.id DESC`,
      )
      .all(vehicleId) as unknown as ReadingRow[]
  ).map(mapReadingRow);

  const issues = listIssues(user, { vehicleId });
  const followUps = listFollowUps(user, { vehicleId });
  const scanLogs = (
    db
      .prepare(
        `SELECT s.id, s.method, s.created_at, u.name AS user_name
         FROM scan_logs s LEFT JOIN users u ON u.id = s.user_id
         WHERE s.vehicle_id = ? ORDER BY s.created_at DESC, s.id DESC LIMIT 10`,
      )
      .all(vehicleId) as unknown as { id: number; method: ScanMethod; created_at: string; user_name: string | null }[]
  ).map(
    (s): ScanLogView => ({
      id: Number(s.id),
      method: s.method,
      createdAt: s.created_at,
      userName: s.user_name,
    }),
  );

  const gateLogs = (
    db
      .prepare(
        `SELECT g.*, u.name AS recorded_by_name
         FROM gate_logs g LEFT JOIN users u ON u.id = g.recorded_by
         WHERE g.vehicle_id = ? ORDER BY g.recorded_at DESC, g.id DESC LIMIT 30`,
      )
      .all(vehicleId) as unknown as {
      id: number;
      vehicle_id: number;
      direction: GateDirection;
      driver_name: string;
      destination: string | null;
      odometer: number;
      notes: string | null;
      recorded_by: number | null;
      recorded_by_name: string | null;
      recorded_at: string;
    }[]
  ).map(
    (g): GateLogView => ({
      id: Number(g.id),
      vehicleId: Number(g.vehicle_id),
      direction: g.direction,
      driverName: g.driver_name,
      destination: g.destination,
      odometer: Number(g.odometer),
      notes: g.notes,
      recordedBy: g.recorded_by === null ? null : Number(g.recorded_by),
      recordedByName: g.recorded_by_name,
      recordedAt: g.recorded_at,
    }),
  );

  const base = buildListItem(row, docs, issues.filter((i) => i.status !== "RESOLVED").length);
  return {
    ...base,
    qrToken: row.qr_token,
    perms: vehiclePermissions(
      { id: user.id, role: user.role, branchId: user.branchId },
      { branchId: Number(row.branch_id), ownershipType: row.ownership_type },
    ),
    documents: docs,
    serviceRecords,
    odometerReadings,
    gateLogs,
    latestGateLog: gateLogs[0] ?? null,
    issues,
    followUps,
    scanLogs,
  };
}

export function getVehicleByToken(user: SessionUser, token: string): VehicleDetail {
  const db = getDb();
  const row = db.prepare("SELECT id FROM vehicles WHERE qr_token = ?").get(token) as { id: number } | undefined;
  if (!row) throw new NotFoundError("QR code tidak dikenali atau sudah tidak berlaku.");
  return getVehicleDetail(user, Number(row.id));
}

// ---------------------------------------------------------------------------
// Documents, issues, follow-ups
// ---------------------------------------------------------------------------

export function listDocuments(user: SessionUser): DocumentWithVehicle[] {
  const db = getDb();
  const scope = scopeClause(user);
  const rows = db
    .prepare(
      `SELECT d.*, v.plate_number, v.brand, v.model, v.branch_id, b.name AS branch_name,
              v.ownership_type, v.assigned_user_name, v.current_odometer AS vehicle_current_odometer
       FROM documents d
       JOIN vehicles v ON v.id = d.vehicle_id
       JOIN branches b ON b.id = v.branch_id
       ${scope.sql}
       ORDER BY d.expiry_date ASC, v.plate_number ASC`,
    )
    .all(...scope.params) as unknown as (DocRow & {
    plate_number: string;
    brand: string;
    model: string;
    branch_id: number;
    branch_name: string;
    ownership_type: OwnershipType;
    assigned_user_name: string;
    vehicle_current_odometer: number;
  })[];

  return rows.map((r) => ({
    ...mapDocRow(r),
    plateNumber: r.plate_number,
    brand: r.brand,
    model: r.model,
    branchId: Number(r.branch_id),
    branchName: r.branch_name,
    ownershipType: r.ownership_type,
    assignedUserName: r.assigned_user_name,
    vehicleCurrentOdometer: Number(r.vehicle_current_odometer),
  }));
}

export function listIssues(user: SessionUser, opts?: { vehicleId?: number }): IssueView[] {
  const db = getDb();
  const scope = scopeClause(user);
  const params = [...scope.params];
  let where = scope.sql;
  if (opts?.vehicleId !== undefined) {
    where += `${where ? " AND" : " WHERE"} i.vehicle_id = ?`;
    params.push(opts.vehicleId);
  }
  const rows = db
    .prepare(
      `SELECT i.*, u.name AS reported_by_name, v.plate_number, v.brand, v.model, v.branch_id, b.name AS branch_name
       FROM issues i
       JOIN vehicles v ON v.id = i.vehicle_id
       JOIN branches b ON b.id = v.branch_id
       LEFT JOIN users u ON u.id = i.reported_by
       ${where}
       ORDER BY CASE i.status WHEN 'OPEN' THEN 0 WHEN 'IN_REVIEW' THEN 1 ELSE 2 END, i.created_at DESC`,
    )
    .all(...params) as unknown as IssueRow[];
  return rows.map(mapIssueRow);
}

export function listFollowUps(user: SessionUser, opts?: { vehicleId?: number }): FollowUpView[] {
  const db = getDb();
  const scope = scopeClause(user);
  const params = [...scope.params];
  let where = scope.sql;
  if (opts?.vehicleId !== undefined) {
    where += `${where ? " AND" : " WHERE"} f.vehicle_id = ?`;
    params.push(opts.vehicleId);
  }
  const rows = db
    .prepare(
      `SELECT f.*, pic.name AS pic_name, cr.name AS created_by_name, up.name AS updated_by_name,
              v.plate_number, v.brand, v.model, v.branch_id, b.name AS branch_name
       FROM follow_ups f
       JOIN vehicles v ON v.id = f.vehicle_id
       JOIN branches b ON b.id = v.branch_id
       LEFT JOIN users pic ON pic.id = f.pic_user_id
       LEFT JOIN users cr ON cr.id = f.created_by
       LEFT JOIN users up ON up.id = f.updated_by
       ${where}
       ORDER BY CASE f.status WHEN 'OPEN' THEN 0 WHEN 'IN_PROGRESS' THEN 1 ELSE 2 END,
                CASE WHEN f.due_date IS NULL THEN 1 ELSE 0 END, f.due_date ASC, f.created_at DESC`,
    )
    .all(...params) as unknown as FollowUpRow[];
  return rows.map(mapFollowUpRow);
}

// ---------------------------------------------------------------------------
// Activity, notifications, scans
// ---------------------------------------------------------------------------

export function getActivityLogs(user: SessionUser, limit = 200): ActivityLogView[] {
  const db = getDb();
  const rows =
    canViewAllBranches(user.role)
      ? (db
          .prepare(
            `SELECT a.*, v.plate_number FROM activity_logs a
             LEFT JOIN vehicles v ON v.id = a.vehicle_id
             ORDER BY a.created_at DESC, a.id DESC LIMIT ?`,
          )
          .all(limit) as unknown as (ActivityRow & { plate_number: string | null })[])
      : (db
          .prepare(
            `SELECT a.*, v.plate_number FROM activity_logs a
             JOIN vehicles v ON v.id = a.vehicle_id
             WHERE v.branch_id = ?
             ORDER BY a.created_at DESC, a.id DESC LIMIT ?`,
          )
          .all(user.branchId ?? -1, limit) as unknown as (ActivityRow & { plate_number: string | null })[]);
  return rows.map((r) => ({
    id: Number(r.id),
    userId: r.user_id === null ? null : Number(r.user_id),
    actorName: r.actor_name,
    actorRole: r.actor_role as Role,
    action: r.action,
    entityType: r.entity_type,
    entityId: r.entity_id === null ? null : Number(r.entity_id),
    vehicleId: r.vehicle_id === null ? null : Number(r.vehicle_id),
    description: r.description,
    createdAt: r.created_at,
    vehiclePlate: r.plate_number,
  }));
}

interface ActivityRow {
  id: number;
  user_id: number | null;
  actor_name: string;
  actor_role: string;
  action: string;
  entity_type: string;
  entity_id: number | null;
  vehicle_id: number | null;
  description: string;
  created_at: string;
}

export function getNotifications(userId: number, limit = 20): NotificationView[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT ?")
    .all(userId, limit) as unknown as {
    id: number;
    title: string;
    message: string;
    type: string;
    link: string | null;
    vehicle_id: number | null;
    is_read: number;
    created_at: string;
  }[];
  return rows.map((n) => ({
    id: Number(n.id),
    title: n.title,
    message: n.message,
    type: n.type,
    link: n.link,
    vehicleId: n.vehicle_id === null ? null : Number(n.vehicle_id),
    isRead: Number(n.is_read) === 1,
    createdAt: n.created_at,
  }));
}

export function getRecentScans(user: SessionUser, limit = 6): ScanLogView[] {
  const db = getDb();
  const scope = scopeClause(user, "v.branch_id");
  const rows = db
    .prepare(
      `SELECT s.id, s.method, s.created_at, u.name AS user_name, v.id AS vehicle_id, v.plate_number, v.brand, v.model,
              b.name AS branch_name
       FROM scan_logs s
       JOIN vehicles v ON v.id = s.vehicle_id
       JOIN branches b ON b.id = v.branch_id
       LEFT JOIN users u ON u.id = s.user_id
       ${scope.sql}
       ORDER BY s.created_at DESC, s.id DESC LIMIT ?`,
    )
    .all(...scope.params, limit) as unknown as {
    id: number;
    method: ScanMethod;
    created_at: string;
    user_name: string | null;
    vehicle_id: number;
    plate_number: string;
    brand: string;
    model: string;
    branch_name: string;
  }[];
  return rows.map((r) => ({
    id: Number(r.id),
    method: r.method,
    createdAt: r.created_at,
    userName: r.user_name,
    vehicleId: Number(r.vehicle_id),
    plateNumber: r.plate_number,
    brand: r.brand,
    model: r.model,
    branchName: r.branch_name,
  }));
}

export function getOpenFollowUpCount(user: SessionUser): number {
  const db = getDb();
  const scope = scopeClause(user);
  const row = db
    .prepare(
      `SELECT COUNT(*) AS c FROM follow_ups f JOIN vehicles v ON v.id = f.vehicle_id
       ${scope.sql ? `${scope.sql} AND f.status != 'DONE'` : "WHERE f.status != 'DONE'"}`,
    )
    .get(...scope.params) as { c: number };
  return Number(row.c);
}

// ---------------------------------------------------------------------------
// Aggregations
// ---------------------------------------------------------------------------

export function computeBranchStats(branches: Branch[], vehicles: VehicleListItem[]): BranchStat[] {
  return branches.map((b) => {
    const list = vehicles.filter((v) => v.branchId === b.id);
    return {
      branchId: b.id,
      branchName: b.name,
      branchCode: b.code,
      total: list.length,
      operational: list.filter((v) => v.ownershipType === "OPERATIONAL").length,
      logistic: list.filter((v) => v.ownershipType === "LOGISTIC").length,
      personal: list.filter((v) => v.ownershipType === "PERSONAL").length,
      overdue: list.filter((v) => v.health.level === "OVERDUE").length,
      dueSoon: list.filter((v) => v.health.level === "DUE_SOON").length,
      ok: list.filter((v) => v.health.level === "OK").length,
    };
  });
}

export function getDashboardData(user: SessionUser): DashboardData {
  const db = getDb();
  const vehicles = listVehicles(user);
  const allBranches = getBranches();
  const branches = canViewAllBranches(user.role) ? allBranches : allBranches.filter((b) => b.id === user.branchId);
  const branchStats = computeBranchStats(branches, vehicles);

  const docs = listDocuments(user);
  const expiringDocs = docs.filter((d) => d.level !== "OK").slice(0, 6);

  const followUps = listFollowUps(user);
  const activeFollowUps = followUps.filter((f) => f.status !== "DONE");
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const scope = scopeClause(user);
  const scanRow = db
    .prepare(
      `SELECT COUNT(*) AS c FROM scan_logs s JOIN vehicles v ON v.id = s.vehicle_id
       ${scope.sql ? `${scope.sql} AND s.created_at >= ?` : "WHERE s.created_at >= ?"}`,
    )
    .get(...scope.params, since) as { c: number };

  const healthRank = (level: string) => (level === "OVERDUE" ? 0 : level === "DUE_SOON" ? 1 : level === "INACTIVE" ? 3 : 2);
  const priorityVehicles = [...vehicles]
    .filter((v) => v.health.level === "OVERDUE" || v.health.level === "DUE_SOON")
    .sort((a, b) => healthRank(a.health.level) - healthRank(b.health.level) || a.plateNumber.localeCompare(b.plateNumber))
    .slice(0, 5);

  return {
    totalVehicles: vehicles.length,
    operationalCount: vehicles.filter((v) => v.ownershipType === "OPERATIONAL").length,
    logisticCount: vehicles.filter((v) => v.ownershipType === "LOGISTIC").length,
    personalCount: vehicles.filter((v) => v.ownershipType === "PERSONAL").length,
    overdueVehicles: vehicles.filter((v) => v.health.level === "OVERDUE").length,
    overdueMaintenance: vehicles.filter((v) => v.maintenance.level === "OVERDUE").length,
    overdueDocs: vehicles.filter((v) => v.docLevel === "OVERDUE").length,
    dueSoonVehicles: vehicles.filter((v) => v.health.level === "DUE_SOON").length,
    healthyVehicles: vehicles.filter((v) => v.health.level === "OK").length,
    activeFollowUps: activeFollowUps.length,
    overdueFollowUps: activeFollowUps.filter((f) => f.dueDate !== null && f.dueDate < today).length,
    expiringDocs,
    branchStats,
    recentActivity: getActivityLogs(user, 6),
    activeFollowUpList: activeFollowUps.slice(0, 5),
    priorityVehicles,
    scanCountLast7Days: Number(scanRow.c),
  };
}

export function getReportData(user: SessionUser): ReportData {
  const vehicles = listVehicles(user);
  const allBranches = getBranches();
  const branches = canViewAllBranches(user.role) ? allBranches : allBranches.filter((b) => b.id === user.branchId);
  const total = vehicles.length || 1;
  const maintenanceOk = vehicles.filter((v) => v.maintenance.level !== "OVERDUE").length;
  const docsOk = vehicles.filter((v) => v.docLevel !== "OVERDUE").length;
  const severityRank = (level: string) => (level === "OVERDUE" ? 0 : level === "DUE_SOON" ? 1 : 2);
  const priorityVehicles = [...vehicles]
    .filter((v) => v.health.level === "OVERDUE" || v.health.level === "DUE_SOON")
    .sort((a, b) => severityRank(a.health.level) - severityRank(b.health.level) || a.plateNumber.localeCompare(b.plateNumber))
    .slice(0, 12);

  return {
    totalVehicles: vehicles.length,
    operationalCount: vehicles.filter((v) => v.ownershipType === "OPERATIONAL").length,
    logisticCount: vehicles.filter((v) => v.ownershipType === "LOGISTIC").length,
    personalCount: vehicles.filter((v) => v.ownershipType === "PERSONAL").length,
    maintenanceCompliancePct: Math.round((maintenanceOk / total) * 100),
    documentCompliancePct: Math.round((docsOk / total) * 100),
    branches: computeBranchStats(branches, vehicles),
    priorityVehicles,
    generatedAt: new Date().toISOString(),
  };
}

export function findDuplicatePlate(plate: string, excludeId?: number): { id: number; plateNumber: string; brand: string; model: string; branchName: string; createdAt: string } | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT v.id, v.plate_number, v.brand, v.model, b.name AS branch_name, v.created_at
       FROM vehicles v JOIN branches b ON b.id = v.branch_id
       WHERE UPPER(REPLACE(v.plate_number, ' ', '')) = UPPER(?)
       ${excludeId !== undefined ? "AND v.id != ?" : ""} LIMIT 1`,
    )
    .get(...([plate.replace(/[^A-Za-z0-9-]/g, ""), ...(excludeId !== undefined ? [excludeId] : [])] as (string | number)[])) as
    | { id: number; plate_number: string; brand: string; model: string; branch_name: string; created_at: string }
    | undefined;
  if (!row) return null;
  return {
    id: Number(row.id),
    plateNumber: row.plate_number,
    brand: row.brand,
    model: row.model,
    branchName: row.branch_name,
    createdAt: row.created_at,
  };
}


