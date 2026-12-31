import { DOC_TYPE_LABELS } from "./labels";
import { daysUntil, formatNumber, todayStr } from "./format";
import type { AlertLevel, DocType, DocumentView, HealthInfo, MaintenanceInfo } from "./types";

export const DUE_SOON_KM = 1_000;
export const DUE_SOON_DAYS = 30;
export const DEFAULT_REMINDER_DAYS = 30;

export interface MaintenanceInput {
  currentOdometer: number;
  lastServiceOdometer: number | null;
  nextServiceOdometer: number | null;
  nextServiceDate: string | null;
  serviceIntervalKm: number;
}

export interface DocInput {
  id: number;
  type: DocType;
  expiryDate: string;
  reminderDays: number;
  documentNumber: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  vehicleId?: number;
}

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

export function computeMaintenance(v: MaintenanceInput): MaintenanceInfo {
  const kmRemaining = v.nextServiceOdometer === null ? null : v.nextServiceOdometer - v.currentOdometer;
  const daysRemaining = v.nextServiceDate === null ? null : daysUntil(v.nextServiceDate);

  let base: number | null = null;
  if (v.nextServiceOdometer !== null) {
    const cycleStart = v.lastServiceOdometer ?? v.nextServiceOdometer - v.serviceIntervalKm;
    if (v.nextServiceOdometer > cycleStart) {
      base = clamp01((v.currentOdometer - cycleStart) / (v.nextServiceOdometer - cycleStart));
      // Vehicles without a recorded last service start their cycle at 0% when registered.
      if (v.lastServiceOdometer === null && v.currentOdometer <= cycleStart) base = 0;
    }
  }

  if (kmRemaining === null && daysRemaining === null) {
    return {
      level: "UNKNOWN",
      kmRemaining,
      daysRemaining,
      reason: "Jadwal servis belum diatur",
      progress: null,
      overdue: false,
    };
  }

  const kmOverdue = kmRemaining !== null && kmRemaining <= 0;
  const daysOverdue = daysRemaining !== null && daysRemaining < 0;
  const kmSoon = kmRemaining !== null && kmRemaining > 0 && kmRemaining <= DUE_SOON_KM;
  const daysSoon = daysRemaining !== null && daysRemaining >= 0 && daysRemaining <= DUE_SOON_DAYS;

  let level: AlertLevel;
  let reason: string;

  if (kmOverdue || daysOverdue) {
    level = "OVERDUE";
    if (kmOverdue && daysOverdue) {
      reason = `Overdue ${formatNumber(Math.abs(kmRemaining!))} km & ${Math.abs(daysRemaining!)} hari`;
    } else if (kmOverdue) {
      reason = `Overdue ${formatNumber(Math.abs(kmRemaining!))} km dari jadwal servis`;
    } else {
      reason = `Jadwal servis lewat ${Math.abs(daysRemaining!)} hari`;
    }
  } else if (kmSoon || daysSoon) {
    level = "DUE_SOON";
    if (kmSoon && daysSoon) {
      const kmRatio = kmRemaining! / DUE_SOON_KM;
      const dayRatio = daysRemaining! / DUE_SOON_DAYS;
      reason =
        kmRatio <= dayRatio
          ? `Servis dalam ${formatNumber(kmRemaining!)} km`
          : daysRemaining === 0
            ? "Jatuh tempo servis hari ini"
            : `Servis ${daysRemaining} hari lagi`;
    } else if (kmSoon) {
      reason = `Servis dalam ${formatNumber(kmRemaining!)} km`;
    } else {
      reason = daysRemaining === 0 ? "Jatuh tempo servis hari ini" : `Servis ${daysRemaining} hari lagi`;
    }
  } else {
    level = "OK";
    reason =
      daysRemaining !== null
        ? `Servis ${daysRemaining} hari lagi`
        : kmRemaining !== null
          ? `Servis ${formatNumber(kmRemaining)} km lagi`
          : "Jadwal servis aman";
  }

  return {
    level,
    kmRemaining,
    daysRemaining,
    reason,
    progress: base,
    overdue: level === "OVERDUE",
  };
}

export function computeDocLevel(
  expiryDate: string,
  reminderDays: number = DEFAULT_REMINDER_DAYS,
  today: string = todayStr(),
): { level: AlertLevel; daysRemaining: number } {
  const daysRemaining = daysUntil(expiryDate, today);
  if (daysRemaining < 0) return { level: "OVERDUE", daysRemaining };
  if (daysRemaining <= reminderDays) return { level: "DUE_SOON", daysRemaining };
  return { level: "OK", daysRemaining };
}

export function enrichDocument(doc: DocInput, today: string = todayStr()): DocumentView {
  const { level, daysRemaining } = computeDocLevel(doc.expiryDate, doc.reminderDays, today);
  return {
    id: doc.id,
    vehicleId: doc.vehicleId ?? 0,
    type: doc.type,
    documentNumber: doc.documentNumber,
    expiryDate: doc.expiryDate,
    reminderDays: doc.reminderDays,
    notes: doc.notes,
    level,
    daysRemaining,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export function computeHealth(
  status: string,
  maintenance: MaintenanceInfo,
  documents: Pick<DocumentView, "type" | "level" | "daysRemaining">[],
): HealthInfo {
  if (status === "INACTIVE") {
    return {
      level: "INACTIVE",
      label: "Nonaktif",
      summary: "Kendaraan dinonaktifkan dari pemantauan",
      reasons: [],
    };
  }

  const reasons: string[] = [];
  const expiredDocs = documents.filter((d) => d.level === "OVERDUE");
  const dueDocs = documents.filter((d) => d.level === "DUE_SOON");

  if (maintenance.overdue) {
    reasons.push(`Servis: ${maintenance.reason}`);
  }
  for (const d of expiredDocs) {
    reasons.push(`${DOC_TYPE_LABELS[d.type]} kedaluwarsa ${Math.abs(d.daysRemaining)} hari`);
  }
  if (reasons.length > 0) {
    return {
      level: "OVERDUE",
      label: "Overdue",
      summary: `${reasons.length} item perlu tindakan segera`,
      reasons,
    };
  }

  if (maintenance.level === "DUE_SOON") {
    reasons.push(`Servis: ${maintenance.reason}`);
  }
  for (const d of dueDocs) {
    reasons.push(
      d.daysRemaining === 0
        ? `${DOC_TYPE_LABELS[d.type]} jatuh tempo hari ini`
        : `${DOC_TYPE_LABELS[d.type]} jatuh tempo ${d.daysRemaining} hari lagi`,
    );
  }
  if (reasons.length > 0) {
    return {
      level: "DUE_SOON",
      label: "Jatuh Tempo Dekat",
      summary: `${reasons.length} item mendekati jatuh tempo`,
      reasons,
    };
  }

  return {
    level: "OK",
    label: "Aman",
    summary: "Servis & dokumen dalam batas aman",
    reasons: [],
  };
}

/** Worst document level across a list of documents. */
export function worstDocLevel(docs: Pick<DocumentView, "level">[]): AlertLevel {
  if (docs.some((d) => d.level === "OVERDUE")) return "OVERDUE";
  if (docs.some((d) => d.level === "DUE_SOON")) return "DUE_SOON";
  if (docs.length === 0) return "UNKNOWN";
  return "OK";
}
