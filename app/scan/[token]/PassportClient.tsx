"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BellRing,
  Building2,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  DoorOpen,
  FileText,
  Gauge,
  History,
  ListChecks,
  Loader2,
  Mail,
  Pencil,
  Phone,
  Plus,
  QrCode,
  RefreshCw,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
  UserRound,
  Wrench,
} from "lucide-react";
import { FollowUpModal } from "@/components/actions/FollowUpModal";
import { GateLogModal } from "@/components/actions/GateLogModal";
import { IssueModal } from "@/components/actions/IssueModal";
import { IssueStatusModal } from "@/components/actions/IssueStatusModal";
import { OdometerModal } from "@/components/actions/OdometerModal";
import { ReminderModal } from "@/components/actions/ReminderModal";
import { ServiceModal } from "@/components/actions/ServiceModal";
import { Logo } from "@/components/Logo";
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
  RoleBadge,
  SeverityBadge,
} from "@/components/ui/Badge";
import { Button, buttonClasses } from "@/components/ui/Button";
import { ProgressBar } from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { ApiClientError, apiRequest, errorMessage } from "@/lib/client";
import {
  formatDate,
  formatDateTime,
  formatKm,
  formatNumber,
  formatRelative,
} from "@/lib/format";
import {
  FOLLOWUP_CATEGORY_LABELS,
  SCAN_METHOD_LABELS,
  SERVICE_TYPE_LABELS,
  VEHICLE_TYPE_LABELS,
} from "@/lib/labels";
import type {
  FollowUpCategory,
  FollowUpView,
  IssueView,
  ScanMethod,
  SessionUser,
  UserOption,
  VehicleDetail,
} from "@/lib/types";

interface ScanResponse {
  ok: boolean;
  vehicleId: number;
  token: string;
  plateNumber: string;
  method: ScanMethod;
  vehicle?: VehicleDetail;
}

type LoadState = "loading" | "ready" | "not_found" | "forbidden" | "error";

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

export function PassportClient({ token, via, user }: { token: string; via?: ScanMethod; user: SessionUser }) {
  const router = useRouter();
  const toast = useToast();
  const [state, setState] = useState<LoadState>("loading");
  const [errorText, setErrorText] = useState("");
  const [vehicle, setVehicle] = useState<VehicleDetail | null>(null);
  const [method, setMethod] = useState<ScanMethod>(via ?? "QR_URL");
  const [refreshTick, setRefreshTick] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const firstLoadRef = useRef(true);
  const toastRef = useRef(toast);
  toastRef.current = toast;

  // Modals
  const [odoOpen, setOdoOpen] = useState(false);
  const [gateOpen, setGateOpen] = useState(false);
  const [serviceOpen, setServiceOpen] = useState(false);
  const [issueOpen, setIssueOpen] = useState(false);
  const [issueTarget, setIssueTarget] = useState<IssueView | null>(null);
  const [followUpModal, setFollowUpModal] = useState<{ open: boolean; item: FollowUpView | null }>({ open: false, item: null });
  const [reminderOpen, setReminderOpen] = useState(false);
  const [users, setUsers] = useState<UserOption[]>([]);

  useEffect(() => {
    let cancelled = false;
    const shouldLog = firstLoadRef.current && !via;
    firstLoadRef.current = false;

    async function load() {
      if (!vehicle) setState("loading");
      else setRefreshing(true);
      try {
        const res = await apiRequest<ScanResponse>("/api/scan", {
          method: "POST",
          body: { code: token, via: via ?? "QR_URL", log: shouldLog, detail: true },
        });
        if (cancelled) return;
        if (!res.vehicle) throw new Error("Data kendaraan tidak tersedia.");
        setVehicle(res.vehicle);
        setMethod(res.method ?? via ?? "QR_URL");
        setState("ready");
      } catch (error) {
        if (cancelled) return;
        const status = error instanceof ApiClientError ? error.status : 0;
        if (status === 401) {
          router.replace(`/login?next=${encodeURIComponent(`/scan/${token}`)}`);
          return;
        }
        if (vehicle) {
          // A background refresh failed; keep showing the last known data.
          toastRef.current.error("Gagal menyegarkan data", errorMessage(error));
          return;
        }
        setErrorText(errorMessage(error));
        if (status === 404) setState("not_found");
        else if (status === 403) setState("forbidden");
        else setState("error");
      } finally {
        if (!cancelled) setRefreshing(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, via, refreshTick]);

  const refresh = useCallback(() => {
    setRefreshTick((n) => n + 1);
  }, []);

  // Load PIC options lazily when a follow-up modal is opened.
  useEffect(() => {
    if (!followUpModal.open || users.length > 0) return;
    let cancelled = false;
    apiRequest<{ users: UserOption[] }>("/api/users")
      .then((res) => {
        if (!cancelled) setUsers(res.users ?? []);
      })
      .catch(() => {
        // /api/users may not exist; fall back to just the current user.
        if (!cancelled) {
          setUsers([{ id: user.id, name: user.name, email: user.email, role: user.role, title: user.title, branchId: user.branchId, branchName: user.branchName }]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [followUpModal.open, users.length, user]);

  if (state === "loading") {
    return (
      <div className="min-h-screen bg-paper">
        <div className="relative overflow-hidden bg-pine-950 px-5 pb-16 pt-6 text-white sm:px-8">
          <div className="bg-dots-dark absolute inset-0 opacity-30" />
          <div className="relative z-10 mx-auto flex max-w-5xl items-center justify-between">
            <Logo variant="light" />
            <span className="inline-flex items-center gap-2 rounded-full bg-white/[0.07] px-3 py-1.5 text-[11px] font-bold text-white/70 ring-1 ring-inset ring-white/10">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-lime-accent" />
              Menyiapkan passport…
            </span>
          </div>
          <div className="relative z-10 mx-auto mt-10 max-w-5xl">
            <div className="h-6 w-28 animate-pulse rounded-full bg-white/10" />
            <div className="mt-4 h-11 w-56 animate-pulse rounded-xl bg-white/10" />
            <div className="mt-4 h-6 w-72 animate-pulse rounded-lg bg-white/[0.07]" />
            <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-16 animate-pulse rounded-2xl bg-white/[0.06]" />
              ))}
            </div>
          </div>
        </div>
        <div className="mx-auto max-w-5xl px-5 py-8 sm:px-8">
          <div className="grid gap-5 lg:grid-cols-3">
            <div className="card h-56 animate-pulse bg-white/70 lg:col-span-2" />
            <div className="card h-56 animate-pulse bg-white/70" />
          </div>
          <p className="mt-6 text-center text-xs text-muted">Memverifikasi QR code dan hak akses Anda…</p>
        </div>
      </div>
    );
  }

  if (state !== "ready" || !vehicle) {
    const copy =
      state === "not_found"
        ? {
            icon: QrCode,
            tone: "bg-rose-50 text-rose-600",
            title: "QR code tidak dikenali",
            desc: "Token QR ini tidak terdaftar atau sudah tidak berlaku. Stiker QR mungkin telah dirotasi oleh Administrator. Minta pengguna memindai stiker terbaru atau gunakan nomor polisi di halaman scan.",
          }
        : state === "forbidden"
          ? {
              icon: ShieldAlert,
              tone: "bg-amber-50 text-amber-600",
              title: "Kendaraan di luar cakupan Anda",
              desc: "QR valid, tetapi kendaraan ini berada di cabang lain atau bukan kendaraan operasional yang dapat diakses oleh peran Anda. Hubungi Branch Administrator atau Administrator bila Anda memerlukan akses.",
            }
          : {
              icon: AlertTriangle,
              tone: "bg-rose-50 text-rose-600",
              title: "Gagal memuat passport kendaraan",
              desc: errorText || "Terjadi kesalahan saat menghubungi server. Periksa koneksi Anda lalu coba lagi.",
            };
    const Icon = copy.icon;
    return (
      <div className="flex min-h-screen flex-col bg-paper">
        <header className="border-b border-line bg-white/80 backdrop-blur">
          <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-3.5 sm:px-8">
            <Link href="/dashboard" aria-label="VehiQ Dashboard">
              <Logo />
            </Link>
            <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600">
              <Avatar name={user.name} size="sm" />
              <span className="hidden sm:inline">{user.name}</span>
            </span>
          </div>
        </header>
        <main className="flex flex-1 items-center justify-center px-5 py-12 sm:px-8">
          <div className="w-full max-w-md text-center">
            <span className={clsx("mx-auto flex h-16 w-16 items-center justify-center rounded-2xl", copy.tone)}>
              <Icon className="h-8 w-8" />
            </span>
            <h1 className="mt-5 text-[24px] font-extrabold leading-tight tracking-[-0.03em] text-pine-950 sm:text-[28px]">{copy.title}</h1>
            <p className="mt-3 text-sm leading-relaxed text-muted">{copy.desc}</p>
            {state === "error" && (
              <Button variant="primary" size="md" className="mt-6" onClick={refresh}>
                <RefreshCw className="h-4 w-4" />
                Coba Lagi
              </Button>
            )}
            <div className="mt-7 flex flex-col justify-center gap-2.5 sm:flex-row">
              <Link href="/scan" className={buttonClasses("primary", "md")}>
                <ScanLine className="h-4 w-4" />
                Scan QR Lain
              </Link>
              <Link href="/dashboard" className={buttonClasses("secondary", "md")}>
                <ArrowLeft className="h-4 w-4" />
                Kembali ke Dashboard
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const perms = vehicle.perms;
  const openIssues = vehicle.issues.filter((i) => i.status !== "RESOLVED");
  const activeFollowUps = vehicle.followUps.filter((f) => f.status !== "DONE");
  const canAct = perms.canAddOdometer || perms.canAddService || perms.canAddIssue || perms.canResolveIssue || perms.canManageFollowUps || perms.canSendReminder;
  const reminderCategory: FollowUpCategory =
    vehicle.maintenance.level === "OVERDUE" || vehicle.maintenance.level === "DUE_SOON"
      ? "MAINTENANCE"
      : vehicle.docLevel === "OVERDUE" || vehicle.docLevel === "DUE_SOON"
        ? "DOCUMENT"
        : openIssues.length > 0
          ? "ISSUE"
          : "MAINTENANCE";

  return (
    <div className="min-h-screen bg-paper pb-10">
      {/* Top bar */}
      <header className="border-b border-line bg-white/85 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-8">
          <Link href="/dashboard" aria-label="VehiQ Dashboard" className="shrink-0">
            <Logo />
          </Link>
          <div className="flex min-w-0 items-center gap-2">
            <div className="hidden min-w-0 items-center gap-2 rounded-full border border-line bg-white py-1 pl-1 pr-3 sm:flex">
              <Avatar name={user.name} size="sm" />
              <span className="min-w-0">
                <span className="block max-w-[150px] truncate text-[12px] font-bold leading-tight text-pine-950">{user.name}</span>
                <span className="block text-[10px] font-semibold leading-tight text-muted">{user.branchName ?? "Semua cabang"}</span>
              </span>
              <RoleBadge role={user.role} />
            </div>
            <Link href="/scan" className={buttonClasses("secondary", "sm")}>
              <ScanLine className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Scan Lagi</span>
              <span className="sm:hidden">Scan</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden bg-pine-950 text-white">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -left-24 -top-20 h-80 w-80 rounded-full bg-pine-600/35 blur-[100px]" />
          <div className="absolute -bottom-32 right-[-6%] h-96 w-96 rounded-full bg-[#3c5d17]/40 blur-[110px]" />
          <div className="bg-dots-dark absolute inset-0 opacity-35 [mask-image:linear-gradient(to_right,black,transparent_80%)]" />
          <svg className="absolute -right-16 top-1/2 hidden h-[420px] w-[420px] -translate-y-1/2 opacity-[0.07] lg:block" viewBox="0 0 420 420" fill="none" aria-hidden="true">
            <circle cx="210" cy="210" r="150" stroke="white" strokeWidth="1.5" />
            <circle cx="210" cy="210" r="105" stroke="white" strokeWidth="1.5" strokeDasharray="4 10" />
            <circle cx="210" cy="210" r="200" stroke="white" strokeWidth="1.5" />
          </svg>
        </div>

        <div className="relative z-10 mx-auto max-w-5xl px-4 pb-7 pt-6 sm:px-8 sm:pb-9 sm:pt-8">
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone="dark" className="border border-lime-accent/25 bg-lime-accent/10 text-lime-accent ring-0">
              <QrCode className="h-3 w-3" />
              QR Vehicle Passport
            </Pill>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.07] px-2.5 py-1 text-[11px] font-bold text-white/70 ring-1 ring-inset ring-white/10">
              <ScanLine className="h-3 w-3 text-lime-accent" />
              {SCAN_METHOD_LABELS[method]}
            </span>
            {refreshing && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.07] px-2.5 py-1 text-[11px] font-semibold text-white/60 ring-1 ring-inset ring-white/10">
                <Loader2 className="h-3 w-3 animate-spin" />
                Menyegarkan…
              </span>
            )}
          </div>

          <div className="mt-4 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <Plate value={vehicle.plateNumber} size="xl" className="ring-white/20" />
                <OwnershipBadge type={vehicle.ownershipType} className="ring-white/20" />
                <HealthBadge level={vehicle.health.level} />
              </div>
              <h1 className="mt-3.5 text-[26px] font-extrabold leading-[1.08] tracking-[-0.035em] sm:text-[34px]">
                {vehicle.brand} {vehicle.model}
                {vehicle.variant ? <span className="ml-2 text-[0.6em] font-semibold text-white/50">{vehicle.variant}</span> : null}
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
                <Button variant="accent" size="lg" onClick={() => setGateOpen(true)}>
                  <DoorOpen className="h-4.5 w-4.5" />
                  {vehicle.latestGateLog?.direction === "OUT" ? "Catat Masuk" : "Catat Keluar / Masuk"}
                </Button>
              )}
              {perms.canAddOdometer && (
                <Button variant="dark" size="lg" onClick={() => setOdoOpen(true)}>
                  <Gauge className="h-4.5 w-4.5" />
                  Update Odometer
                </Button>
              )}
              {perms.canAddService && (
                <Button variant="dark" size="lg" onClick={() => setServiceOpen(true)}>
                  <Wrench className="h-4 w-4" />
                  Catat Servis
                </Button>
              )}
              {!perms.canAddOdometer && perms.canSendReminder && (
                <Button variant="accent" size="lg" onClick={() => setReminderOpen(true)}>
                  <BellRing className="h-4 w-4" />
                  Kirim Pengingat
                </Button>
              )}
            </div>
          </div>

          {/* Health alert strip */}
          {(vehicle.health.level === "OVERDUE" || vehicle.health.level === "DUE_SOON" || vehicle.health.level === "INACTIVE") && (
            <div
              className={clsx(
                "mt-6 rounded-2xl border px-4 py-3.5",
                vehicle.health.level === "OVERDUE"
                  ? "border-rose-400/30 bg-rose-500/15"
                  : vehicle.health.level === "DUE_SOON"
                    ? "border-amber-400/30 bg-amber-400/10"
                    : "border-white/15 bg-white/[0.06]",
              )}
            >
              <div className="flex items-start gap-3">
                <span
                  className={clsx(
                    "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl",
                    vehicle.health.level === "OVERDUE"
                      ? "bg-rose-500/25 text-rose-200"
                      : vehicle.health.level === "DUE_SOON"
                        ? "bg-amber-400/20 text-amber-200"
                        : "bg-white/10 text-white/70",
                  )}
                >
                  {vehicle.health.level === "INACTIVE" ? <ShieldCheck className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
                </span>
                <div className="min-w-0">
                  <p className="text-[13.5px] font-bold text-white">{vehicle.health.summary}</p>
                  {vehicle.health.reasons.length > 0 ? (
                    <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-white/75">
                      {vehicle.health.reasons.map((r) => (
                        <li key={r} className="inline-flex items-center gap-1.5">
                          <span className="h-1.5 w-1.5 rounded-full bg-lime-accent" />
                          {r}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 text-[12px] text-white/65">
                      Kendaraan dikecualikan dari evaluasi kesehatan. Ubah status unit menjadi Aktif bila kembali beroperasi.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* At-a-glance tiles */}
          <div className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {[
              { label: "Odometer", value: `${formatNumber(vehicle.currentOdometer)} km`, sub: vehicle.odometerUpdatedAt ? `Diperbarui ${formatRelative(vehicle.odometerUpdatedAt)}` : "Belum ada pembacaan" },
              { label: "Servis berikutnya", value: vehicle.nextServiceDate ? formatDate(vehicle.nextServiceDate) : "—", sub: vehicle.nextServiceOdometer !== null ? `Target ${formatKm(vehicle.nextServiceOdometer)}` : "Tanpa target odometer" },
              { label: "Dokumen", value: `${vehicle.documents.length} dokumen`, sub: vehicle.documents.length === 0 ? "Belum ada dokumen" : vehicle.docLevel === "OVERDUE" ? `${vehicle.docsExpired} kedaluwarsa` : vehicle.docLevel === "DUE_SOON" ? `${vehicle.docsDueSoon} segera habis` : "Semua berlaku" },
              { label: "Vendor servis", value: vehicle.vendorService ?? "—", sub: `Cabang ${vehicle.branchName}` },
            ].map((t) => (
              <div key={t.label} className="rounded-2xl border border-white/10 bg-white/[0.06] px-3.5 py-3 backdrop-blur-sm">
                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-lime-accent">{t.label}</p>
                <p className="mt-1 truncate text-[16px] font-bold leading-tight text-white">{t.value}</p>
                <p className="mt-0.5 truncate text-[10.5px] text-white/50">{t.sub}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-8 sm:py-8">
        {!canAct && (
          <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-line bg-white px-4 py-3.5 text-xs leading-relaxed text-muted">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-pine-600" />
              <span>
              Anda masuk sebagai <strong className="text-pine-900">{user.name}</strong>. Peran Anda hanya dapat melihat passport ini; pembaruan
              odometer dan servis dilakukan oleh pengguna dengan hak akses terkait.
            </span>
          </div>
        )}

        <div className="grid gap-5 lg:grid-cols-3">
          {/* Left column */}
          <div className="space-y-5 lg:col-span-2">
            {/* Maintenance card */}
            <section className={clsx("card overflow-hidden p-5 sm:p-6", vehicle.maintenance.level === "OVERDUE" && "border-rose-200")}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-pine-50 text-pine-800">
                    <Gauge className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 className="text-[15.5px] font-bold text-pine-950">Odometer &amp; Pemeliharaan</h2>
                    <p className="mt-0.5 text-xs text-muted">{vehicle.maintenance.reason}</p>
                  </div>
                </div>
                <MaintenanceBadge level={vehicle.maintenance.level} />
              </div>

              <div className="mt-5 grid gap-5 sm:grid-cols-[minmax(0,1fr)_220px] sm:items-end">
                <div>
                  <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-muted">Odometer saat ini</p>
                  <p className="mt-1 font-mono text-[40px] font-semibold leading-none tracking-[-0.04em] text-pine-950">
                    {formatNumber(vehicle.currentOdometer)}
                    <span className="ml-1.5 text-base font-medium text-muted">km</span>
                  </p>
                  <p className="mt-2 text-[11.5px] text-muted">
                    Interval {formatNumber(vehicle.serviceIntervalKm)} km / {vehicle.serviceIntervalMonths} bulan
                    {vehicle.lastServiceDate ? ` · servis terakhir ${formatDate(vehicle.lastServiceDate)}` : " · belum ada catatan servis"}
                  </p>
                </div>
                <div className="rounded-2xl border border-line bg-[#f8faf7] px-4 py-3">
                  <p className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-muted">Jadwal servis berikutnya</p>
                  <p className="mt-1 text-[15px] font-bold text-pine-950">{vehicle.nextServiceDate ? formatDate(vehicle.nextServiceDate, "long") : "Belum dijadwalkan"}</p>
                  <p className="mt-0.5 font-mono text-xs font-semibold text-pine-700">
                    {vehicle.nextServiceOdometer !== null ? `Target ${formatKm(vehicle.nextServiceOdometer)}` : "Tanpa target odometer"}
                  </p>
                </div>
              </div>

              <div className="mt-5">
                <ProgressBar value={vehicle.maintenance.progress ?? 0} level={vehicle.maintenance.level} className="h-3" />
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className={clsx("font-bold", vehicle.maintenance.level === "OVERDUE" ? "text-rose-600" : vehicle.maintenance.level === "DUE_SOON" ? "text-amber-700" : "text-pine-900")}>
                    {kmRemainingLabel(vehicle.maintenance.kmRemaining)}
                    <span className="mx-1.5 text-slate-300">·</span>
                    {daysRemainingLabel(vehicle.maintenance.daysRemaining)}
                  </span>
                  <span className="text-muted">{Math.round((vehicle.maintenance.progress ?? 0) * 100)}% menuju servis berikutnya</span>
                </div>
              </div>

              {(perms.canAddOdometer || perms.canAddService) && (
                <div className="mt-5 flex flex-col gap-2 border-t border-line pt-4 sm:flex-row">
                  {perms.canAddOdometer && (
                    <Button variant="primary" size="md" className="sm:flex-1" onClick={() => setOdoOpen(true)}>
                      <Gauge className="h-4 w-4" />
                      Update Odometer
                    </Button>
                  )}
                  {perms.canAddService && (
                    <Button variant="secondary" size="md" className="sm:flex-1" onClick={() => setServiceOpen(true)}>
                      <Wrench className="h-4 w-4" />
                      Catat Servis
                    </Button>
                  )}
                </div>
              )}
              {perms.canAddOdometer && (
                <p className="mt-2.5 text-[11px] leading-relaxed text-muted">
                  Pembaruan odometer dari passport tercatat sebagai <strong className="text-pine-800">Scan QR</strong> dan langsung dievaluasi
                  terhadap target servis. Catat servis untuk mereset jadwal berikutnya secara otomatis.
                </p>
              )}
            </section>

            {/* Gate Check-out / Check-in */}
            <section className="card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
                <div>
                  <h2 className="flex items-center gap-2 text-[15.5px] font-bold text-pine-950">
                    <DoorOpen className="h-4 w-4 text-pine-700" />
                    Log Gerbang (Keluar / Masuk)
                  </h2>
                  <p className="mt-0.5 text-xs text-muted">
                    {vehicle.latestGateLog
                      ? vehicle.latestGateLog.direction === "OUT"
                        ? `Sedang di luar · ${vehicle.latestGateLog.driverName}${vehicle.latestGateLog.destination ? ` (${vehicle.latestGateLog.destination})` : ""}`
                        : `Di pool / kantor · terakhir masuk ${formatRelative(vehicle.latestGateLog.recordedAt)}`
                      : "Belum ada catatan keluar/masuk gerbang"}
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
                <p className="px-5 py-6 text-center text-xs text-muted sm:px-6">
                  Belum ada riwayat pergerakan gerbang untuk kendaraan ini.
                </p>
              ) : (
                <ul className="divide-y divide-[#eef1ec]">
                  {vehicle.gateLogs.slice(0, 6).map((g) => (
                    <li key={g.id} className="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Pill tone={g.direction === "OUT" ? "warning" : "success"} icon={g.direction === "OUT" ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownLeft className="h-3 w-3" />}>
                            {g.direction === "OUT" ? "Keluar" : "Masuk"}
                          </Pill>
                          <span className="text-[13px] font-bold text-pine-950">{g.driverName}</span>
                          {g.destination && <span className="text-xs text-muted">· {g.destination}</span>}
                        </div>
                        <p className="mt-1 text-[11.5px] text-muted">
                          {formatDateTime(g.recordedAt)} · dicatat {g.recordedByName ?? "Petugas"}
                          {g.notes ? ` · ${g.notes}` : ""}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-[13px] font-bold text-pine-950">{formatKm(g.odometer)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Service history */}
            <section className="card overflow-hidden">
              <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
                <div>
                  <h2 className="flex items-center gap-2 text-[15.5px] font-bold text-pine-950">
                    <History className="h-4 w-4 text-pine-700" />
                    Riwayat Servis Terakhir
                  </h2>
                  <p className="mt-0.5 text-xs text-muted">{vehicle.serviceRecords.length} catatan servis tercatat</p>
                </div>
                <Link href={`/vehicles/${vehicle.id}?tab=servis`} className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-pine-700 hover:gap-1.5">
                  Semua <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              {vehicle.serviceRecords.length === 0 ? (
                <p className="px-5 py-7 text-center text-sm text-muted sm:px-6">Belum ada catatan servis untuk kendaraan ini.</p>
              ) : (
                <ul className="divide-y divide-[#eef1ec]">
                  {vehicle.serviceRecords.slice(0, 5).map((s, idx) => (
                    <li key={s.id} className="flex items-start gap-3.5 px-5 py-3.5 sm:px-6">
                      <span className={clsx("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", idx === 0 ? "bg-pine-900 text-lime-accent" : "bg-pine-50 text-pine-700")}>
                        <Wrench className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <p className="text-[13px] font-bold text-pine-950">{formatDate(s.serviceDate, "long")}</p>
                          <Pill tone="neutral">{SERVICE_TYPE_LABELS[s.serviceType]}</Pill>
                          {idx === 0 && <Pill tone="success">Terbaru</Pill>}
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-[12.5px] leading-relaxed text-slate-600">{s.description}</p>
                        <p className="mt-1 text-[11px] text-muted">
                          <span className="font-mono font-semibold text-pine-800">{formatKm(s.odometer)}</span>
                          {s.workshop ? ` · ${s.workshop}` : ""}
                          {s.createdByName ? ` · ${s.createdByName}` : ""}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Right column */}
          <div className="space-y-5">
            {/* PIC */}
            <section className="card p-5">
              <h2 className="text-[15px] font-bold text-pine-950">Penanggung Jawab</h2>
              <div className="mt-3.5 flex items-center gap-3">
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

            {/* Documents */}
            <section className="card overflow-hidden">
              <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
                <div>
                  <h2 className="flex items-center gap-2 text-[15px] font-bold text-pine-950">
                    <FileText className="h-4 w-4 text-pine-700" />
                    Dokumen
                  </h2>
                  <p className="mt-0.5 text-xs text-muted">{vehicle.documents.length} dokumen terdaftar</p>
                </div>
                {perms.canManageDocs && (
                  <Link href={`/vehicles/${vehicle.id}?tab=dokumen`} className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-pine-700 hover:gap-1.5">
                    Kelola <ChevronRight className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>
              {vehicle.documents.length === 0 ? (
                <p className="px-5 py-6 text-center text-xs leading-relaxed text-muted">Belum ada dokumen tercatat untuk kendaraan ini.</p>
              ) : (
                <ul className="divide-y divide-[#eef1ec]">
                  {vehicle.documents.map((d) => (
                    <li key={d.id} className="flex items-center gap-3 px-5 py-3">
                      <span className={clsx("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", d.level === "OVERDUE" ? "bg-rose-50 text-rose-600" : d.level === "DUE_SOON" ? "bg-amber-50 text-amber-600" : "bg-pine-50 text-pine-700")}>
                        <FileText className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12.5px] font-bold text-pine-950">
                          {d.type === "TAX" ? "Pajak Kendaraan" : d.type === "INSURANCE" ? "Asuransi" : d.type === "KIR" ? "Uji Kir" : d.type === "OTHER" ? "Dokumen Lain" : "STNK"}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-muted">
                          s.d. {formatDate(d.expiryDate)} · {daysLabel(d.daysRemaining)}
                        </p>
                      </div>
                      <DocBadge level={d.level} />
                    </li>
                  ))}
                </ul>
              )}
              {perms.canSendReminder && vehicle.documents.some((d) => d.level !== "OK") && (
                <div className="border-t border-line px-5 py-3">
                  <Button variant="ghost" size="sm" className="w-full" onClick={() => setReminderOpen(true)}>
                    <BellRing className="h-3.5 w-3.5" />
                    Kirim Pengingat Dokumen
                  </Button>
                </div>
              )}
            </section>
          </div>
        </div>

        <footer className="mt-8 flex flex-col items-center justify-between gap-3 border-t border-line pt-5 text-[11.5px] text-muted sm:flex-row">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-pine-600" />
            Data live dari database VehiQ · token QR tidak memuat data kendaraan
          </span>
          <span className="inline-flex flex-wrap items-center justify-center gap-3">
            <Link href={`/vehicles/${vehicle.id}`} className="font-bold text-pine-700 hover:underline">
              Halaman kendaraan
            </Link>
            <span className="text-slate-300">·</span>
            <Link href="/dashboard" className="font-bold text-pine-700 hover:underline">
              Dashboard
            </Link>
          </span>
        </footer>
      </main>

      {/* Modals */}
      <GateLogModal
        open={gateOpen}
        onClose={() => setGateOpen(false)}
        vehicleId={vehicle.id}
        plateNumber={vehicle.plateNumber}
        assignedUserName={vehicle.assignedUserName}
        currentOdometer={vehicle.currentOdometer}
        latestGateLog={vehicle.latestGateLog}
        source="QR_SCAN"
        onSaved={refresh}
      />
      <OdometerModal
        open={odoOpen}
        onClose={() => setOdoOpen(false)}
        vehicleId={vehicle.id}
        plateNumber={vehicle.plateNumber}
        currentOdometer={vehicle.currentOdometer}
        nextServiceOdometer={vehicle.nextServiceOdometer}
        source="QR_SCAN"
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
      <IssueModal
        open={issueOpen}
        onClose={() => setIssueOpen(false)}
        vehicleId={vehicle.id}
        plateNumber={vehicle.plateNumber}
        onSaved={refresh}
      />
      <IssueStatusModal
        open={issueTarget !== null}
        onClose={() => setIssueTarget(null)}
        vehicleId={vehicle.id}
        plateNumber={vehicle.plateNumber}
        issue={issueTarget}
        onSaved={refresh}
      />
      <FollowUpModal
        open={followUpModal.open}
        onClose={() => setFollowUpModal({ open: false, item: null })}
        mode={followUpModal.item ? "edit" : "create"}
        vehicleId={vehicle.id}
        vehicleLabel={`${vehicle.plateNumber} · ${vehicle.brand} ${vehicle.model}`}
        users={
          users.length > 0
            ? users
            : [{ id: user.id, name: user.name, email: user.email, role: user.role, title: user.title, branchId: user.branchId, branchName: user.branchName }]
        }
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
        onSaved={() => refresh()}
      />
    </div>
  );
}
