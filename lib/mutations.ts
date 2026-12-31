import { randomBytes } from "node:crypto";
import { z } from "zod";
import { getDb } from "./db";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "./errors";
import { addMonths, canonicalPlate, formatNumber, nowIso, PLATE_REGEX, todayStr } from "./format";
import { computeDocLevel, computeMaintenance, enrichDocument } from "./health";
import {
  DOC_TYPE_LABELS,
  FOLLOWUP_CATEGORY_LABELS,
  FOLLOWUP_STATUS_LABELS,
  ISSUE_STATUS_LABELS,
} from "./labels";
import { canCreateVehicle, canEditFollowUp, canManageOwnFollowUps, vehiclePermissions } from "./permissions";
import { findDuplicatePlate } from "./queries";
import type {
  DocType,
  FollowUpCategory,
  FollowUpStatus,
  IssueStatus,
  OwnershipType,
  ServiceType,
  SessionUser,
  VehicleStatus,
  VehicleType,
} from "./types";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function parse<T extends z.ZodTypeAny>(schema: T, data: unknown): z.infer<T> {
  const res = schema.safeParse(data);
  if (!res.success) {
    const first = res.error.issues[0];
    const path = first?.path.join(".");
    throw new ValidationError(first?.message ?? "Data yang dikirim tidak valid.", path ? { field: path } : undefined);
  }
  return res.data;
}

function isValidDateOnly(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const dt = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(dt.getTime()) && dt.toISOString().slice(0, 10) === value;
}

function newQrToken(): string {
  return randomBytes(12).toString("base64url");
}

function logActivity(
  actor: Pick<SessionUser, "id" | "name" | "role">,
  action: string,
  entityType: string,
  entityId: number | null,
  vehicleId: number | null,
  description: string,
  createdAt: string = nowIso(),
): void {
  getDb()
    .prepare(
      `INSERT INTO activity_logs (user_id, actor_name, actor_role, action, entity_type, entity_id, vehicle_id, description, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(actor.id, actor.name, actor.role, action, entityType, entityId, vehicleId, description, createdAt);
}

function notify(
  userId: number,
  vehicleId: number | null,
  title: string,
  message: string,
  type: string,
  link: string | null,
): void {
  getDb()
    .prepare(
      `INSERT INTO notifications (user_id, vehicle_id, title, message, type, link, is_read, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
    )
    .run(userId, vehicleId, title, message, type, link, nowIso());
}

interface VehicleGuardRow {
  id: number;
  plate_number: string;
  brand: string;
  model: string;
  branch_id: number;
  branch_name: string;
  ownership_type: OwnershipType;
  status: VehicleStatus;
  current_odometer: number;
  odometer_updated_at: string | null;
  service_interval_km: number;
  service_interval_months: number;
  last_service_date: string | null;
  last_service_odometer: number | null;
  next_service_date: string | null;
  next_service_odometer: number | null;
}

function getVehicleGuard(vehicleId: number): VehicleGuardRow {
  const row = getDb()
    .prepare(
      `SELECT v.id, v.plate_number, v.brand, v.model, v.branch_id, b.name AS branch_name, v.ownership_type, v.status,
              v.current_odometer, v.odometer_updated_at, v.service_interval_km, v.service_interval_months,
              v.last_service_date, v.last_service_odometer, v.next_service_date, v.next_service_odometer
       FROM vehicles v JOIN branches b ON b.id = v.branch_id WHERE v.id = ?`,
    )
    .get(vehicleId) as unknown as VehicleGuardRow | undefined;
  if (!row) throw new NotFoundError("Kendaraan tidak ditemukan.");
  return {
    ...row,
    id: Number(row.id),
    branch_id: Number(row.branch_id),
    current_odometer: Number(row.current_odometer),
    service_interval_km: Number(row.service_interval_km),
    service_interval_months: Number(row.service_interval_months),
    last_service_odometer: row.last_service_odometer === null ? null : Number(row.last_service_odometer),
    next_service_odometer: row.next_service_odometer === null ? null : Number(row.next_service_odometer),
  };
}

function getPerms(actor: SessionUser, v: { branch_id: number; ownership_type: OwnershipType }) {
  return vehiclePermissions(
    { id: actor.id, role: actor.role, branchId: actor.branchId },
    { branchId: v.branch_id, ownershipType: v.ownership_type },
  );
}

function ensureBranchExists(branchId: number): void {
  const row = getDb().prepare("SELECT id FROM branches WHERE id = ?").get(branchId);
  if (!row) throw new ValidationError("Cabang yang dipilih tidak ditemukan.", { field: "branchId" });
}

// ---------------------------------------------------------------------------
// Zod schemas
// ---------------------------------------------------------------------------

const dateSchema = z
  .string()
  .trim()
  .refine(isValidDateOnly, "Tanggal tidak valid. Gunakan format YYYY-MM-DD.");

function nullableText(max: number, label: string) {
  return z
    .preprocess(
      (v) => (v === "" || v === undefined || v === null ? null : typeof v === "string" ? v.trim() : v),
      z.string().max(max, `${label} maksimal ${max} karakter.`).nullable(),
    )
    .transform((v) => v ?? null);
}

function nullableNumber() {
  return z
    .preprocess(
      (v) => (v === "" || v === undefined || v === null ? null : v),
      z.coerce.number({ invalid_type_error: "Nilai tidak valid." }).int("Harus berupa bilangan bulat.").positive("Nilai harus lebih dari 0.").nullable(),
    )
    .transform((v) => (v === null ? null : Number(v)));
}

function nullableDate() {
  return z.preprocess(
    (v) => (v === "" || v === undefined || v === null ? null : v),
    dateSchema.nullable(),
  );
}

const plateSchema = z
  .string({ required_error: "Nomor polisi wajib diisi." })
  .trim()
  .min(3, "Nomor polisi wajib diisi.")
  .max(16, "Nomor polisi terlalu panjang.")
  .transform(canonicalPlate)
  .refine((v) => PLATE_REGEX.test(v), "Format nomor polisi tidak valid. Contoh: B 1284 KZJ.");

const optionalEmail = z
  .preprocess(
    (v) => (v === "" || v === undefined || v === null ? null : typeof v === "string" ? v.trim() : v),
    z.string().email("Format email pengguna tidak valid.").nullable(),
  )
  .transform((v) => v ?? null);

const optionalPhone = z
  .preprocess(
    (v) => (v === "" || v === undefined || v === null ? null : typeof v === "string" ? v.trim() : v),
    z
      .string()
      .regex(/^[0-9+\-\s()]{6,24}$/, "Nomor telepon tidak valid (6–24 digit).")
      .nullable(),
  )
  .transform((v) => v ?? null);

const DOC_TYPES = ["STNK", "TAX", "INSURANCE", "KIR", "OTHER"] as const;
const VEHICLE_TYPES = ["CAR", "MOTORCYCLE", "VAN", "TRUCK"] as const;
const OWNERSHIP_TYPES = ["PERSONAL", "OPERATIONAL", "LOGISTIC"] as const;
const VEHICLE_STATUSES = ["ACTIVE", "IN_SERVICE", "INACTIVE"] as const;
const SERVICE_TYPES = ["PERIODIC", "REPAIR", "INSPECTION", "TIRES", "OTHER"] as const;
const SEVERITIES = ["LOW", "MEDIUM", "HIGH"] as const;
const ISSUE_STATUSES = ["OPEN", "IN_REVIEW", "RESOLVED"] as const;
const FOLLOWUP_CATEGORIES = ["MAINTENANCE", "DOCUMENT", "ISSUE"] as const;
const FOLLOWUP_STATUSES = ["OPEN", "IN_PROGRESS", "DONE"] as const;

const docInputSchema = z.object({
  type: z.enum(DOC_TYPES),
  documentNumber: nullableText(60, "Nomor dokumen"),
  expiryDate: nullableDate(),
  reminderDays: z.coerce
    .number({ invalid_type_error: "Pengingat harus berupa angka." })
    .int("Pengingat harus berupa bilangan bulat.")
    .min(0, "Pengingat minimal 0 hari.")
    .max(365, "Pengingat maksimal 365 hari.")
    .default(30),
  notes: nullableText(200, "Catatan dokumen"),
});

const vehicleCoreSchema = z.object({
  plateNumber: plateSchema,
  brand: z.string().trim().min(2, "Merek minimal 2 karakter.").max(40, "Merek maksimal 40 karakter."),
  model: z.string().trim().min(1, "Model wajib diisi.").max(40, "Model maksimal 40 karakter."),
  variant: nullableText(60, "Varian"),
  year: z.preprocess(
    (v) => (v === "" || v === undefined || v === null ? null : v),
    z.coerce
      .number({ invalid_type_error: "Tahun tidak valid." })
      .int("Tahun harus berupa angka.")
      .min(1980, "Tahun minimal 1980.")
      .max(new Date().getFullYear() + 1, "Tahun tidak boleh lebih dari tahun depan.")
      .nullable(),
  ),
  color: nullableText(40, "Warna"),
  vendorService: nullableText(120, "Vendor servis"),
  vehicleType: z.enum(VEHICLE_TYPES, { errorMap: () => ({ message: "Jenis kendaraan tidak valid." }) }),
  ownershipType: z.enum(OWNERSHIP_TYPES, { errorMap: () => ({ message: "Kategori kepemilikan tidak valid." }) }),
  branchId: z.coerce.number({ invalid_type_error: "Cabang wajib dipilih." }).int().positive("Cabang wajib dipilih."),
  assignedUserName: z
    .string()
    .trim()
    .min(2, "Nama pengguna/pengemudi wajib diisi.")
    .max(80, "Nama pengguna maksimal 80 karakter."),
  assignedUserPhone: optionalPhone,
  assignedUserEmail: optionalEmail,
  status: z.enum(VEHICLE_STATUSES).default("ACTIVE"),
  serviceIntervalKm: z.coerce
    .number({ invalid_type_error: "Interval servis tidak valid." })
    .int("Interval servis harus berupa angka.")
    .min(1000, "Interval servis minimal 1.000 km.")
    .max(50000, "Interval servis maksimal 50.000 km."),
  serviceIntervalMonths: z.coerce
    .number({ invalid_type_error: "Interval bulan tidak valid." })
    .int("Interval bulan harus berupa angka.")
    .min(1, "Interval bulan minimal 1.")
    .max(36, "Interval bulan maksimal 36."),
  nextServiceOdometer: z.coerce
    .number({ invalid_type_error: "Target odometer servis tidak valid." })
    .int("Target odometer harus berupa angka.")
    .min(0, "Target odometer tidak boleh negatif.")
    .max(2_000_000, "Target odometer terlalu besar."),
  nextServiceDate: dateSchema,
  notes: nullableText(500, "Catatan"),
});

const createVehicleSchema = vehicleCoreSchema
  .extend({
    currentOdometer: z.coerce
      .number({ invalid_type_error: "Odometer awal tidak valid." })
      .int("Odometer awal harus berupa angka.")
      .min(0, "Odometer awal tidak boleh negatif.")
      .max(2_000_000, "Odometer awal terlalu besar."),
    documents: z.array(docInputSchema).max(10, "Maksimal 10 dokumen.").default([]),
  })
  .superRefine((data, ctx) => {
    if (data.nextServiceOdometer < data.currentOdometer) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["nextServiceOdometer"],
        message: "Target servis berikutnya tidak boleh lebih kecil dari odometer saat ini.",
      });
    }
  });

const updateVehicleSchema = vehicleCoreSchema;

const odometerSchema = z.object({
  reading: z.coerce
    .number({ invalid_type_error: "Odometer tidak valid." })
    .int("Odometer harus berupa angka.")
    .min(0, "Odometer tidak boleh negatif.")
    .max(2_000_000, "Odometer terlalu besar."),
  readingDate: dateSchema,
  notes: nullableText(200, "Catatan"),
  source: z.enum(["MANUAL", "QR_SCAN"]).default("MANUAL"),
});

const serviceSchema = z.object({
  serviceDate: dateSchema,
  odometer: z.coerce
    .number({ invalid_type_error: "Odometer servis tidak valid." })
    .int("Odometer servis harus berupa angka.")
    .min(0, "Odometer servis tidak boleh negatif.")
    .max(2_000_000, "Odometer servis terlalu besar."),
  serviceType: z.enum(SERVICE_TYPES, { errorMap: () => ({ message: "Jenis servis tidak valid." }) }),
  description: z.string().trim().min(5, "Deskripsi servis minimal 5 karakter.").max(500, "Deskripsi maksimal 500 karakter."),
  workshop: nullableText(80, "Nama bengkel"),
  cost: z.coerce
    .number({ invalid_type_error: "Biaya tidak valid." })
    .int("Biaya harus berupa angka.")
    .min(0, "Biaya tidak boleh negatif.")
    .max(1_000_000_000, "Biaya terlalu besar.")
    .default(0),
});

const documentSchema = z.object({
  type: z.enum(DOC_TYPES, { errorMap: () => ({ message: "Jenis dokumen tidak valid." }) }),
  documentNumber: nullableText(60, "Nomor dokumen"),
  expiryDate: dateSchema,
  reminderDays: z.coerce
    .number({ invalid_type_error: "Pengingat tidak valid." })
    .int("Pengingat harus berupa angka.")
    .min(0, "Pengingat minimal 0 hari.")
    .max(365, "Pengingat maksimal 365 hari.")
    .default(30),
  notes: nullableText(200, "Catatan dokumen"),
});

const issueCreateSchema = z.object({
  title: z.string().trim().min(4, "Judul masalah minimal 4 karakter.").max(120, "Judul maksimal 120 karakter."),
  description: z.string().trim().min(10, "Deskripsi masalah minimal 10 karakter.").max(1500, "Deskripsi maksimal 1.500 karakter."),
  severity: z.enum(SEVERITIES, { errorMap: () => ({ message: "Tingkat keparahan tidak valid." }) }),
});

const issueUpdateSchema = z.object({
  status: z.enum(ISSUE_STATUSES, { errorMap: () => ({ message: "Status masalah tidak valid." }) }),
  resolutionNote: nullableText(1000, "Catatan penyelesaian"),
});

const followUpBaseSchema = z.object({
  category: z.enum(FOLLOWUP_CATEGORIES, { errorMap: () => ({ message: "Kategori tindak lanjut tidak valid." }) }),
  title: z.string().trim().min(4, "Judul tindak lanjut minimal 4 karakter.").max(120, "Judul maksimal 120 karakter."),
  notes: nullableText(1000, "Catatan"),
  picUserId: nullableNumber(),
  dueDate: nullableDate(),
  status: z.enum(FOLLOWUP_STATUSES).default("OPEN"),
});

const followUpCreateSchema = followUpBaseSchema.extend({
  vehicleId: z.coerce.number({ invalid_type_error: "Kendaraan wajib dipilih." }).int().positive("Kendaraan wajib dipilih."),
});

const followUpUpdateSchema = followUpBaseSchema;

const reminderSchema = z.object({
  vehicleId: z.coerce.number().int().positive(),
  category: z.enum(FOLLOWUP_CATEGORIES).default("MAINTENANCE"),
  message: nullableText(400, "Pesan pengingat"),
});

// ---------------------------------------------------------------------------
// Vehicle registration & updates
// ---------------------------------------------------------------------------

interface CleanDocInput {
  type: DocType;
  documentNumber: string | null;
  expiryDate: string;
  reminderDays: number;
  notes: string | null;
}

function validateRegistrationDocs(raw: z.infer<typeof docInputSchema>[]): CleanDocInput[] {
  const docs = raw.filter((d): d is z.infer<typeof docInputSchema> & { expiryDate: string } => d.expiryDate !== null);
  const seen = new Set<string>();
  for (const d of docs) {
    if (d.type !== "OTHER" && seen.has(d.type)) {
      throw new ValidationError(`Dokumen ${DOC_TYPE_LABELS[d.type]} diisi lebih dari sekali.`, {
        field: "documents",
      });
    }
    seen.add(d.type);
    if (d.type !== "OTHER" && (!d.documentNumber || d.documentNumber.length < 3)) {
      throw new ValidationError(`Nomor ${DOC_TYPE_LABELS[d.type]} wajib diisi (minimal 3 karakter).`, {
        field: `documents.${d.type}.documentNumber`,
      });
    }
  }
  const stnk = docs.find((d) => d.type === "STNK");
  if (!stnk) {
    throw new ValidationError("Nomor STNK dan tanggal berlaku STNK wajib diisi sebelum registrasi.", {
      field: "documents.STNK",
    });
  }
  if (!stnk.documentNumber || stnk.documentNumber.length < 5) {
    throw new ValidationError("Nomor STNK wajib diisi (minimal 5 karakter).", {
      field: "documents.STNK.documentNumber",
    });
  }
  return docs;
}

export interface CreateVehicleResult {
  id: number;
  qrToken: string;
  plateNumber: string;
}

export function createVehicle(actor: SessionUser, raw: unknown): CreateVehicleResult {
  if (!canCreateVehicle(actor)) {
    throw new ForbiddenError("Peran Anda tidak memiliki izin untuk menambah kendaraan.");
  }
  const input = parse(createVehicleSchema, raw);

  // Scope enforcement by role.
  let branchId = input.branchId;
  if (actor.role === "GATE") {
    if (actor.branchId === null) throw new ForbiddenError("Akun Security Gate belum terhubung ke cabang.");
    if (input.ownershipType !== "OPERATIONAL" && input.ownershipType !== "LOGISTIC") {
      throw new ForbiddenError("Security Gate hanya dapat meregistrasi kendaraan operasional atau logistik.");
    }
    if (input.branchId !== actor.branchId) {
      throw new ForbiddenError("Security Gate hanya dapat meregistrasi kendaraan di cabangnya sendiri.");
    }
    branchId = actor.branchId;
  } else if (actor.role === "BRANCH_ADMIN") {
    if (actor.branchId === null) throw new ForbiddenError("Akun Branch Administrator belum terhubung ke cabang.");
    if (input.branchId !== actor.branchId) {
      throw new ForbiddenError("Anda hanya dapat menambah kendaraan di cabang Anda.");
    }
    branchId = actor.branchId;
  }
  ensureBranchExists(branchId);

  const duplicate = findDuplicatePlate(input.plateNumber);
  if (duplicate) {
    throw new ConflictError(
      `Nomor polisi ${duplicate.plateNumber} sudah terdaftar (${duplicate.brand} ${duplicate.model}, cabang ${duplicate.branchName}). Periksa kembali sebelum registrasi.`,
      { field: "plateNumber" },
    );
  }

  const docs = validateRegistrationDocs(input.documents);
  const db = getDb();
  const now = nowIso();
  const token = newQrToken();
  const plate = input.plateNumber;

  db.exec("BEGIN");
  try {
    const res = db
      .prepare(
        `INSERT INTO vehicles (
          qr_token, plate_number, brand, model, variant, year, color, vendor_service, vehicle_type, ownership_type,
          branch_id, assigned_user_name, assigned_user_phone, assigned_user_email, status,
          current_odometer, odometer_updated_at, service_interval_km, service_interval_months,
          last_service_date, last_service_odometer, next_service_date, next_service_odometer,
          notes, created_by, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        token,
        plate,
        input.brand,
        input.model,
        input.variant,
        input.year,
        input.color,
        input.vendorService,
        input.vehicleType,
        input.ownershipType,
        branchId,
        input.assignedUserName,
        input.assignedUserPhone,
        input.assignedUserEmail,
        input.status,
        input.currentOdometer,
        now,
        input.serviceIntervalKm,
        input.serviceIntervalMonths,
        input.nextServiceDate,
        input.nextServiceOdometer,
        input.notes,
        actor.id,
        now,
        now,
      );
    const id = Number(res.lastInsertRowid);

    const insertDoc = db.prepare(
      `INSERT INTO documents (vehicle_id, type, document_number, expiry_date, reminder_days, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const d of docs) {
      insertDoc.run(id, d.type, d.documentNumber, d.expiryDate, d.reminderDays, d.notes, now, now);
    }

    db.prepare(
      `INSERT INTO odometer_readings (vehicle_id, reading, reading_date, source, recorded_by, notes, created_at)
       VALUES (?, ?, ?, 'MANUAL', ?, ?, ?)`,
    ).run(id, input.currentOdometer, todayStr(), actor.id, "Odometer awal saat registrasi", now);

    db.exec("COMMIT");
    logActivity(
      actor,
      "vehicle.create",
      "vehicle",
      id,
      id,
      `Kendaraan ${plate} (${input.brand} ${input.model}) diregistrasi. QR code unik dibuat dan siap digunakan.`,
      now,
    );
    return { id, qrToken: token, plateNumber: plate };
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function updateVehicle(actor: SessionUser, vehicleId: number, raw: unknown): { id: number; plateNumber: string } {
  const existing = getVehicleGuard(vehicleId);
  const perms = getPerms(actor, existing);
  if (!perms.canEdit) throw new ForbiddenError("Anda tidak memiliki izin mengubah kendaraan ini.");

  const input = parse(updateVehicleSchema, raw);

  if (actor.role === "GATE") {
    if ((existing.ownership_type !== "OPERATIONAL" && existing.ownership_type !== "LOGISTIC") || existing.branch_id !== actor.branchId) {
      throw new ForbiddenError("Security Gate hanya dapat mengubah kendaraan operasional atau logistik di cabangnya.");
    }
    if (input.ownershipType !== "OPERATIONAL" && input.ownershipType !== "LOGISTIC") {
      throw new ForbiddenError("Security Gate tidak dapat mengubah kategori kendaraan menjadi pribadi.");
    }
    if (input.branchId !== actor.branchId) {
      throw new ForbiddenError("Security Gate tidak dapat memindahkan kendaraan ke cabang lain.");
    }
  } else if (actor.role === "BRANCH_ADMIN") {
    if (existing.branch_id !== actor.branchId || input.branchId !== actor.branchId) {
      throw new ForbiddenError("Branch Administrator hanya dapat mengelola kendaraan di cabangnya.");
    }
  }
  ensureBranchExists(input.branchId);

  if (input.nextServiceOdometer < existing.current_odometer) {
    throw new ValidationError(
      `Target servis berikutnya tidak boleh lebih kecil dari odometer saat ini (${formatNumber(existing.current_odometer)} km).`,
      { field: "nextServiceOdometer" },
    );
  }

  if (input.plateNumber !== existing.plate_number) {
    const duplicate = findDuplicatePlate(input.plateNumber, vehicleId);
    if (duplicate) {
      throw new ConflictError(`Nomor polisi ${duplicate.plateNumber} sudah digunakan kendaraan lain.`, {
        field: "plateNumber",
      });
    }
  }

  const db = getDb();
  const before = {
    plate_number: existing.plate_number,
    brand: existing.brand,
    model: existing.model,
    ownership_type: existing.ownership_type,
    branch_id: existing.branch_id,
    status: existing.status,
    assigned_user_name: (db.prepare("SELECT assigned_user_name FROM vehicles WHERE id = ?").get(vehicleId) as { assigned_user_name: string }).assigned_user_name,
    next_service_date: existing.next_service_date,
    next_service_odometer: existing.next_service_odometer,
  };
  const now = nowIso();

  db.prepare(
    `UPDATE vehicles SET
       plate_number = ?, brand = ?, model = ?, variant = ?, year = ?, color = ?, vendor_service = ?, vehicle_type = ?,
       ownership_type = ?, branch_id = ?, assigned_user_name = ?, assigned_user_phone = ?, assigned_user_email = ?,
       status = ?, service_interval_km = ?, service_interval_months = ?, next_service_date = ?, next_service_odometer = ?,
       notes = ?, updated_at = ?
     WHERE id = ?`,
  ).run(
    input.plateNumber,
    input.brand,
    input.model,
    input.variant,
    input.year,
    input.color,
    input.vendorService,
    input.vehicleType,
    input.ownershipType,
    input.branchId,
    input.assignedUserName,
    input.assignedUserPhone,
    input.assignedUserEmail,
    input.status,
    input.serviceIntervalKm,
    input.serviceIntervalMonths,
    input.nextServiceDate,
    input.nextServiceOdometer,
    input.notes,
    now,
    vehicleId,
  );

  const changed: string[] = [];
  if (before.plate_number !== input.plateNumber) changed.push("nomor polisi");
  if (before.brand !== input.brand || before.model !== input.model) changed.push("merek/model");
  if (before.assigned_user_name !== input.assignedUserName) changed.push("pengguna");
  if (before.ownership_type !== input.ownershipType) changed.push("kepemilikan");
  if (before.branch_id !== input.branchId) changed.push("cabang");
  if (before.status !== input.status) changed.push("status");
  if (before.next_service_date !== input.nextServiceDate || before.next_service_odometer !== input.nextServiceOdometer) {
    changed.push("jadwal servis");
  }
  if (changed.length === 0) changed.push("informasi kendaraan");

  logActivity(
    actor,
    "vehicle.update",
    "vehicle",
    vehicleId,
    vehicleId,
    `Data kendaraan ${input.plateNumber} diperbarui (${changed.join(", ")}).`,
    now,
  );
  return { id: vehicleId, plateNumber: input.plateNumber };
}

export function deleteVehicle(actor: SessionUser, vehicleId: number): { deleted: true; plateNumber: string } {
  const existing = getVehicleGuard(vehicleId);
  const perms = getPerms(actor, existing);
  if (!perms.canDelete) throw new ForbiddenError("Anda tidak memiliki izin menghapus kendaraan ini.");
  getDb().prepare("DELETE FROM vehicles WHERE id = ?").run(vehicleId);
  logActivity(
    actor,
    "vehicle.delete",
    "vehicle",
    vehicleId,
    null,
    `Kendaraan ${existing.plate_number} (${existing.brand} ${existing.model}) dihapus beserta seluruh riwayat terkait.`,
  );
  return { deleted: true, plateNumber: existing.plate_number };
}

export function rotateQr(actor: SessionUser, vehicleId: number): { qrToken: string } {
  const existing = getVehicleGuard(vehicleId);
  const perms = getPerms(actor, existing);
  if (!perms.canRotateQr) throw new ForbiddenError("Hanya Administrator yang dapat merotasi token QR.");
  const token = newQrToken();
  getDb().prepare("UPDATE vehicles SET qr_token = ?, updated_at = ? WHERE id = ?").run(token, nowIso(), vehicleId);
  logActivity(
    actor,
    "qr.rotate",
    "vehicle",
    vehicleId,
    vehicleId,
    `Token QR ${existing.plate_number} dirotasi. QR lama tidak lagi berlaku.`,
  );
  return { qrToken: token };
}

// ---------------------------------------------------------------------------
// Odometer
// ---------------------------------------------------------------------------

export function addOdometer(
  actor: SessionUser,
  vehicleId: number,
  raw: unknown,
): { reading: number; readingDate: string; currentOdometer: number } {
  const v = getVehicleGuard(vehicleId);
  const perms = getPerms(actor, v);
  if (!perms.canAddOdometer) throw new ForbiddenError("Anda tidak memiliki izin memperbarui odometer kendaraan ini.");

  const input = parse(odometerSchema, raw);
  if (input.reading < v.current_odometer) {
    throw new ValidationError(
      `Odometer tidak boleh lebih kecil dari pembacaan terakhir (${formatNumber(v.current_odometer)} km).`,
      { field: "reading" },
    );
  }
  const today = todayStr();
  if (input.readingDate > today) {
    throw new ValidationError("Tanggal pembacaan tidak boleh di masa depan.", { field: "readingDate" });
  }
  const db = getDb();
  const latest = db
    .prepare("SELECT reading_date FROM odometer_readings WHERE vehicle_id = ? ORDER BY reading_date DESC, id DESC LIMIT 1")
    .get(vehicleId) as { reading_date: string } | undefined;
  if (latest && input.readingDate < latest.reading_date) {
    throw new ValidationError(
      `Tanggal pembacaan tidak boleh lebih awal dari pembacaan terakhir (${latest.reading_date}).`,
      { field: "readingDate" },
    );
  }

  const now = nowIso();
  db.exec("BEGIN");
  try {
    db.prepare(
      `INSERT INTO odometer_readings (vehicle_id, reading, reading_date, source, recorded_by, notes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(vehicleId, input.reading, input.readingDate, input.source, actor.id, input.notes, now);
    db.prepare(
      "UPDATE vehicles SET current_odometer = ?, odometer_updated_at = ?, updated_at = ? WHERE id = ?",
    ).run(input.reading, now, now, vehicleId);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }

  logActivity(
    actor,
    "odometer.create",
    "odometer_reading",
    vehicleId,
    vehicleId,
    `Odometer ${v.plate_number} diperbarui dari ${formatNumber(v.current_odometer)} km menjadi ${formatNumber(input.reading)} km.`,
    now,
  );
  return { reading: input.reading, readingDate: input.readingDate, currentOdometer: input.reading };
}

const gateLogSchema = z.object({
  direction: z.enum(["OUT", "IN"], { errorMap: () => ({ message: "Arah pergerakan harus Keluar atau Masuk." }) }),
  driverName: z.string().trim().min(2, "Nama pengemudi minimal 2 karakter.").max(80, "Nama pengemudi maksimal 80 karakter."),
  destination: nullableText(120, "Tujuan / keperluan"),
  odometer: z.coerce
    .number({ invalid_type_error: "Odometer tidak valid." })
    .int("Odometer harus berupa angka.")
    .min(0, "Odometer tidak boleh negatif.")
    .max(2_000_000, "Odometer terlalu besar."),
  notes: nullableText(200, "Catatan"),
  source: z.enum(["MANUAL", "QR_SCAN"]).default("QR_SCAN"),
});

export function recordGateLog(
  actor: SessionUser,
  vehicleId: number,
  raw: unknown,
): { id: number; direction: "OUT" | "IN"; odometer: number; recordedAt: string } {
  const v = getVehicleGuard(vehicleId);
  const perms = getPerms(actor, v);
  if (!perms.canRecordGateLog) throw new ForbiddenError("Anda tidak memiliki izin mencatat keluar/masuk kendaraan ini.");

  const input = parse(gateLogSchema, raw);
  if (input.odometer < v.current_odometer) {
    throw new ValidationError(
      `Odometer tidak boleh lebih kecil dari pembacaan terakhir (${formatNumber(v.current_odometer)} km).`,
      { field: "odometer" },
    );
  }

  const now = nowIso();
  const today = todayStr();
  const db = getDb();
  let id = 0;

  db.exec("BEGIN");
  try {
    const res = db
      .prepare(
        `INSERT INTO gate_logs (vehicle_id, direction, driver_name, destination, odometer, notes, recorded_by, recorded_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(vehicleId, input.direction, input.driverName, input.destination, input.odometer, input.notes, actor.id, now);
    id = Number(res.lastInsertRowid);

    if (input.odometer > v.current_odometer || v.odometer_updated_at === null) {
      db.prepare(
        `INSERT INTO odometer_readings (vehicle_id, reading, reading_date, source, recorded_by, notes, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        vehicleId,
        input.odometer,
        today,
        input.source,
        actor.id,
        `Gate ${input.direction === "OUT" ? "Keluar" : "Masuk"} (${input.driverName})`,
        now,
      );
      db.prepare(
        "UPDATE vehicles SET current_odometer = ?, odometer_updated_at = ?, updated_at = ? WHERE id = ?",
      ).run(input.odometer, now, now, vehicleId);
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }

  const actionLabel = input.direction === "OUT" ? "Keluar" : "Masuk";
  const destLabel = input.destination ? ` · tujuan ${input.destination}` : "";
  logActivity(
    actor,
    input.direction === "OUT" ? "gate.checkout" : "gate.checkin",
    "gate_log",
    id,
    vehicleId,
    `Gate ${actionLabel}: ${v.plate_number} oleh ${input.driverName}${destLabel} (${formatNumber(input.odometer)} km).`,
    now,
  );
  return { id, direction: input.direction, odometer: input.odometer, recordedAt: now };
}

// ---------------------------------------------------------------------------
// Service records
// ---------------------------------------------------------------------------

export function addService(
  actor: SessionUser,
  vehicleId: number,
  raw: unknown,
): { id: number; scheduleUpdated: boolean; currentOdometer: number; nextServiceDate: string | null; nextServiceOdometer: number | null } {
  const v = getVehicleGuard(vehicleId);
  const perms = getPerms(actor, v);
  if (!perms.canAddService) throw new ForbiddenError("Anda tidak memiliki izin mencatat servis kendaraan ini.");
  const input = parse(serviceSchema, raw);
  if (input.serviceDate > todayStr()) {
    throw new ValidationError("Tanggal servis tidak boleh di masa depan.", { field: "serviceDate" });
  }

  const db = getDb();
  const now = nowIso();
  const isLatest = v.last_service_date === null || input.serviceDate >= v.last_service_date;
  const nextServiceDate = isLatest ? addMonths(input.serviceDate, v.service_interval_months) : v.next_service_date;
  const nextServiceOdometer = isLatest ? input.odometer + v.service_interval_km : v.next_service_odometer;
  const odometerAdvanced = input.odometer > v.current_odometer;

  db.exec("BEGIN");
  try {
    const res = db
      .prepare(
        `INSERT INTO service_records (vehicle_id, service_date, odometer, service_type, description, workshop, cost, created_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        vehicleId,
        input.serviceDate,
        input.odometer,
        input.serviceType,
        input.description,
        input.workshop,
        input.cost,
        actor.id,
        now,
      );
    const serviceId = Number(res.lastInsertRowid);

    if (isLatest) {
      db.prepare(
        `UPDATE vehicles SET last_service_date = ?, last_service_odometer = ?, next_service_date = ?, next_service_odometer = ?, updated_at = ? WHERE id = ?`,
      ).run(input.serviceDate, input.odometer, nextServiceDate, nextServiceOdometer, now, vehicleId);
    } else {
      db.prepare("UPDATE vehicles SET updated_at = ? WHERE id = ?").run(now, vehicleId);
    }

    if (odometerAdvanced) {
      db.prepare(
        `INSERT INTO odometer_readings (vehicle_id, reading, reading_date, source, recorded_by, notes, created_at)
         VALUES (?, ?, ?, 'SERVICE', ?, ?, ?)`,
      ).run(vehicleId, input.odometer, input.serviceDate, actor.id, `Otomatis dari catatan servis #${serviceId}`, now);
      db.prepare(
        "UPDATE vehicles SET current_odometer = ?, odometer_updated_at = ? WHERE id = ?",
      ).run(input.odometer, now, vehicleId);
    }
    db.exec("COMMIT");

    logActivity(
      actor,
      "service.create",
      "service_record",
      serviceId,
      vehicleId,
      `Servis ${v.plate_number} dicatat (${input.odometer.toLocaleString("id-ID")} km) — ${input.description}.${
        isLatest && nextServiceDate ? ` Servis berikutnya dijadwalkan ${nextServiceDate}.` : ""
      }`,
      now,
    );
    return {
      id: serviceId,
      scheduleUpdated: isLatest,
      currentOdometer: Math.max(v.current_odometer, input.odometer),
      nextServiceDate,
      nextServiceOdometer,
    };
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function deleteService(actor: SessionUser, vehicleId: number, serviceId: number): { deleted: true } {
  const v = getVehicleGuard(vehicleId);
  const perms = getPerms(actor, v);
  if (!perms.canEditService) throw new ForbiddenError("Anda tidak memiliki izin menghapus catatan servis.");
  const db = getDb();
  const record = db
    .prepare("SELECT * FROM service_records WHERE id = ? AND vehicle_id = ?")
    .get(serviceId, vehicleId) as { id: number; service_date: string; odometer: number } | undefined;
  if (!record) throw new NotFoundError("Catatan servis tidak ditemukan.");

  const wasLatest =
    v.last_service_date === record.service_date && v.last_service_odometer === Number(record.odometer);
  db.prepare("DELETE FROM service_records WHERE id = ?").run(serviceId);
  const now = nowIso();

  if (wasLatest) {
    const prev = db
      .prepare("SELECT service_date, odometer FROM service_records WHERE vehicle_id = ? ORDER BY service_date DESC, id DESC LIMIT 1")
      .get(vehicleId) as { service_date: string; odometer: number } | undefined;
    if (prev) {
      db.prepare(
        `UPDATE vehicles SET last_service_date = ?, last_service_odometer = ?, next_service_date = ?, next_service_odometer = ?, updated_at = ? WHERE id = ?`,
      ).run(
        prev.service_date,
        Number(prev.odometer),
        addMonths(prev.service_date, v.service_interval_months),
        Number(prev.odometer) + v.service_interval_km,
        now,
        vehicleId,
      );
    } else {
      db.prepare("UPDATE vehicles SET last_service_date = NULL, last_service_odometer = NULL, updated_at = ? WHERE id = ?").run(
        now,
        vehicleId,
      );
    }
  } else {
    db.prepare("UPDATE vehicles SET updated_at = ? WHERE id = ?").run(now, vehicleId);
  }

  logActivity(
    actor,
    "service.delete",
    "service_record",
    serviceId,
    vehicleId,
    `Catatan servis ${v.plate_number} tanggal ${record.service_date} (${Number(record.odometer).toLocaleString("id-ID")} km) dihapus.`,
    now,
  );
  return { deleted: true };
}

// ---------------------------------------------------------------------------
// Documents
// ---------------------------------------------------------------------------

function ensureUniqueDocType(vehicleId: number, type: DocType, docId?: number): void {
  if (type === "OTHER") return;
  const existing = getDb()
    .prepare("SELECT id FROM documents WHERE vehicle_id = ? AND type = ? AND id != ? LIMIT 1")
    .get(vehicleId, type, docId ?? -1) as { id: number } | undefined;
  if (existing) {
    throw new ConflictError(`Dokumen ${DOC_TYPE_LABELS[type]} untuk kendaraan ini sudah ada. Edit dokumen yang sudah terdaftar.`, {
      field: "type",
    });
  }
}

export function addDocument(actor: SessionUser, vehicleId: number, raw: unknown): { id: number } {
  const v = getVehicleGuard(vehicleId);
  if (!getPerms(actor, v).canManageDocs) throw new ForbiddenError("Anda tidak memiliki izin menambah dokumen kendaraan ini.");
  const input = parse(documentSchema, raw);
  ensureUniqueDocType(vehicleId, input.type);
  const now = nowIso();
  const res = getDb()
    .prepare(
      `INSERT INTO documents (vehicle_id, type, document_number, expiry_date, reminder_days, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(vehicleId, input.type, input.documentNumber, input.expiryDate, input.reminderDays, input.notes, now, now);
  const id = Number(res.lastInsertRowid);
  logActivity(actor, "document.create", "document", id, vehicleId, `Dokumen ${DOC_TYPE_LABELS[input.type]} untuk ${v.plate_number} ditambahkan (berlaku s.d. ${input.expiryDate}).`, now);
  return { id };
}

export function updateDocument(actor: SessionUser, vehicleId: number, documentId: number, raw: unknown): { id: number } {
  const v = getVehicleGuard(vehicleId);
  if (!getPerms(actor, v).canManageDocs) throw new ForbiddenError("Anda tidak memiliki izin mengubah dokumen kendaraan ini.");
  const input = parse(documentSchema, raw);
  const existing = getDb()
    .prepare("SELECT id, type FROM documents WHERE id = ? AND vehicle_id = ?")
    .get(documentId, vehicleId) as { id: number; type: DocType } | undefined;
  if (!existing) throw new NotFoundError("Dokumen tidak ditemukan.");
  ensureUniqueDocType(vehicleId, input.type, documentId);
  const now = nowIso();
  getDb()
    .prepare(
      `UPDATE documents SET type = ?, document_number = ?, expiry_date = ?, reminder_days = ?, notes = ?, updated_at = ? WHERE id = ?`,
    )
    .run(input.type, input.documentNumber, input.expiryDate, input.reminderDays, input.notes, now, documentId);
  logActivity(
    actor,
    "document.update",
    "document",
    documentId,
    vehicleId,
    `Dokumen ${DOC_TYPE_LABELS[input.type]} untuk ${v.plate_number} diperbarui (berlaku s.d. ${input.expiryDate}).`,
    now,
  );
  return { id: documentId };
}

export function deleteDocument(actor: SessionUser, vehicleId: number, documentId: number): { deleted: true } {
  const v = getVehicleGuard(vehicleId);
  if (!getPerms(actor, v).canManageDocs) throw new ForbiddenError("Anda tidak memiliki izin menghapus dokumen kendaraan ini.");
  const existing = getDb()
    .prepare("SELECT id, type FROM documents WHERE id = ? AND vehicle_id = ?")
    .get(documentId, vehicleId) as { id: number; type: DocType } | undefined;
  if (!existing) throw new NotFoundError("Dokumen tidak ditemukan.");
  getDb().prepare("DELETE FROM documents WHERE id = ?").run(documentId);
  logActivity(actor, "document.delete", "document", documentId, vehicleId, `Dokumen ${DOC_TYPE_LABELS[existing.type]} untuk ${v.plate_number} dihapus.`);
  return { deleted: true };
}

// ---------------------------------------------------------------------------
// Issues
// ---------------------------------------------------------------------------

export function createIssue(actor: SessionUser, vehicleId: number, raw: unknown): { id: number } {
  const v = getVehicleGuard(vehicleId);
  if (!getPerms(actor, v).canAddIssue) throw new ForbiddenError("Anda tidak memiliki izin melaporkan masalah untuk kendaraan ini.");
  const input = parse(issueCreateSchema, raw);
  const db = getDb();
  const now = nowIso();
  const res = db
    .prepare(
      `INSERT INTO issues (vehicle_id, title, description, severity, status, reported_by, resolution_note, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'OPEN', ?, NULL, ?, ?)`,
    )
    .run(vehicleId, input.title, input.description, input.severity, actor.id, now, now);
  const id = Number(res.lastInsertRowid);
  logActivity(actor, "issue.create", "issue", id, vehicleId, `Masalah baru dilaporkan untuk ${v.plate_number}: ${input.title}.`, now);

  // Notify branch admins of the vehicle's branch (except the reporter).
  const recipients = db
    .prepare("SELECT id FROM users WHERE branch_id = ? AND role = 'BRANCH_ADMIN' AND id != ?")
    .all(v.branch_id, actor.id) as { id: number }[];
  for (const r of recipients) {
    notify(
      Number(r.id),
      vehicleId,
      `Masalah baru: ${v.plate_number}`,
      `${actor.name} melaporkan "${input.title}" (${input.severity === "HIGH" ? "prioritas tinggi" : input.severity === "MEDIUM" ? "prioritas sedang" : "prioritas rendah"}).`,
      "ISSUE",
      `/vehicles/${vehicleId}?tab=masalah`,
    );
  }
  return { id };
}

export function updateIssue(actor: SessionUser, vehicleId: number, issueId: number, raw: unknown): { id: number; status: IssueStatus } {
  const v = getVehicleGuard(vehicleId);
  if (!getPerms(actor, v).canResolveIssue) throw new ForbiddenError("Anda tidak memiliki izin memperbarui status masalah.");
  const input = parse(issueUpdateSchema, raw);
  const db = getDb();
  const existing = db
    .prepare("SELECT * FROM issues WHERE id = ? AND vehicle_id = ?")
    .get(issueId, vehicleId) as
    | { id: number; title: string; status: IssueStatus; reported_by: number | null }
    | undefined;
  if (!existing) throw new NotFoundError("Laporan masalah tidak ditemukan.");
  if (input.status === "RESOLVED" && (!input.resolutionNote || input.resolutionNote.length < 3)) {
    throw new ValidationError("Catatan penyelesaian wajib diisi saat menandai masalah selesai.", { field: "resolutionNote" });
  }
  const now = nowIso();
  db.prepare("UPDATE issues SET status = ?, resolution_note = ?, updated_at = ? WHERE id = ?").run(
    input.status,
    input.status === "RESOLVED" ? input.resolutionNote : null,
    now,
    issueId,
  );
  logActivity(
    actor,
    "issue.update",
    "issue",
    issueId,
    vehicleId,
    `Status masalah ${v.plate_number} "${existing.title}" diubah menjadi ${ISSUE_STATUS_LABELS[input.status]}.`,
    now,
  );
  if (existing.status !== input.status && existing.reported_by && Number(existing.reported_by) !== actor.id) {
    notify(
      Number(existing.reported_by),
      vehicleId,
      `Status masalah diperbarui: ${v.plate_number}`,
      `${actor.name} mengubah status "${existing.title}" menjadi ${ISSUE_STATUS_LABELS[input.status]}.`,
      "ISSUE",
      `/vehicles/${vehicleId}?tab=masalah`,
    );
  }
  return { id: issueId, status: input.status };
}

// ---------------------------------------------------------------------------
// Follow-ups
// ---------------------------------------------------------------------------

function ensurePicExists(picUserId: number | null): void {
  if (picUserId === null) return;
  const row = getDb().prepare("SELECT id FROM users WHERE id = ?").get(picUserId);
  if (!row) throw new ValidationError("PIC yang dipilih tidak ditemukan.", { field: "picUserId" });
}

export function createFollowUp(actor: SessionUser, raw: unknown): { id: number } {
  if (!canManageOwnFollowUps(actor)) throw new ForbiddenError("Peran Anda tidak dapat membuat tindak lanjut.");
  const input = parse(followUpCreateSchema, raw);
  const v = getVehicleGuard(input.vehicleId);
  if (!canEditFollowUp({ id: actor.id, role: actor.role, branchId: actor.branchId }, v.branch_id)) {
    throw new ForbiddenError("Anda hanya dapat membuat tindak lanjut untuk kendaraan di cabang Anda.");
  }
  ensurePicExists(input.picUserId);
  const db = getDb();
  const now = nowIso();
  const res = db
    .prepare(
      `INSERT INTO follow_ups (vehicle_id, category, title, notes, pic_user_id, due_date, status, created_by, updated_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(input.vehicleId, input.category, input.title, input.notes, input.picUserId, input.dueDate, input.status, actor.id, actor.id, now, now);
  const id = Number(res.lastInsertRowid);
  logActivity(actor, "followup.create", "follow_up", id, input.vehicleId, `Tindak lanjut dibuat untuk ${v.plate_number}: ${input.title}.`, now);
  if (input.picUserId && input.picUserId !== actor.id) {
    notify(
      input.picUserId,
      input.vehicleId,
      `Tugas baru: ${input.title}`,
      `${actor.name} menugaskan Anda sebagai PIC untuk ${v.plate_number}.${input.dueDate ? ` Tenggat ${input.dueDate}.` : ""}`,
      "FOLLOWUP",
      "/follow-ups",
    );
  }
  return { id };
}

export function updateFollowUp(actor: SessionUser, followUpId: number, raw: unknown): { id: number; status: FollowUpStatus } {
  if (!canManageOwnFollowUps(actor)) throw new ForbiddenError("Peran Anda tidak dapat memperbarui tindak lanjut.");
  const input = parse(followUpUpdateSchema, raw);
  const db = getDb();
  const existing = db
    .prepare(
      `SELECT f.*, v.branch_id, v.plate_number FROM follow_ups f JOIN vehicles v ON v.id = f.vehicle_id WHERE f.id = ?`,
    )
    .get(followUpId) as
    | {
        id: number;
        vehicle_id: number;
        category: FollowUpCategory;
        title: string;
        status: FollowUpStatus;
        pic_user_id: number | null;
        created_by: number | null;
        branch_id: number;
        plate_number: string;
      }
    | undefined;
  if (!existing) throw new NotFoundError("Tindak lanjut tidak ditemukan.");
  if (!canEditFollowUp({ id: actor.id, role: actor.role, branchId: actor.branchId }, Number(existing.branch_id))) {
    throw new ForbiddenError("Anda hanya dapat memperbarui tindak lanjut untuk kendaraan di cabang Anda.");
  }
  ensurePicExists(input.picUserId);
  const now = nowIso();
  db.prepare(
    `UPDATE follow_ups SET category = ?, title = ?, notes = ?, pic_user_id = ?, due_date = ?, status = ?, updated_by = ?, updated_at = ? WHERE id = ?`,
  ).run(input.category, input.title, input.notes, input.picUserId, input.dueDate, input.status, actor.id, now, followUpId);

  logActivity(
    actor,
    "followup.update",
    "follow_up",
    followUpId,
    Number(existing.vehicle_id),
    `Tindak lanjut "${input.title}" untuk ${existing.plate_number} diperbarui menjadi ${FOLLOWUP_STATUS_LABELS[input.status]}.`,
    now,
  );

  const oldPic = existing.pic_user_id === null ? null : Number(existing.pic_user_id);
  if (input.picUserId !== null && input.picUserId !== oldPic && input.picUserId !== actor.id) {
    notify(
      input.picUserId,
      Number(existing.vehicle_id),
      `Tugas baru: ${input.title}`,
      `${actor.name} menugaskan Anda sebagai PIC untuk ${existing.plate_number}.`,
      "FOLLOWUP",
      "/follow-ups",
    );
  }
  const creatorId = existing.created_by === null ? null : Number(existing.created_by);
  if (creatorId && creatorId !== actor.id) {
    notify(
      creatorId,
      Number(existing.vehicle_id),
      `Tindak lanjut diperbarui: ${existing.plate_number}`,
      `${actor.name} memperbarui "${input.title}" menjadi ${FOLLOWUP_STATUS_LABELS[input.status]}.`,
      "FOLLOWUP",
      "/follow-ups",
    );
  }
  return { id: followUpId, status: input.status };
}

// ---------------------------------------------------------------------------
// Reminders (in-app notifications)
// ---------------------------------------------------------------------------

export function sendReminder(actor: SessionUser, raw: unknown): { recipients: number } {
  const input = parse(reminderSchema, raw);
  const v = getVehicleGuard(input.vehicleId);
  if (!getPerms(actor, v).canSendReminder) {
    throw new ForbiddenError("Anda tidak memiliki izin mengirim pengingat untuk kendaraan ini.");
  }
  const db = getDb();
  const today = todayStr();

  let title: string;
  let message: string;

  if (input.category === "MAINTENANCE") {
    const m = computeMaintenance({
      currentOdometer: v.current_odometer,
      lastServiceOdometer: v.last_service_odometer,
      nextServiceOdometer: v.next_service_odometer,
      nextServiceDate: v.next_service_date,
      serviceIntervalKm: v.service_interval_km,
    });
    title = `Pengingat servis: ${v.plate_number}`;
    message =
      input.message ||
      `${v.plate_number} — ${m.reason}. Odometer saat ini ${formatNumber(v.current_odometer)} km. Mohon segera ditindaklanjuti.`;
  } else if (input.category === "DOCUMENT") {
    const docs = (
      db.prepare("SELECT * FROM documents WHERE vehicle_id = ? ORDER BY expiry_date ASC").all(input.vehicleId) as unknown as {
        id: number;
        vehicle_id: number;
        type: DocType;
        document_number: string | null;
        expiry_date: string;
        reminder_days: number;
        notes: string | null;
        created_at: string;
        updated_at: string;
      }[]
    ).map((r) =>
      enrichDocument({
        id: Number(r.id),
        vehicleId: Number(r.vehicle_id),
        type: r.type,
        documentNumber: r.document_number,
        expiryDate: r.expiry_date,
        reminderDays: Number(r.reminder_days),
        notes: r.notes,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }),
    );
    const alerts = docs
      .filter((d) => d.level !== "OK")
      .map((d) => {
        const lvl = computeDocLevel(d.expiryDate, d.reminderDays, today);
        if (lvl.level === "OVERDUE") return `${DOC_TYPE_LABELS[d.type]} kedaluwarsa ${Math.abs(lvl.daysRemaining)} hari`;
        return lvl.daysRemaining === 0
          ? `${DOC_TYPE_LABELS[d.type]} jatuh tempo hari ini`
          : `${DOC_TYPE_LABELS[d.type]} jatuh tempo ${lvl.daysRemaining} hari lagi`;
      });
    title = `Pengingat dokumen: ${v.plate_number}`;
    message =
      input.message ||
      (alerts.length > 0
        ? `${v.plate_number} — ${alerts.join("; ")}. Mohon segera diperbarui.`
        : `${v.plate_number} — seluruh dokumen masih dalam masa berlaku. Mohon cek berkala.`);
  } else {
    const openIssues = db
      .prepare("SELECT title FROM issues WHERE vehicle_id = ? AND status != 'RESOLVED' ORDER BY created_at DESC")
      .all(input.vehicleId) as { title: string }[];
    title = `Pengingat masalah: ${v.plate_number}`;
    message =
      input.message ||
      (openIssues.length > 0
        ? `${v.plate_number} — ${openIssues.length} masalah belum selesai: ${openIssues.map((i) => i.title).join("; ")}. Mohon ditinjau.`
        : `${v.plate_number} — tidak ada masalah terbuka.`);
  }

  // Recipients: branch admins + gate of the vehicle's branch, excluding actor. Fallback to admins.
  let recipients = (
    db
      .prepare("SELECT id FROM users WHERE branch_id = ? AND role IN ('BRANCH_ADMIN','GATE') AND id != ?")
      .all(v.branch_id, actor.id) as { id: number }[]
  ).map((r) => Number(r.id));
  if (recipients.length === 0) {
    recipients = (db.prepare("SELECT id FROM users WHERE role = 'ADMIN' AND id != ?").all(actor.id) as { id: number }[]).map(
      (r) => Number(r.id),
    );
  }
  if (recipients.length === 0) recipients = [actor.id];

  for (const userId of recipients) {
    notify(userId, input.vehicleId, title, message, "REMINDER", `/vehicles/${input.vehicleId}`);
  }
  logActivity(
    actor,
    "reminder.send",
    "vehicle",
    input.vehicleId,
    input.vehicleId,
    `Pengingat ${FOLLOWUP_CATEGORY_LABELS[input.category].toLowerCase()} untuk ${v.plate_number} dikirim kepada ${recipients.length} pengguna cabang ${v.branch_name}.`,
  );
  return { recipients: recipients.length };
}
