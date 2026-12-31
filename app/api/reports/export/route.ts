import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireApiUser } from "@/lib/api";
import { ForbiddenError } from "@/lib/errors";
import { formatNumber, todayStr } from "@/lib/format";
import { computeHealth, computeMaintenance, worstDocLevel } from "@/lib/health";
import { DOC_TYPE_LABELS, OWNERSHIP_LABELS, VEHICLE_TYPE_LABELS } from "@/lib/labels";
import { canViewReports } from "@/lib/permissions";
import { getReportData, listDocuments, listFollowUps, listVehicles } from "@/lib/queries";
import type { DocumentWithVehicle, VehicleListItem } from "@/lib/types";

function csvCell(value: unknown): string {
  const s = value === null || value === undefined ? "" : String(value);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function toCsv(headers: string[], rows: unknown[][]): string {
  return "\uFEFF" + [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
}

function docStatusLabel(d: { level: string; daysRemaining: number }): string {
  if (d.level === "OVERDUE") return `Kedaluwarsa (${Math.abs(d.daysRemaining)} hari lalu)`;
  if (d.level === "DUE_SOON") return d.daysRemaining === 0 ? "Jatuh tempo hari ini" : `Jatuh tempo dekat (${d.daysRemaining} hari)`;
  return "Berlaku";
}

function fleetRows(vehicles: VehicleListItem[]): unknown[][] {
  return vehicles.map((v) => [
    v.plateNumber,
    v.brand,
    v.model,
    v.variant ?? "",
    v.year ?? "",
    v.color ?? "",
    v.vendorService ?? "",
    VEHICLE_TYPE_LABELS[v.vehicleType],
    OWNERSHIP_LABELS[v.ownershipType],
    v.branchName,
    v.assignedUserName,
    v.status,
    v.currentOdometer,
    v.odometerUpdatedAt ?? "",
    v.serviceIntervalKm,
    v.serviceIntervalMonths,
    v.lastServiceDate ?? "",
    v.lastServiceOdometer ?? "",
    v.nextServiceDate ?? "",
    v.nextServiceOdometer ?? "",
    v.maintenance.level,
    v.maintenance.reason,
    v.docLevel,
    v.health.level,
    v.docsTotal,
    v.docsDueSoon,
    v.docsExpired,
    v.openIssues,
    v.notes ?? "",
  ]);
}

function docRow(d: DocumentWithVehicle): unknown[] {
  return [
    d.plateNumber,
    `${d.brand} ${d.model}`,
    d.branchName,
    OWNERSHIP_LABELS[d.ownershipType],
    d.assignedUserName,
    DOC_TYPE_LABELS[d.type],
    d.documentNumber ?? "",
    d.expiryDate,
    d.daysRemaining,
    docStatusLabel(d),
    d.reminderDays,
  ];
}

export async function GET(req: NextRequest) {
  try {
    const user = await requireApiUser();
    if (!canViewReports(user)) {
      throw new ForbiddenError("Hanya Administrator dan Management yang dapat mengekspor laporan.");
    }
    const type = req.nextUrl.searchParams.get("type") ?? "fleet";
    const vehicles = listVehicles(user);
    const docs = listDocuments(user);
    const followUps = listFollowUps(user).filter((f) => f.status !== "DONE");
    const today = todayStr();
    let csv = "";
    let filename = `vehiq-armada-${today}.csv`;

    if (type === "fleet") {
      csv = toCsv(
        [
          "No Polisi",
          "Merek",
          "Model",
          "Varian",
          "Tahun",
          "Warna",
          "Vendor Servis",
          "Jenis",
          "Kepemilikan",
          "Cabang",
          "Pengguna/Penanggung Jawab",
          "Status Unit",
          "Odometer (km)",
          "Odometer Diperbarui",
          "Interval Servis (km)",
          "Interval Servis (bulan)",
          "Servis Terakhir",
          "Odometer Servis Terakhir",
          "Servis Berikutnya (tanggal)",
          "Servis Berikutnya (km)",
          "Status Servis",
          "Keterangan Servis",
          "Status Dokumen",
          "Kesehatan Armada",
          "Total Dokumen",
          "Dokumen Jatuh Tempo Dekat",
          "Dokumen Kedaluwarsa",
          "Masalah Terbuka",
          "Catatan",
        ],
        fleetRows(vehicles),
      );
    } else if (type === "maintenance") {
      filename = `vehiq-pemeliharaan-${today}.csv`;
      const activeByVehicle = new Map<number, number>();
      for (const f of followUps) activeByVehicle.set(f.vehicleId, (activeByVehicle.get(f.vehicleId) ?? 0) + 1);
      csv = toCsv(
        [
          "No Polisi",
          "Merek",
          "Model",
          "Cabang",
          "Pengguna",
          "Odometer (km)",
          "Target Servis (km)",
          "Sisa KM",
          "Tanggal Servis Berikutnya",
          "Sisa Hari",
          "Status Servis",
          "Keterangan",
          "Servis Terakhir",
          "Tindak Lanjut Aktif",
          "Masalah Terbuka",
        ],
        [...vehicles]
          .sort((a, b) => {
            const rank = (l: string) => (l === "OVERDUE" ? 0 : l === "DUE_SOON" ? 1 : 2);
            return rank(a.maintenance.level) - rank(b.maintenance.level) || a.plateNumber.localeCompare(b.plateNumber);
          })
          .map((v) => [
            v.plateNumber,
            v.brand,
            v.model,
            v.branchName,
            v.assignedUserName,
            v.currentOdometer,
            v.nextServiceOdometer ?? "",
            v.maintenance.kmRemaining ?? "",
            v.nextServiceDate ?? "",
            v.maintenance.daysRemaining ?? "",
            v.maintenance.level,
            v.maintenance.reason,
            v.lastServiceDate ?? "",
            activeByVehicle.get(v.id) ?? 0,
            v.openIssues,
          ]),
      );
    } else if (type === "documents") {
      filename = `vehiq-dokumen-${today}.csv`;
      csv = toCsv(
        [
          "No Polisi",
          "Merek & Model",
          "Cabang",
          "Kepemilikan",
          "Pengguna",
          "Jenis Dokumen",
          "Nomor Dokumen",
          "Tanggal Kedaluwarsa",
          "Sisa Hari",
          "Status",
          "Pengingat (hari)",
        ],
        docs.map(docRow),
      );
    } else {
      return NextResponse.json({ error: "Jenis laporan tidak dikenal. Gunakan fleet, maintenance, atau documents." }, { status: 400 });
    }

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

// Keep imports used by future report extensions explicit.
void getReportData;
void computeMaintenance;
void computeHealth;
void worstDocLevel;
void formatNumber;
