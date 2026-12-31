"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  BellRing,
  Building2,
  CalendarClock,
  CheckCircle2,
  Copy,
  DoorOpen,
  Download,
  ExternalLink,
  FileText,
  Gauge,
  History,
  Info,
  ListChecks,
  Mail,
  Pencil,
  Phone,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  ScanLine,
  ShieldAlert,
  Trash2,
  UserRound,
  Wrench,
} from "lucide-react";
import { DocumentModal } from "@/components/actions/DocumentModal";
import { FollowUpModal } from "@/components/actions/FollowUpModal";
import { GateLogModal } from "@/components/actions/GateLogModal";
import { IssueModal } from "@/components/actions/IssueModal";
import { IssueStatusModal } from "@/components/actions/IssueStatusModal";
import { OdometerModal } from "@/components/actions/OdometerModal";
import { ReminderModal } from "@/components/actions/ReminderModal";
import { ServiceModal } from "@/components/actions/ServiceModal";
import { VehicleEditModal } from "@/components/actions/VehicleEditModal";
import {
  Avatar,
  DocBadge,
  FollowUpStatusBadge,
  HealthBadge,
  IssueStatusBadge,
  MaintenanceBadge,
  OwnershipBadge,
  Pill,
  Plate,
  SeverityBadge,
} from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { AlertBanner } from "@/components/ui/Form";
import { ConfirmDialog } from "@/components/ui/Modal";
import { EmptyState, ProgressBar } from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { apiRequest, errorMessage } from "@/lib/client";
import {
  formatDate,
  formatDateTime,
  formatIDR,
  formatKm,
  formatNumber,
  formatRelative,
  todayStr,
} from "@/lib/format";
import {
  DOC_TYPE_LABELS,
  FOLLOWUP_CATEGORY_LABELS,
  SCAN_METHOD_LABELS,
  SERVICE_TYPE_LABELS,
  VEHICLE_STATUS_LABELS,
  VEHICLE_TYPE_LABELS,
} from "@/lib/labels";
import type {
  Branch,
  DocumentView,
  FollowUpCategory,
  FollowUpView,
  IssueView,
  OdometerReadingView,
  ServiceRecordView,
  SessionUser,
  UserOption,
  VehicleDetail,
} from "@/lib/types";

type TabId = "ringkasan" | "servis" | "dokumen" | "qr";
const TAB_IDS: TabId[] = ["ringkasan", "servis", "dokumen", "qr"];

function daysLabel(days: number): string {
  if (days < 0) return `Kedaluwarsa ${Math.abs(days)} hari lalu`;
  if (days === 0) return "Jatuh tempo hari ini";
  return `${days} hari lagi`;
}

function kmRemainingLabel(km: number | null): string {
  if (km === null) return "Belum diatur";
  if (km <= 0) return `Lewat ${formatNumber(Math.abs(km))} km`;
  return `Sisa ${formatNumber(km)} km`;
}

function daysRemainingLabel(days: number | null): string {
  if (days === null) return "Belum diatur";
  if (days < 0) return `Lewat ${Math.abs(days)} hari`;
  if (days === 0) return "Jatuh tempo hari ini";
  return `${days} hari lagi`;
}

const SOURCE_PILL: Record<OdometerReadingView["source"], { label: string; tone: "info" | "neutral" | "violet" }> = {
  QR_SCAN: { label: "Scan QR", tone: "info" },
  MANUAL: { label: "Manual", tone: "neutral" },
  SERVICE: { label: "Servis", tone: "violet" },
};

export function VehicleDetailClient({
  user,
  vehicle,
  branches,
  users,
  initialTab,
}: {
  user: SessionUser;
  vehicle: VehicleDetail;
  branches: Branch[];
  users: UserOption[];
  initialTab: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const today = todayStr();
  const perms = vehicle.perms;
  const [tab, setTab] = useState<TabId>(TAB_IDS.includes(initialTab as TabId) ? (initialTab as TabId) : "ringkasan");

  // Modal state
  const [odoOpen, setOdoOpen] = useState(false);
  const [gateOpen, setGateOpen] = useState(false);
  const [serviceOpen, setServiceOpen] = useState(false);
  const [issueOpen, setIssueOpen] = useState(false);
  const [issueTarget, setIssueTarget] = useState<IssueView | null>(null);
  const [docModal, setDocModal] = useState<{ open: boolean; doc: DocumentView | null }>({ open: false, doc: null });
  const [docDeleteTarget, setDocDeleteTarget] = useState<DocumentView | null>(null);
  const [serviceDeleteTarget, setServiceDeleteTarget] = useState<ServiceRecordView | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [followUpModal, setFollowUpModal] = useState<{ open: boolean; item: FollowUpView | null }>({ open: false, item: null });
  const [reminderOpen, setReminderOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [rotateOpen, setRotateOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [qrUrl, setQrUrl] = useState("");

  const refresh = () => router.refresh();
  const openIssues = vehicle.issues.filter((i) => i.status !== "RESOLVED");
  const activeFollowUps = vehicle.followUps.filter((f) => f.status !== "DONE");
  const doneFollowUps = vehicle.followUps.filter((f) => f.status === "DONE");

  const tabDefs: { id: TabId; label: string; icon: typeof Info; count?: number; alert?: boolean }[] = [
    { id: "ringkasan", label: "Ringkasan", icon: Info },
    { id: "servis", label: "Servis & Odometer", icon: Wrench },
    { id: "dokumen", label: "Dokumen", icon: FileText, count: vehicle.documents.length, alert: vehicle.docLevel === "OVERDUE" || vehicle.docLevel === "DUE_SOON" },
    { id: "qr", label: "QR & Scan", icon: QrCode },
  ];

  // Fetch QR passport URL when the QR tab is opened or the token rotates.
  useEffect(() => {
    if (tab !== "qr") return;
    let cancelled = false;
    apiRequest<{ url: string; token: string }>(`/api/vehicles/${vehicle.id}/qr?format=json`)
      .then((res) => {
        if (!cancelled) setQrUrl(res.url);
      })
      .catch(() => {
        if (!cancelled) setQrUrl(`${window.location.origin}/scan/${vehicle.qrToken}`);
      });
    return () => {
      cancelled = true;
    };
  }, [tab, vehicle.id, vehicle.qrToken]);

  async function copyQrLink() {
    const link = qrUrl || `${window.location.origin}/scan/${vehicle.qrToken}`;
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Tautan QR disalin", link);
    } catch {
      toast.error("Gagal menyalin tautan", "Pilih dan salin tautan secara manual dari kotak tautan QR.");
    }
  }

  async function handleDeleteVehicle() {
    if (busy) return;
    setBusy(true);
    try {
      await apiRequest(`/api/vehicles/${vehicle.id}`, { method: "DELETE" });
      toast.success("Kendaraan dihapus", `${vehicle.plateNumber} beserta seluruh riwayat terkait telah dihapus.`);
      setDeleteOpen(false);
      router.push("/vehicles");
      router.refresh();
    } catch (error) {
      toast.error("Gagal menghapus kendaraan", errorMessage(error));
      setBusy(false);
    }
  }

  async function handleRotateQr() {
    if (busy) return;
    setBusy(true);
    try {
      await apiRequest<{ qrToken: string }>(`/api/vehicles/${vehicle.id}/rotate-qr`, { method: "POST" });
      toast.success("Token QR dirotasi", "QR lama tidak lagi berlaku. Unduh & cetak ulang label QR baru.");
      setRotateOpen(false);
      setQrUrl("");
      refresh();
    } catch (error) {
      toast.error("Gagal merotasi QR", errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteDoc() {
    if (!docDeleteTarget || busy) return;
    setBusy(true);
    try {
      await apiRequest(`/api/vehicles/${vehicle.id}/documents/${docDeleteTarget.id}`, { method: "DELETE" });
      toast.success("Dokumen dihapus", `${DOC_TYPE_LABELS[docDeleteTarget.type]} untuk ${vehicle.plateNumber} telah dihapus.`);
      setDocDeleteTarget(null);
      refresh();
    } catch (error) {
      toast.error("Gagal menghapus dokumen", errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteService() {
    if (!serviceDeleteTarget || busy) return;
    setBusy(true);
    try {
      await apiRequest(`/api/vehicles/${vehicle.id}/services/${serviceDeleteTarget.id}`, { method: "DELETE" });
      toast.success("Catatan servis dihapus", "Jadwal servis dihitung ulang dari catatan terbaru yang tersisa.");
      setServiceDeleteTarget(null);
      refresh();
    } catch (error) {
      toast.error("Gagal menghapus catatan servis", errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  const reminderCategory: FollowUpCategory =
    vehicle.maintenance.level === "OVERDUE" || vehicle.maintenance.level === "DUE_SOON"
      ? "MAINTENANCE"
      : vehicle.docLevel === "OVERDUE" || vehicle.docLevel === "DUE_SOON"
        ? "DOCUMENT"
        : openIssues.length > 0
          ? "ISSUE"
          : "MAINTENANCE";

  return (
    <div className="space-y-6">
      <Link href="/vehicles" className="inline-flex items-center gap-1.5 text-xs font-bold text-pine-700 transition hover:gap-2">
        <ArrowLeft className="h-3.5 w-3.5" />
        Kembali ke daftar kendaraan
      </Link>

      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-pine-950 text-white shadow-[0_34px_80px_-38px_rgba(7,27,28,0.8)]">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -left-24 -top-10 h-72 w-72 rounded-full bg-pine-600/30 blur-[90px]" />
          <div className="absolute -bottom-32 right-[-4%] h-88 w-96 rounded-full bg-[#3c5d17]/35 blur-[110px]" />
          <div className="bg-dots-dark absolute inset-0 opacity-40 [mask-image:linear-gradient(to_right,black,transparent_80%)]" />
          <svg className="absolute -right-10 top-1/2 hidden h-[360px] w-[360px] -translate-y-1/2 opacity-[0.07] lg:block" viewBox="0 0 360 360" fill="none" aria-hidden="true">
            <circle cx="180" cy="180" r="130" stroke="white" strokeWidth="1.5" />
            <circle cx="180" cy="180" r="90" stroke="white" strokeWidth="1.5" strokeDasharray="4 10" />
            <circle cx="180" cy="180" r="172" stroke="white" strokeWidth="1.5" />
          </svg>
        </div>

        <div className="relative z-10 flex flex-col gap-6 p-5 sm:p-7 xl:flex-row xl:items-center xl:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Plate value={vehicle.plateNumber} size="xl" />
              <OwnershipBadge type={vehicle.ownershipType} className="ring-white/20" />
              <Pill tone={vehicle.status === "ACTIVE" ? "success" : vehicle.status === "IN_SERVICE" ? "warning" : "neutral"} dot>
                {VEHICLE_STATUS_LABELS[vehicle.status]}
              </Pill>
              <HealthBadge level={vehicle.health.level} />
            </div>
            <h1 className="mt-4 text-[26px] font-extrabold leading-[1.1] tracking-[-0.035em] sm:text-[32px]">
              {vehicle.brand} {vehicle.model}
              {vehicle.variant ? <span className="ml-2 text-[0.62em] font-semibold text-white/50">{vehicle.variant}</span> : null}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12.5px] text-white/60">
              <span className="inline-flex items-center gap-1.5">
                <CalendarClock className="h-3.5 w-3.5 text-lime-accent" />
                {vehicle.year} · {VEHICLE_TYPE_LABELS[vehicle.vehicleType]}
                {vehicle.color ? ` · ${vehicle.color}` : ""}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5 text-lime-accent" />
                Cabang {vehicle.branchName}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <UserRound className="h-3.5 w-3.5 text-lime-accent" />
                {vehicle.assignedUserName}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {perms.canRecordGateLog && (
              <Button variant="accent" size="md" onClick={() => setGateOpen(true)}>
                <DoorOpen className="h-4 w-4" />
                {vehicle.latestGateLog?.direction === "OUT" ? "Catat Masuk" : "Catat Keluar / Masuk"}
              </Button>
            )}
            {perms.canAddOdometer && (
              <Button variant="dark" size="md" onClick={() => setOdoOpen(true)}>
                <Gauge className="h-4 w-4" />
                Update Odometer
              </Button>
            )}
            {perms.canAddService && (
              <Button variant="dark" size="md" onClick={() => setServiceOpen(true)}>
                <Wrench className="h-4 w-4" />
                Catat Servis
              </Button>
            )}
            {!perms.canAddOdometer && perms.canSendReminder && (
              <Button variant="accent" size="md" onClick={() => setReminderOpen(true)}>
                <BellRing className="h-4 w-4" />
                Kirim Pengingat
              </Button>
            )}
            {perms.canEdit && (
              <Button variant="dark" size="md" onClick={() => setEditOpen(true)}>
                <Pencil className="h-4 w-4" />
                Edit
              </Button>
            )}
            {perms.canDelete && (
              <button
                type="button"
                onClick={() => setDeleteOpen(true)}
                aria-label="Hapus kendaraan"
                title="Hapus kendaraan"
                className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl text-white/55 ring-1 ring-inset ring-white/15 transition hover:bg-rose-500/20 hover:text-rose-200"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Health alert */}
      {vehicle.health.level === "OVERDUE" && (
        <AlertBanner
          tone="danger"
          icon={<AlertTriangle className="h-5 w-5" />}
          title={vehicle.health.summary}
          className="items-center"
        >
          <ul className="mt-1 space-y-0.5">
            {vehicle.health.reasons.map((r) => (
              <li key={r} className="flex items-start gap-1.5">
                <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-rose-500" />
                {r}
              </li>
            ))}
          </ul>
        </AlertBanner>
      )}
      {vehicle.health.level === "DUE_SOON" && (
        <AlertBanner tone="warning" icon={<AlertTriangle className="h-5 w-5" />} title={vehicle.health.summary}>
          <ul className="mt-1 space-y-0.5">
            {vehicle.health.reasons.map((r) => (
              <li key={r} className="flex items-start gap-1.5">
                <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-amber-500" />
                {r}
              </li>
            ))}
          </ul>
        </AlertBanner>
      )}
      {vehicle.health.level === "INACTIVE" && (
        <AlertBanner tone="info" icon={<Info className="h-5 w-5" />} title="Kendaraan berstatus nonaktif">
          Kendaraan ini dikecualikan dari evaluasi kesehatan armada. Ubah status unit menjadi Aktif bila kembali beroperasi.
        </AlertBanner>
      )}

      {/* Tabs */}
      <div className="flex gap-1 overflow-x-auto rounded-2xl border border-line bg-white p-1.5 shadow-[0_1px_2px_rgba(14,42,43,0.03)]" role="tablist" aria-label="Bagian detail kendaraan">
        {tabDefs.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.id)}
              className={clsx(
                "inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2.5 text-[13px] font-bold transition",
                active ? "bg-pine-950 text-white shadow-[0_10px_20px_-14px_rgba(14,42,43,0.9)]" : "text-slate-600 hover:bg-pine-50 hover:text-pine-900",
              )}
            >
              <t.icon className={clsx("h-4 w-4", active ? "text-lime-accent" : "text-slate-400")} />
              {t.label}
              {t.count !== undefined && t.count > 0 && (
                <span
                  className={clsx(
                    "flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-bold",
                    active ? "bg-white/15 text-white" : t.alert ? "bg-rose-100 text-rose-700" : "bg-slate-100 text-slate-600",
                  )}
                >
                  {t.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ------------------------------------------------------------- RINGKASAN */}
      {tab === "ringkasan" && (
        <div className="grid gap-6 xl:grid-cols-3">
          <div className="space-y-6 xl:col-span-2">
            {/* Maintenance */}
            <section className="card p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-pine-50 text-pine-800">
                    <Wrench className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 className="text-[15px] font-bold text-pine-950">Status Pemeliharaan</h2>
                    <p className="mt-0.5 text-xs text-muted">{vehicle.maintenance.reason}</p>
                  </div>
                </div>
                <MaintenanceBadge level={vehicle.maintenance.level} />
              </div>

              <div className="mt-5 grid gap-5 sm:grid-cols-[minmax(0,1fr)_240px] sm:items-end">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted">Odometer saat ini</p>
                  <p className="mt-1 font-mono text-[38px] font-semibold leading-none tracking-[-0.04em] text-pine-950">
                    {formatNumber(vehicle.currentOdometer)}
                    <span className="ml-1.5 text-base font-medium text-muted">km</span>
                  </p>
                  <p className="mt-2 text-[11.5px] text-muted">
                    Diperbarui {formatRelative(vehicle.odometerUpdatedAt)} · interval {formatNumber(vehicle.serviceIntervalKm)} km / {vehicle.serviceIntervalMonths} bulan
                  </p>
                </div>
                <div className="rounded-2xl border border-line bg-[#f8faf7] px-4 py-3">
                  <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-muted">Servis berikutnya</p>
                  <p className="mt-1 text-[15px] font-bold text-pine-950">{vehicle.nextServiceDate ? formatDate(vehicle.nextServiceDate, "long") : "Belum dijadwalkan"}</p>
                  <p className="mt-0.5 font-mono text-xs font-semibold text-pine-700">
                    {vehicle.nextServiceOdometer !== null ? `Target ${formatKm(vehicle.nextServiceOdometer)}` : "Tanpa target odometer"}
                  </p>
                </div>
              </div>

              <div className="mt-5">
                <ProgressBar value={vehicle.maintenance.progress ?? 0} level={vehicle.maintenance.level} className="h-2.5" />
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-pine-900">
                    {kmRemainingLabel(vehicle.maintenance.kmRemaining)}
                    <span className="mx-1.5 text-slate-300">·</span>
                    {daysRemainingLabel(vehicle.maintenance.daysRemaining)}
                  </span>
                  <span className="text-muted">
                    Servis terakhir: {vehicle.lastServiceDate ? `${formatDate(vehicle.lastServiceDate)}${vehicle.lastServiceOdometer !== null ? ` (${formatKm(vehicle.lastServiceOdometer)})` : ""}` : "belum ada catatan"}
                  </span>
                </div>
              </div>

              {(perms.canAddOdometer || perms.canAddService) && (
                <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
                  {perms.canAddOdometer && (
                    <Button variant="secondary" size="sm" onClick={() => setOdoOpen(true)}>
                      <Gauge className="h-3.5 w-3.5" />
                      Update Odometer
                    </Button>
                  )}
                  {perms.canAddService && (
                    <Button variant="secondary" size="sm" onClick={() => setServiceOpen(true)}>
                      <Wrench className="h-3.5 w-3.5" />
                      Catat Servis
                    </Button>
                  )}
                  {perms.canSendReminder && (
                    <Button variant="ghost" size="sm" onClick={() => setReminderOpen(true)}>
                      <BellRing className="h-3.5 w-3.5" />
                      Kirim Pengingat
                    </Button>
                  )}
                </div>
              )}
            </section>

            {/* Documents */}
            <section className="card overflow-hidden">
              <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
                <div>
                  <h2 className="flex items-center gap-2 text-[15px] font-bold text-pine-950">
                    <FileText className="h-4 w-4 text-pine-700" />
                    Dokumen Kendaraan
                  </h2>
                  <p className="mt-0.5 text-xs text-muted">{vehicle.documents.length} dokumen terdaftar</p>
                </div>
                <div className="flex items-center gap-2">
                  {perms.canManageDocs && (
                    <Button variant="secondary" size="sm" onClick={() => setDocModal({ open: true, doc: null })}>
                      <Plus className="h-3.5 w-3.5" />
                      Tambah
                    </Button>
                  )}
                  <button type="button" onClick={() => setTab("dokumen")} className="cursor-pointer rounded-lg px-2 py-1 text-xs font-bold text-pine-700 hover:bg-pine-50">
                    Semua
                  </button>
                </div>
              </div>
              {vehicle.documents.length === 0 ? (
                <p className="px-6 py-8 text-center text-sm text-muted">Belum ada dokumen yang tercatat untuk kendaraan ini.</p>
              ) : (
                <ul className="divide-y divide-[#eef1ec]">
                  {vehicle.documents.map((d) => (
                    <li key={d.id} className="flex items-center gap-3.5 px-5 py-3.5 sm:px-6">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#f4f7f2] text-pine-700">
                        <FileText className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13.5px] font-bold text-pine-950">{DOC_TYPE_LABELS[d.type]}</p>
                        <p className="mt-0.5 truncate text-xs text-muted">
                          {d.documentNumber ? <span className="font-mono">{d.documentNumber}</span> : "Tanpa nomor"}
                          <span className="mx-1.5 text-slate-300">·</span>
                          Berlaku s.d. {formatDate(d.expiryDate)}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <DocBadge level={d.level} />
                        <span className="text-[10.5px] font-medium text-muted">{daysLabel(d.daysRemaining)}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Right column */}
          <div className="space-y-6">
            <section className="card p-5 sm:p-6">
              <h2 className="text-[15px] font-bold text-pine-950">Informasi Kendaraan</h2>
              <dl className="mt-3 divide-y divide-[#eef1ec] text-sm">
                {[
                  { label: "Kategori", value: <OwnershipBadge type={vehicle.ownershipType} /> },
                  { label: "Cabang", value: vehicle.branchName },
                  { label: "Jenis", value: VEHICLE_TYPE_LABELS[vehicle.vehicleType] },
                  {
                    label: "Tahun / Warna",
                    value:
                      [vehicle.year ? String(vehicle.year) : null, vehicle.color].filter(Boolean).join(" · ") || "—",
                  },
                  { label: "Vendor servis", value: vehicle.vendorService ?? "—" },
                  { label: "Varian", value: vehicle.variant ?? "—" },
                  { label: "Status unit", value: VEHICLE_STATUS_LABELS[vehicle.status] },
                  { label: "Interval servis", value: `${formatNumber(vehicle.serviceIntervalKm)} km / ${vehicle.serviceIntervalMonths} bulan` },
                  { label: "Terdaftar", value: formatDate(vehicle.createdAt.slice(0, 10), "long") },
                ].map((row) => (
                  <div key={row.label} className="flex items-center justify-between gap-4 py-2.5">
                    <dt className="shrink-0 text-[12.5px] text-muted">{row.label}</dt>
                    <dd className="min-w-0 text-right text-[12.5px] font-semibold text-pine-950">{row.value}</dd>
                  </div>
                ))}
              </dl>
              {vehicle.notes && (
                <div className="mt-3 rounded-xl bg-[#f8faf7] px-3.5 py-3 text-xs leading-relaxed text-slate-600">
                  <span className="mb-1 block text-[10px] font-bold uppercase tracking-[0.1em] text-muted">Catatan</span>
                  {vehicle.notes}
                </div>
              )}
            </section>

            <section className="card p-5 sm:p-6">
              <h2 className="text-[15px] font-bold text-pine-950">Penanggung Jawab</h2>
              <div className="mt-4 flex items-center gap-3">
                <Avatar name={vehicle.assignedUserName} size="lg" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-pine-950">{vehicle.assignedUserName}</p>
                  <p className="mt-0.5 text-xs text-muted">Pengguna kendaraan · {vehicle.branchName}</p>
                </div>
              </div>
              <div className="mt-4 space-y-2 text-[13px]">
                {vehicle.assignedUserPhone ? (
                  <a href={`tel:${vehicle.assignedUserPhone.replace(/[^\d+]/g, "")}`} className="flex items-center gap-2.5 rounded-xl border border-line px-3 py-2.5 font-medium text-pine-900 transition hover:border-pine-200 hover:bg-pine-50/50">
                    <Phone className="h-3.5 w-3.5 text-pine-600" />
                    {vehicle.assignedUserPhone}
                  </a>
                ) : (
                  <p className="flex items-center gap-2.5 rounded-xl border border-dashed border-line px-3 py-2.5 text-xs text-muted">
                    <Phone className="h-3.5 w-3.5" /> Nomor telepon belum diisi
                  </p>
                )}
                {vehicle.assignedUserEmail ? (
                  <a href={`mailto:${vehicle.assignedUserEmail}`} className="flex items-center gap-2.5 rounded-xl border border-line px-3 py-2.5 font-medium text-pine-900 transition hover:border-pine-200 hover:bg-pine-50/50">
                    <Mail className="h-3.5 w-3.5 shrink-0 text-pine-600" />
                    <span className="truncate">{vehicle.assignedUserEmail}</span>
                  </a>
                ) : (
                  <p className="flex items-center gap-2.5 rounded-xl border border-dashed border-line px-3 py-2.5 text-xs text-muted">
                    <Mail className="h-3.5 w-3.5" /> Email belum diisi
                  </p>
                )}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- SERVIS */}
      {tab === "servis" && (
        <div className="space-y-6">
          <section className="card p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-pine-50 text-pine-800">
                  <Wrench className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-[15px] font-bold text-pine-950">Ringkasan Servis</h2>
                  <p className="mt-0.5 text-xs text-muted">{vehicle.maintenance.reason}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {perms.canAddService && (
                  <Button variant="primary" size="sm" onClick={() => setServiceOpen(true)}>
                    <Plus className="h-3.5 w-3.5" />
                    Catat Servis
                  </Button>
                )}
                {perms.canAddOdometer && (
                  <Button variant="secondary" size="sm" onClick={() => setOdoOpen(true)}>
                    <Gauge className="h-3.5 w-3.5" />
                    Update Odometer
                  </Button>
                )}
              </div>
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { label: "Odometer saat ini", value: formatKm(vehicle.currentOdometer), sub: `Diperbarui ${formatRelative(vehicle.odometerUpdatedAt)}` },
                { label: "Servis terakhir", value: vehicle.lastServiceDate ? formatDate(vehicle.lastServiceDate, "long") : "Belum ada", sub: vehicle.lastServiceOdometer !== null ? `Pada ${formatKm(vehicle.lastServiceOdometer)}` : "Belum ada catatan servis" },
                { label: "Servis berikutnya", value: vehicle.nextServiceDate ? formatDate(vehicle.nextServiceDate, "long") : "Belum dijadwalkan", sub: vehicle.nextServiceOdometer !== null ? `Target ${formatKm(vehicle.nextServiceOdometer)}` : "Tanpa target odometer" },
                { label: "Sisa ke target servis", value: kmRemainingLabel(vehicle.maintenance.kmRemaining), sub: daysRemainingLabel(vehicle.maintenance.daysRemaining) },
              ].map((item) => (
                <div key={item.label} className="rounded-2xl border border-line bg-[#f9fbf8] px-4 py-3.5">
                  <p className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-muted">{item.label}</p>
                  <p className="mt-1.5 text-[15px] font-bold leading-snug text-pine-950">{item.value}</p>
                  <p className="mt-1 text-[11px] text-muted">{item.sub}</p>
                </div>
              ))}
            </div>
            <div className="mt-4">
              <ProgressBar value={vehicle.maintenance.progress ?? 0} level={vehicle.maintenance.level} className="h-2.5" />
              <div className="mt-1.5 flex justify-between text-[11px] font-medium text-muted">
                <span>Siklus servis {formatNumber(vehicle.serviceIntervalKm)} km / {vehicle.serviceIntervalMonths} bulan</span>
                <span>{Math.round((vehicle.maintenance.progress ?? 0) * 100)}% menuju servis berikutnya</span>
              </div>
            </div>
          </section>

          <section className="card overflow-hidden">
            <div className="border-b border-line px-5 py-4 sm:px-6">
              <h2 className="text-[15px] font-bold text-pine-950">Riwayat Servis</h2>
              <p className="mt-0.5 text-xs text-muted">{vehicle.serviceRecords.length} catatan · catatan terbaru menentukan jadwal servis berikutnya</p>
            </div>
            {vehicle.serviceRecords.length === 0 ? (
              <EmptyState
                icon={<Wrench className="h-6 w-6" />}
                title="Belum ada catatan servis"
                description={perms.canAddService ? "Catat servis pertama agar jadwal servis berikutnya dihitung otomatis dari interval kendaraan." : "Belum ada riwayat servis yang tercatat untuk kendaraan ini."}
                action={perms.canAddService ? <Button variant="primary" size="sm" onClick={() => setServiceOpen(true)}><Plus className="h-3.5 w-3.5" />Catat Servis</Button> : undefined}
              />
            ) : (
              <ol className="relative space-y-0 px-5 py-2 sm:px-6">
                {vehicle.serviceRecords.map((s, idx) => (
                  <li key={s.id} className="relative flex gap-4 py-4">
                    <div className="flex flex-col items-center">
                      <span className={clsx("mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", idx === 0 ? "bg-pine-900 text-lime-accent" : "bg-pine-50 text-pine-700")}>
                        <Wrench className="h-4 w-4" />
                      </span>
                      {idx < vehicle.serviceRecords.length - 1 && <span className="mt-1 w-px flex-1 bg-line" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <p className="text-[13.5px] font-bold text-pine-950">{formatDate(s.serviceDate, "long")}</p>
                        <Pill tone="neutral">{SERVICE_TYPE_LABELS[s.serviceType]}</Pill>
                        {idx === 0 && <Pill tone="success">Servis terakhir</Pill>}
                      </div>
                      <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate-700">{s.description}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] text-muted">
                        <span className="font-mono font-semibold text-pine-800">{formatKm(s.odometer)}</span>
                        {s.workshop && <span>Bengkel: {s.workshop}</span>}
                        {s.cost > 0 && <span>Biaya: {formatIDR(s.cost)}</span>}
                        <span>Dicatat oleh {s.createdByName ?? "Sistem"}</span>
                      </div>
                    </div>
                    {perms.canEditService && (
                      <button
                        type="button"
                        onClick={() => setServiceDeleteTarget(s)}
                        className="h-8 shrink-0 cursor-pointer rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                        aria-label={`Hapus catatan servis ${formatDate(s.serviceDate)}`}
                        title="Hapus catatan servis"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section className="card overflow-hidden">
            <div className="border-b border-line px-5 py-4 sm:px-6">
              <h2 className="text-[15px] font-bold text-pine-950">Riwayat Odometer</h2>
              <p className="mt-0.5 text-xs text-muted">Setiap pembaruan odometer tercatat lengkap dengan sumber dan petugas.</p>
            </div>
            {vehicle.odometerReadings.length === 0 ? (
              <p className="px-6 py-8 text-center text-sm text-muted">Belum ada pembacaan odometer.</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Tanggal</th>
                      <th>Odometer</th>
                      <th>Sumber</th>
                      <th>Dicatat oleh</th>
                      <th>Catatan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {vehicle.odometerReadings.map((r) => (
                      <tr key={r.id}>
                        <td className="whitespace-nowrap text-[13px] font-semibold text-pine-950">{formatDate(r.readingDate)}</td>
                        <td className="whitespace-nowrap font-mono text-[13px] font-semibold text-pine-950">{formatKm(r.reading)}</td>
                        <td>
                          <Pill tone={SOURCE_PILL[r.source].tone}>{SOURCE_PILL[r.source].label}</Pill>
                        </td>
                        <td className="whitespace-nowrap text-[13px] text-slate-600">{r.recordedByName ?? "Sistem"}</td>
                        <td className="max-w-[280px] text-[12.5px] text-muted">{r.notes ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
              <div>
                <h2 className="flex items-center gap-2 text-[15px] font-bold text-pine-950">
                  <DoorOpen className="h-4 w-4 text-pine-700" />
                  Riwayat Gerbang (Keluar / Masuk)
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  {vehicle.gateLogs.length} catatan keluar/masuk tercatat di pos Security Gate.
                </p>
              </div>
              {perms.canRecordGateLog && (
                <Button variant="secondary" size="sm" onClick={() => setGateOpen(true)}>
                  <Plus className="h-3.5 w-3.5" />
                  Catat Keluar / Masuk
                </Button>
              )}
            </div>
            {vehicle.gateLogs.length === 0 ? (
              <EmptyState icon={<DoorOpen className="h-6 w-6" />} title="Belum ada log gerbang" description="Catatan keluar/masuk kendaraan di pos Security Gate akan tampil di sini." />
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Waktu</th>
                      <th>Status</th>
                      <th>Pengemudi</th>
                      <th>Tujuan</th>
                      <th>Odometer</th>
                      <th>Petugas</th>
                    </tr>
                  </thead>
                  <tbody>
                    {vehicle.gateLogs.map((g) => (
                      <tr key={g.id}>
                        <td className="whitespace-nowrap text-[13px] font-semibold text-pine-950">{formatDateTime(g.recordedAt)}</td>
                        <td>
                          <Pill tone={g.direction === "OUT" ? "warning" : "success"} icon={g.direction === "OUT" ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownLeft className="h-3 w-3" />}>
                            {g.direction === "OUT" ? "Keluar" : "Masuk"}
                          </Pill>
                        </td>
                        <td className="whitespace-nowrap text-[13px] font-semibold text-pine-950">{g.driverName}</td>
                        <td className="max-w-[240px] text-[12.5px] text-muted">{g.destination ?? "—"}</td>
                        <td className="whitespace-nowrap font-mono text-[13px] font-semibold text-pine-950">{formatKm(g.odometer)}</td>
                        <td className="whitespace-nowrap text-[13px] text-slate-600">{g.recordedByName ?? "Petugas"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* ------------------------------------------------------------- DOKUMEN */}
      {tab === "dokumen" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted">
              <span className="font-bold text-pine-950">{vehicle.documents.length} dokumen</span> terdaftar · pengingat otomatis muncul sesuai pengaturan hari sebelum jatuh tempo.
            </p>
            {perms.canManageDocs && (
              <Button variant="primary" size="md" onClick={() => setDocModal({ open: true, doc: null })}>
                <Plus className="h-4 w-4" />
                Tambah Dokumen
              </Button>
            )}
          </div>

          {vehicle.documents.length === 0 ? (
            <div className="card">
              <EmptyState
                icon={<FileText className="h-6 w-6" />}
                title="Belum ada dokumen"
                description={perms.canManageDocs ? "Tambahkan STNK, pajak, asuransi, atau uji kir agar masa berlakunya terpantau." : "Dokumen kendaraan belum diunggah oleh admin cabang."}
                action={perms.canManageDocs ? <Button variant="primary" size="sm" onClick={() => setDocModal({ open: true, doc: null })}><Plus className="h-3.5 w-3.5" />Tambah Dokumen</Button> : undefined}
              />
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {vehicle.documents.map((d) => (
                <article key={d.id} className={clsx("card overflow-hidden p-5", d.level === "OVERDUE" && "border-rose-200", d.level === "DUE_SOON" && "border-amber-200")}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span className={clsx("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", d.level === "OVERDUE" ? "bg-rose-50 text-rose-600" : d.level === "DUE_SOON" ? "bg-amber-50 text-amber-600" : "bg-pine-50 text-pine-700")}>
                        <FileText className="h-5 w-5" />
                      </span>
                      <div>
                        <h3 className="text-[15px] font-bold text-pine-950">{DOC_TYPE_LABELS[d.type]}</h3>
                        <p className="mt-0.5 font-mono text-xs text-muted">{d.documentNumber ?? "Tanpa nomor dokumen"}</p>
                      </div>
                    </div>
                    <DocBadge level={d.level} />
                  </div>

                  <dl className="mt-4 space-y-2 border-t border-line pt-4 text-[13px]">
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-muted">Berlaku sampai</dt>
                      <dd className="font-semibold text-pine-950">{formatDate(d.expiryDate, "long")}</dd>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-muted">Sisa waktu</dt>
                      <dd className={clsx("font-semibold", d.level === "OVERDUE" ? "text-rose-600" : d.level === "DUE_SOON" ? "text-amber-700" : "text-pine-900")}>{daysLabel(d.daysRemaining)}</dd>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-muted">Pengingat</dt>
                      <dd className="font-medium text-slate-700">H-{d.reminderDays}</dd>
                    </div>
                  </dl>

                  {d.notes && <p className="mt-3 rounded-xl bg-[#f8faf7] px-3 py-2.5 text-xs leading-relaxed text-slate-600">{d.notes}</p>}

                  {perms.canManageDocs && (
                    <div className="mt-4 flex items-center gap-2 border-t border-line pt-3.5">
                      <Button variant="secondary" size="sm" onClick={() => setDocModal({ open: true, doc: d })}>
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                      <Button variant="danger-ghost" size="sm" onClick={() => setDocDeleteTarget(d)}>
                        <Trash2 className="h-3.5 w-3.5" />
                        Hapus
                      </Button>
                      {perms.canSendReminder && (d.level === "OVERDUE" || d.level === "DUE_SOON") && (
                        <Button variant="ghost" size="sm" className="ml-auto" onClick={() => setReminderOpen(true)}>
                          <BellRing className="h-3.5 w-3.5" />
                          Ingatkan
                        </Button>
                      )}
                    </div>
                  )}
                  {!perms.canManageDocs && d.level !== "OK" && (
                    <p className="mt-3 rounded-lg bg-[#f8faf7] px-3 py-2 text-[11.5px] leading-relaxed text-muted">
                      Dokumen dikelola oleh Branch Administrator atau Administrator.
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ------------------------------------------------------------- QR & SCAN */}
      {tab === "qr" && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)]">
          <section className="card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-bold text-pine-950">QR Vehicle Passport</h2>
                <p className="mt-0.5 text-xs text-muted">Tempel di kaca atau dashboard kendaraan.</p>
              </div>
              <Pill tone="dark" dot>Live</Pill>
            </div>

            <div className="mx-auto mt-5 w-full max-w-[300px] rounded-[26px] border border-line bg-white p-4 shadow-[0_20px_44px_-26px_rgba(14,42,43,0.45)]">
              <div className="flex items-center justify-between px-1 pb-2.5">
                <span className="text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-pine-800">VehiQ Passport</span>
                <QrCode className="h-3.5 w-3.5 text-pine-600" />
              </div>
              <div className="overflow-hidden rounded-2xl border border-line bg-[#f7f9f6] p-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  key={vehicle.qrToken}
                  src={`/api/vehicles/${vehicle.id}/qr?v=${encodeURIComponent(vehicle.qrToken)}`}
                  alt={`QR code kendaraan ${vehicle.plateNumber}`}
                  width={280}
                  height={280}
                  className="aspect-square w-full rounded-xl bg-white"
                />
              </div>
              <div className="px-1 pb-1 pt-3 text-center">
                <p className="font-mono text-lg font-bold tracking-[0.08em] text-pine-950">{vehicle.plateNumber}</p>
                <p className="mt-0.5 truncate text-[11.5px] font-medium text-muted">
                  {vehicle.brand} {vehicle.model} · {vehicle.branchName}
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <a href={`/api/vehicles/${vehicle.id}/qr?download=1&v=${encodeURIComponent(vehicle.qrToken)}`} download className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl bg-pine-900 px-4 text-sm font-semibold text-white transition hover:bg-pine-800">
                  <Download className="h-4 w-4" />
                  Unduh PNG
                </a>
                <Link href={`/vehicles/${vehicle.id}/qr`} target="_blank" className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#d5ded6] bg-white px-4 text-sm font-semibold text-pine-900 transition hover:border-pine-300 hover:bg-pine-50/60">
                  <Printer className="h-4 w-4" />
                  Cetak Label
                </Link>
              </div>
              <div className="flex items-center gap-2 rounded-xl border border-line bg-[#f8faf7] px-3 py-2">
                <code className="min-w-0 flex-1 truncate font-mono text-[11px] text-slate-600">{qrUrl || `${typeof window !== "undefined" ? window.location.origin : ""}/scan/${vehicle.qrToken}`}</code>
                <button type="button" onClick={copyQrLink} className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-white px-2.5 py-1.5 text-[11px] font-bold text-pine-800 ring-1 ring-inset ring-line transition hover:bg-pine-50">
                  <Copy className="h-3 w-3" />
                  Salin
                </button>
              </div>
            </div>

            {perms.canRotateQr && (
              <div className="mt-5 rounded-2xl border border-rose-200/70 bg-rose-50/50 p-4">
                <p className="text-[12.5px] font-bold text-rose-900">Rotasi Token QR</p>
                <p className="mt-1 text-[11.5px] leading-relaxed text-rose-900/70">
                  Jika stiker QR hilang atau disalahgunakan, terbitkan token baru. QR lama langsung tidak berlaku dan
                  seluruh riwayat scan tetap tersimpan.
                </p>
                <Button variant="danger-ghost" size="sm" className="mt-2.5 bg-white/70" onClick={() => setRotateOpen(true)}>
                  <RefreshCw className="h-3.5 w-3.5" />
                  Rotasi Token QR
                </Button>
              </div>
            )}
          </section>

          <div className="space-y-6">
            <section className="card p-5 sm:p-6">
              <h2 className="flex items-center gap-2 text-[15px] font-bold text-pine-950">
                <ScanLine className="h-4 w-4 text-pine-700" />
                Cara Kerja QR Passport
              </h2>
              <ol className="mt-4 space-y-3.5">
                {[
                  { n: "1", title: "Pindai QR di kendaraan", desc: "Kamera HP membuka tautan passport kendaraan. QR hanya menyimpan token acak — tidak ada data pribadi di dalamnya." },
                  { n: "2", title: "Data live sesuai hak akses", desc: "Server mencocokkan token dengan kendaraan, memeriksa cabang pengguna, lalu menampilkan odometer, servis, dokumen, dan masalah terkini." },
                  { n: "3", title: "Perbarui langsung dari lapangan", desc: "Security Gate dapat memperbarui odometer, mencatat servis, dan melaporkan masalah. Setiap aksi tercatat di riwayat scan & audit log." },
                  { n: "4", title: "Pengingat & evaluasi otomatis", desc: "Odometer baru langsung dievaluasi terhadap target servis. Jika terlampaui, status berubah overdue dan pengingat dapat dikirim ke cabang." },
                ].map((s) => (
                  <li key={s.n} className="flex gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-pine-950 font-mono text-[11px] font-bold text-lime-accent">{s.n}</span>
                    <div>
                      <p className="text-[13.5px] font-bold text-pine-950">{s.title}</p>
                      <p className="mt-0.5 text-xs leading-relaxed text-muted">{s.desc}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <div className="mt-5 border-t border-line pt-4">
                <Link href={`/scan/${vehicle.qrToken}?via=QR_URL`} target="_blank" className="inline-flex items-center gap-1.5 text-xs font-bold text-pine-700 hover:underline">
                  Buka halaman passport kendaraan
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </div>
            </section>

            <section className="card overflow-hidden">
              <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
                <div>
                  <h2 className="flex items-center gap-2 text-[15px] font-bold text-pine-950">
                    <History className="h-4 w-4 text-pine-700" />
                    Riwayat Scan Terakhir
                  </h2>
                  <p className="mt-0.5 text-xs text-muted">10 pemindaian terakhir kendaraan ini.</p>
                </div>
              </div>
              {vehicle.scanLogs.length === 0 ? (
                <p className="px-6 py-8 text-center text-sm text-muted">Belum ada pemindaian tercatat untuk kendaraan ini.</p>
              ) : (
                <ul className="divide-y divide-[#eef1ec]">
                  {vehicle.scanLogs.map((s) => (
                    <li key={s.id} className="flex items-center gap-3 px-5 py-3 sm:px-6">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-pine-50 text-pine-700">
                        <ScanLine className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-semibold text-pine-950">{SCAN_METHOD_LABELS[s.method]}</p>
                        <p className="text-[11px] text-muted">{s.userName ?? "Pengguna tidak diketahui"}</p>
                      </div>
                      <span className="shrink-0 text-[11px] text-muted">{formatDateTime(s.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- MODALS */}
      <GateLogModal
        open={gateOpen}
        onClose={() => setGateOpen(false)}
        vehicleId={vehicle.id}
        plateNumber={vehicle.plateNumber}
        assignedUserName={vehicle.assignedUserName}
        currentOdometer={vehicle.currentOdometer}
        latestGateLog={vehicle.latestGateLog}
        source="MANUAL"
        onSaved={refresh}
      />
      <OdometerModal
        open={odoOpen}
        onClose={() => setOdoOpen(false)}
        vehicleId={vehicle.id}
        plateNumber={vehicle.plateNumber}
        currentOdometer={vehicle.currentOdometer}
        nextServiceOdometer={vehicle.nextServiceOdometer}
        onSaved={refresh}
      />
      <ServiceModal
        open={serviceOpen}
        onClose={() => setServiceOpen(false)}
        vehicleId={vehicle.id}
        plateNumber={vehicle.plateNumber}
        currentOdometer={vehicle.currentOdometer}
        serviceIntervalKm={vehicle.serviceIntervalKm}
        serviceIntervalMonths={vehicle.serviceIntervalMonths}
        lastServiceDate={vehicle.lastServiceDate}
        onSaved={refresh}
      />
      <IssueModal open={issueOpen} onClose={() => setIssueOpen(false)} vehicleId={vehicle.id} plateNumber={vehicle.plateNumber} onSaved={refresh} />
      <IssueStatusModal
        open={issueTarget !== null}
        onClose={() => setIssueTarget(null)}
        vehicleId={vehicle.id}
        plateNumber={vehicle.plateNumber}
        issue={issueTarget}
        onSaved={refresh}
      />
      <DocumentModal
        open={docModal.open}
        onClose={() => setDocModal({ open: false, doc: null })}
        vehicleId={vehicle.id}
        plateNumber={vehicle.plateNumber}
        doc={docModal.doc}
        existingTypes={Array.from(new Set(vehicle.documents.map((d) => d.type)))}
        onSaved={refresh}
      />
      <FollowUpModal
        open={followUpModal.open}
        onClose={() => setFollowUpModal({ open: false, item: null })}
        mode={followUpModal.item ? "edit" : "create"}
        vehicleId={vehicle.id}
        vehicleLabel={`${vehicle.plateNumber} · ${vehicle.brand} ${vehicle.model}`}
        users={users}
        item={followUpModal.item}
        defaultCategory={reminderCategory}
        onSaved={refresh}
      />
      <ReminderModal
        open={reminderOpen}
        onClose={() => setReminderOpen(false)}
        vehicleId={vehicle.id}
        plateNumber={vehicle.plateNumber}
        defaultCategory={reminderCategory}
        onSaved={refresh}
      />
      <VehicleEditModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        vehicle={vehicle}
        branches={branches}
        user={user}
        onSaved={refresh}
      />

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDeleteVehicle}
        loading={busy}
        title={`Hapus kendaraan ${vehicle.plateNumber}?`}
        confirmLabel="Hapus Permanen"
        icon={<Trash2 className="h-5 w-5" />}
        description={
          <div className="space-y-2">
            <p>
              Kendaraan <strong>{vehicle.brand} {vehicle.model}</strong> akan dihapus permanen beserta seluruh dokumen,
              riwayat servis, odometer, masalah, tindak lanjut, notifikasi, dan log scan terkait.
            </p>
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">Tindakan ini tidak dapat dibatalkan.</p>
          </div>
        }
      />
      <ConfirmDialog
        open={docDeleteTarget !== null}
        onClose={() => setDocDeleteTarget(null)}
        onConfirm={handleDeleteDoc}
        loading={busy}
        title="Hapus dokumen?"
        confirmLabel="Hapus Dokumen"
        icon={<Trash2 className="h-5 w-5" />}
        description={
          docDeleteTarget ? (
            <>
              Dokumen <strong>{DOC_TYPE_LABELS[docDeleteTarget.type]}</strong> ({docDeleteTarget.documentNumber ?? "tanpa nomor"}) akan dihapus
              dari {vehicle.plateNumber}. Pengingat untuk dokumen ini juga berhenti.
            </>
          ) : null
        }
      />
      <ConfirmDialog
        open={serviceDeleteTarget !== null}
        onClose={() => setServiceDeleteTarget(null)}
        onConfirm={handleDeleteService}
        loading={busy}
        title="Hapus catatan servis?"
        confirmLabel="Hapus Catatan"
        icon={<Trash2 className="h-5 w-5" />}
        description={
          serviceDeleteTarget ? (
            <>
              Catatan servis tanggal <strong>{formatDate(serviceDeleteTarget.serviceDate, "long")}</strong> ({formatKm(serviceDeleteTarget.odometer)}) akan dihapus.
              {vehicle.serviceRecords[0]?.id === serviceDeleteTarget.id
                ? " Karena ini catatan terbaru, jadwal servis berikutnya akan dihitung ulang dari catatan sebelumnya."
                : " Jadwal servis terbaru tidak berubah."}
            </>
          ) : null
        }
      />
      <ConfirmDialog
        open={rotateOpen}
        onClose={() => setRotateOpen(false)}
        onConfirm={handleRotateQr}
        loading={busy}
        tone="primary"
        title="Rotasi token QR kendaraan?"
        confirmLabel="Rotasi Token QR"
        icon={<RefreshCw className="h-5 w-5" />}
        description={
          <div className="space-y-2">
            <p>
              Token QR lama untuk <strong>{vehicle.plateNumber}</strong> langsung tidak berlaku — siapa pun yang memindai stiker
              lama akan melihat pesan QR tidak dikenali.
            </p>
            <p>Setelah rotasi, unduh dan cetak ulang label QR baru untuk ditempel di kendaraan.</p>
          </div>
        }
      />
    </div>
  );
}
