import { NextRequest } from "next/server";
import { z } from "zod";
import { handleApiError, ok, requireApiUser } from "@/lib/api";
import { getDb } from "@/lib/db";
import { NotFoundError } from "@/lib/errors";
import { formatNumber, nowIso, plateKey } from "@/lib/format";
import { SCAN_METHOD_LABELS } from "@/lib/labels";
import { getVehicleDetail } from "@/lib/queries";
import type { ScanMethod } from "@/lib/types";

const scanSchema = z.object({
  code: z.string().trim().min(2, "Kode QR atau nomor polisi wajib diisi.").max(400, "Kode terlalu panjang."),
  via: z.enum(["QR_CAMERA", "QR_UPLOAD", "QR_URL", "MANUAL_PLATE", "MANUAL_TOKEN"]).optional(),
  log: z.boolean().optional(),
  detail: z.boolean().optional(),
});

function extractToken(code: string): { token: string | null; isUrl: boolean } {
  const value = code.trim();
  if (/^https?:\/\//i.test(value)) {
    try {
      const url = new URL(value);
      const match = url.pathname.match(/\/scan\/([A-Za-z0-9_-]{10,64})\/?$/);
      return { token: match ? match[1] : null, isUrl: true };
    } catch {
      return { token: null, isUrl: true };
    }
  }
  if (/^[A-Za-z0-9_-]{12,64}$/.test(value)) {
    return { token: value, isUrl: false };
  }
  return { token: null, isUrl: false };
}

/**
 * Resolve a QR payload / token / plate number to an authorized vehicle and
 * (optionally) write a scan log. The QR payload is a URL containing an opaque
 * token — live data is always read from the database, never embedded in the QR.
 */
export async function POST(req: NextRequest) {
  try {
    const user = await requireApiUser();
    const body = await req.json().catch(() => ({}));
    const parsed = scanSchema.safeParse(body);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      return ok({ error: first?.message ?? "Kode tidak valid." }, 400);
    }
    const { code, via, log = true, detail = false } = parsed.data;

    const db = getDb();
    const { token, isUrl } = extractToken(code);
    let found: { id: number; qr_token: string; plate_number: string } | undefined;
    let matchedBy: "token" | "plate" = "token";

    if (token) {
      found = db.prepare("SELECT id, qr_token, plate_number FROM vehicles WHERE qr_token = ?").get(token) as
        | { id: number; qr_token: string; plate_number: string }
        | undefined;
    }

    if (!found && !token && !isUrl) {
      const key = plateKey(code);
      if (key.length >= 4) {
        found = db
          .prepare(
            "SELECT id, qr_token, plate_number FROM vehicles WHERE UPPER(REPLACE(plate_number, ' ', '')) = UPPER(?) LIMIT 1",
          )
          .get(key) as { id: number; qr_token: string; plate_number: string } | undefined;
        if (found) matchedBy = "plate";
      }
    }

    if (!found) {
      throw new NotFoundError("Kendaraan tidak ditemukan. Periksa kembali QR code atau nomor polisi.");
    }

    // Authorization + branch scope check (throws 403 when out of scope).
    const vehicle = getVehicleDetail(user, Number(found.id));

    const method: ScanMethod = via ?? (matchedBy === "token" ? "QR_URL" : "MANUAL_PLATE");
    if (log) {
      const now = nowIso();
      db.prepare("INSERT INTO scan_logs (vehicle_id, user_id, method, created_at) VALUES (?, ?, ?, ?)").run(
        vehicle.id,
        user.id,
        method,
        now,
      );
      db.prepare(
        `INSERT INTO activity_logs (user_id, actor_name, actor_role, action, entity_type, entity_id, vehicle_id, description, created_at)
         VALUES (?, ?, ?, 'qr.scan', 'vehicle', ?, ?, ?, ?)`,
      ).run(
        user.id,
        user.name,
        user.role,
        vehicle.id,
        vehicle.id,
        `${user.name} mengidentifikasi ${vehicle.plateNumber} (odometer ${formatNumber(vehicle.currentOdometer)} km) melalui ${SCAN_METHOD_LABELS[method]}.`,
        now,
      );
    }

    return ok({
      ok: true,
      vehicleId: vehicle.id,
      token: vehicle.qrToken,
      plateNumber: vehicle.plateNumber,
      method,
      ...(detail ? { vehicle } : {}),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
