// Date, number and currency formatters. Deterministic across server and client
// by pinning company timezone to Asia/Jakarta (WIB).

export const TIME_ZONE = "Asia/Jakarta";

export function todayStr(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function nowIso(): string {
  return new Date().toISOString();
}

function parseDateOnly(dateStr: string): Date {
  const [y, m, d] = dateStr.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}

export function addDays(dateStr: string, days: number): string {
  const dt = parseDateOnly(dateStr);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function addMonths(dateStr: string, months: number): string {
  const [y, m, d] = dateStr.slice(0, 10).split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, lastDay));
  return target.toISOString().slice(0, 10);
}

export function daysUntil(dateStr: string, today: string = todayStr()): number {
  const target = parseDateOnly(dateStr).getTime();
  const base = parseDateOnly(today).getTime();
  return Math.round((target - base) / 86_400_000);
}

const dateShort = new Intl.DateTimeFormat("id-ID", {
  timeZone: "UTC",
  day: "2-digit",
  month: "short",
  year: "numeric",
});

const dateLong = new Intl.DateTimeFormat("id-ID", {
  timeZone: "UTC",
  day: "numeric",
  month: "long",
  year: "numeric",
});

const dateTimeFmt = new Intl.DateTimeFormat("id-ID", {
  timeZone: TIME_ZONE,
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export function formatDate(dateStr: string | null | undefined, variant: "short" | "long" = "short"): string {
  if (!dateStr) return "—";
  const d = parseDateOnly(dateStr);
  return (variant === "long" ? dateLong : dateShort).format(d);
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  return dateTimeFmt.format(new Date(iso)).replace(".", ":");
}

export function formatRelative(iso: string | null | undefined): string {
  if (!iso) return "—";
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return "baru saja";
  if (mins < 60) return `${mins} menit lalu`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "kemarin";
  if (days < 30) return `${days} hari lalu`;
  return formatDate(iso.slice(0, 10));
}

export function formatNumber(n: number | null | undefined): string {
  if (n === null || n === undefined) return "—";
  return new Intl.NumberFormat("id-ID").format(n);
}

export function formatIDR(n: number | null | undefined): string {
  if (n === null || n === undefined) return "—";
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(n);
}

export function formatKm(n: number | null | undefined): string {
  if (n === null || n === undefined) return "—";
  return `${formatNumber(n)} km`;
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export function normalizePlate(plate: string): string {
  return plate.trim().toUpperCase().replace(/\s+/g, " ");
}

/** Canonical Indonesian plate format: "B 1284 KZJ". Falls back to normalized input. */
export function canonicalPlate(plate: string): string {
  const compact = plate.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const match = compact.match(/^([A-Z]{1,2})(\d{1,4})([A-Z]{0,3})$/);
  if (!match) return normalizePlate(plate);
  return [match[1], match[2], match[3]].filter(Boolean).join(" ");
}

export const PLATE_REGEX = /^([A-Z]{1,2} \d{1,4}( [A-Z]{1,3})?(-\d+)?|PENDING-\d+)$/;

export function plateKey(plate: string): string {
  return plate.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/** Formats an ISO timestamp for a date input in WIB (YYYY-MM-DD). */
export function isoToDateInput(iso: string | null | undefined): string {
  if (!iso) return todayStr();
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}
