"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import {
  BellRing,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  Clock3,
  Filter,
  Gauge,
  ListChecks,
  RotateCcw,
  Search,
  ShieldAlert,
  Wrench,
  X,
} from "lucide-react";
import { FollowUpModal } from "@/components/actions/FollowUpModal";
import { IssueStatusModal } from "@/components/actions/IssueStatusModal";
import { OdometerModal } from "@/components/actions/OdometerModal";
import { ReminderModal } from "@/components/actions/ReminderModal";
import { ServiceModal } from "@/components/actions/ServiceModal";
import {
  HealthBadge,
  IssueStatusBadge,
  MaintenanceBadge,
  Pill,
  Plate,
  SeverityBadge,
} from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Form";
import { EmptyState, PageHeader, ProgressBar } from "@/components/ui/PageHeader";
import { formatDate, formatDateTime, formatKm, formatNumber } from "@/lib/format";
// (labels are rendered via badge components)
import { canViewAllBranches } from "@/lib/permissions";
import type {
  AlertLevel,
  Branch,
  FollowUpCategory,
  IssueSeverity,
  IssueStatus,
  IssueView,
  SessionUser,
  UserOption,
  VehicleListItem,
  VehiclePermissions,
} from "@/lib/types";

type TabId = "servis" | "masalah";
type HealthFilter = "ALL" | AlertLevel;

const HEALTH_RANK: Record<AlertLevel, number> = { OVERDUE: 0, DUE_SOON: 1, OK: 2, UNKNOWN: 3 };
const HEALTH_LABEL: Record<AlertLevel, string> = {
  OVERDUE: "Overdue",
  DUE_SOON: "Jatuh Tempo Dekat",
  OK: "Aman",
  UNKNOWN: "Belum Diatur",
};
const SEVERITY_ORDER: Record<IssueSeverity, number> = { HIGH: 0, MEDIUM: 1, LOW: 2 };
const ISSUE_STATUS_ORDER: Record<IssueStatus, number> = { OPEN: 0, IN_REVIEW: 1, RESOLVED: 2 };

function kmDeltaLabel(km: number | null): string {
  if (km === null) return "Belum diatur";
  if (km <= 0) return `Lewat ${formatNumber(Math.abs(km))} km`;
  return `Sisa ${formatNumber(km)} km`;
}

function daysDeltaLabel(days: number | null): string {
  if (days === null) return "Belum diatur";
  if (days < 0) return `Lewat ${Math.abs(days)} hari`;
  if (days === 0) return "Jatuh tempo hari ini";
  return `${days} hari lagi`;
}

export function MaintenanceClient({
  user,
  vehicles,
  issues,
  users,
  branches,
  permsByVehicle,
  initialTab,
}: {
  user: SessionUser;
  vehicles: VehicleListItem[];
  issues: IssueView[];
  users: UserOption[];
  branches: Branch[];
  permsByVehicle: Record<number, VehiclePermissions>;
  initialTab: TabId;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<TabId>(initialTab);
  const seesAll = canViewAllBranches(user.role);

  // ---------------- Service schedule state ----------------
  const [svcQuery, setSvcQuery] = useState("");
  const [svcHealth, setSvcHealth] = useState<HealthFilter>("ALL");
  const [svcBranch, setSvcBranch] = useState("ALL");

  // ---------------- Issues state ----------------
  const [issueQuery, setIssueQuery] = useState("");
  const [issueStatus, setIssueStatus] = useState<"ALL" | IssueStatus>("ALL");
  const [issueSeverity, setIssueSeverity] = useState<"ALL" | IssueSeverity>("ALL");
  const [issueBranch, setIssueBranch] = useState("ALL");

  // ---------------- Modals ----------------
  const [activeVehicleId, setActiveVehicleId] = useState<number | null>(null);
  const [modal, setModal] = useState<"odometer" | "service" | "reminder" | "followup" | null>(null);
  const [issueTarget, setIssueTarget] = useState<IssueView | null>(null);

  const activeVehicle = useMemo(
    () => (activeVehicleId === null ? null : vehicles.find((v) => v.id === activeVehicleId) ?? null),
    [activeVehicleId, vehicles],
  );

  function openModal(vehicleId: number, kind: "odometer" | "service" | "reminder" | "followup") {
    setActiveVehicleId(vehicleId);
    setModal(kind);
  }

  function closeModal() {
    setModal(null);
  }

  const refresh = () => router.refresh();

  // ---------------- Service computations ----------------
  const svcCounts = useMemo(() => {
    const base: Record<HealthFilter, number> = { ALL: vehicles.length, OVERDUE: 0, DUE_SOON: 0, OK: 0, UNKNOWN: 0 };
    for (const v of vehicles) base[v.maintenance.level] += 1;
    return base;
  }, [vehicles]);

  const filteredVehicles = useMemo(() => {
    const q = svcQuery.trim().toUpperCase();
    return vehicles
      .filter((v) => {
        if (svcHealth !== "ALL" && v.maintenance.level !== svcHealth) return false;
        if (svcBranch !== "ALL" && String(v.branchId) !== svcBranch) return false;
        if (q) {
          const hay = `${v.plateNumber} ${v.brand} ${v.model} ${v.variant ?? ""} ${v.assignedUserName} ${v.branchName}`.toUpperCase();
          const compact = v.plateNumber.replace(/\s+/g, "").toUpperCase();
          if (!hay.includes(q) && !compact.includes(q.replace(/\s+/g, ""))) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const r = HEALTH_RANK[a.maintenance.level] - HEALTH_RANK[b.maintenance.level];
        if (r !== 0) return r;
        const ak = a.maintenance.kmRemaining ?? Number.MAX_SAFE_INTEGER;
        const bk = b.maintenance.kmRemaining ?? Number.MAX_SAFE_INTEGER;
        if (ak !== bk) return ak - bk;
        return a.plateNumber.localeCompare(b.plateNumber);
      });
  }, [vehicles, svcQuery, svcHealth, svcBranch]);

  const svcFiltersActive = svcQuery.trim() !== "" || svcHealth !== "ALL" || svcBranch !== "ALL";
  function resetSvcFilters() {
    setSvcQuery("");
    setSvcHealth("ALL");
    setSvcBranch("ALL");
  }

  // ---------------- Issue computations ----------------
  const issueCounts = useMemo(() => {
    const base = { total: issues.length, OPEN: 0, IN_REVIEW: 0, RESOLVED: 0, HIGH: 0 };
    for (const i of issues) {
      base[i.status] += 1;
      if (i.severity === "HIGH" && i.status !== "RESOLVED") base.HIGH += 1;
    }
    return base;
  }, [issues]);

  const filteredIssues = useMemo(() => {
    const q = issueQuery.trim().toUpperCase();
    return issues
      .filter((i) => {
        if (issueStatus !== "ALL" && i.status !== issueStatus) return false;
        if (issueSeverity !== "ALL" && i.severity !== issueSeverity) return false;
        if (issueBranch !== "ALL" && String(i.branchId) !== issueBranch) return false;
        if (q) {
          const hay = `${i.title} ${i.description} ${i.plateNumber ?? ""} ${i.brand ?? ""} ${i.model ?? ""} ${i.reportedByName ?? ""} ${i.branchName ?? ""}`.toUpperCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const s = ISSUE_STATUS_ORDER[a.status] - ISSUE_STATUS_ORDER[b.status];
        if (s !== 0) return s;
        const sev = SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];
        if (sev !== 0) return sev;
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [issues, issueQuery, issueStatus, issueSeverity, issueBranch]);

  const issueFiltersActive = issueQuery.trim() !== "" || issueStatus !== "ALL" || issueSeverity !== "ALL" || issueBranch !== "ALL";
  function resetIssueFilters() {
    setIssueQuery("");
    setIssueStatus("ALL");
    setIssueSeverity("ALL");
    setIssueBranch("ALL");
  }

  const activeVehicleLabel = activeVehicle ? `${activeVehicle.plateNumber} · ${activeVehicle.brand} ${activeVehicle.model}` : "";
  const followUpDefaultCategory: FollowUpCategory = activeVehicle
    ? activeVehicle.maintenance.level === "OVERDUE" || activeVehicle.maintenance.level === "DUE_SOON"
      ? "MAINTENANCE"
      : activeVehicle.docLevel === "OVERDUE" || activeVehicle.docLevel === "DUE_SOON"
        ? "DOCUMENT"
        : "ISSUE"
    : "MAINTENANCE";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={
          <>
            <Wrench className="h-3.5 w-3.5" />
            {seesAll ? "Seluruh cabang" : `Cabang ${user.branchName ?? "—"}`}
          </>
        }
        title="Pemeliharaan"
        description="Pantau kepatuhan jadwal servis berdasarkan odometer & tanggal, serta catat servis dan pembaruan kilometer."
      />

      {/* ============================================================ JADWAL SERVIS */}
      <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {(
              [
                { key: "OVERDUE" as HealthFilter, label: "Overdue Servis", icon: CircleAlert, wrap: "bg-rose-50 text-rose-600", value: svcCounts.OVERDUE, accent: "text-rose-600" },
                { key: "DUE_SOON" as HealthFilter, label: "Jatuh Tempo Dekat", icon: Clock3, wrap: "bg-amber-50 text-amber-600", value: svcCounts.DUE_SOON, accent: "text-amber-600" },
                { key: "OK" as HealthFilter, label: "Servis Terjadwal", icon: CheckCircle2, wrap: "bg-emerald-50 text-emerald-600", value: svcCounts.OK, accent: "text-emerald-700" },
                { key: "UNKNOWN" as HealthFilter, label: "Belum Diatur", icon: CalendarClock, wrap: "bg-slate-100 text-slate-500", value: svcCounts.UNKNOWN, accent: "text-slate-600" },
              ]
            ).map((c) => {
              const active = svcHealth === c.key;
              return (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => setSvcHealth(active ? "ALL" : c.key)}
                  aria-pressed={active}
                  className={clsx(
                    "card flex cursor-pointer items-center gap-3.5 p-4 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-pine-200",
                    active && "border-pine-700 ring-2 ring-pine-700/10",
                  )}
                >
                  <span className={clsx("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", c.wrap)}>
                    <c.icon className="h-5 w-5" />
                  </span>
                  <span className="min-w-0">
                    <span className={clsx("block text-[24px] font-extrabold leading-none tracking-[-0.04em]", c.accent)}>{c.value}</span>
                    <span className="mt-1 block truncate text-[12px] font-semibold text-slate-600">{c.label}</span>
                  </span>
                </button>
              );
            })}
          </div>

          <div className="card p-4 sm:p-5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
              <div className="min-w-0 flex-1">
                <label htmlFor="svc-search" className="field-label">
                  Cari kendaraan
                </label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="svc-search"
                    type="search"
                    value={svcQuery}
                    onChange={(e) => setSvcQuery(e.target.value)}
                    placeholder="Nomor polisi, merek/model, pengguna…"
                    className="input-base pl-10 pr-9"
                  />
                  {svcQuery && (
                    <button
                      type="button"
                      onClick={() => setSvcQuery("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-pine-900"
                      aria-label="Hapus pencarian"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 lg:flex lg:items-end">
                <Select
                  label="Status servis"
                  id="svc-health"
                  value={svcHealth}
                  onChange={(e) => setSvcHealth(e.target.value as HealthFilter)}
                  wrapperClassName="min-w-0 lg:w-[170px]"
                >
                  <option value="ALL">Semua status</option>
                  <option value="OVERDUE">Overdue</option>
                  <option value="DUE_SOON">Jatuh Tempo Dekat</option>
                  <option value="OK">Aman</option>
                  <option value="UNKNOWN">Belum Diatur</option>
                </Select>
                {seesAll ? (
                  <Select
                    label="Cabang"
                    id="svc-branch"
                    value={svcBranch}
                    onChange={(e) => setSvcBranch(e.target.value)}
                    wrapperClassName="min-w-0 lg:w-[150px]"
                  >
                    <option value="ALL">Semua cabang</option>
                    {branches.map((b) => (
                      <option key={b.id} value={String(b.id)}>
                        {b.name}
                      </option>
                    ))}
                  </Select>
                ) : (
                  <div className="hidden lg:block lg:w-[150px]" />
                )}
                {svcFiltersActive && (
                  <button
                    type="button"
                    onClick={resetSvcFilters}
                    className="col-span-2 inline-flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold text-pine-700 transition hover:bg-pine-50 lg:col-span-1"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset
                  </button>
                )}
              </div>
            </div>
            <p className="mt-3 flex items-center gap-1.5 text-xs text-muted">
              <Filter className="h-3.5 w-3.5" />
              Menampilkan <span className="font-bold text-pine-900">{filteredVehicles.length}</span> dari {vehicles.length} kendaraan · diurutkan berdasarkan urgensi servis
            </p>
          </div>

          {filteredVehicles.length === 0 ? (
            <div className="card">
              <EmptyState
                icon={<Wrench className="h-6 w-6" />}
                title={vehicles.length === 0 ? "Belum ada kendaraan" : "Tidak ada kendaraan yang cocok"}
                description={
                  vehicles.length === 0
                    ? "Registrasi kendaraan terlebih dahulu untuk mulai memantau jadwal servis."
                    : "Ubah kata kunci atau reset filter untuk melihat seluruh jadwal servis."
                }
                action={
                  <Button variant="secondary" onClick={resetSvcFilters}>
                    <RotateCcw className="h-4 w-4" />
                    Reset filter
                  </Button>
                }
              />
            </div>
          ) : (
            <div className="grid gap-4 xl:grid-cols-2">
              {filteredVehicles.map((v) => {
                const perms = permsByVehicle[v.id];
                const m = v.maintenance;
                const pct = Math.round((m.progress ?? 0) * 100);
                const borderTone =
                  m.level === "OVERDUE" ? "border-l-rose-500" : m.level === "DUE_SOON" ? "border-l-amber-400" : m.level === "OK" ? "border-l-pine-600" : "border-l-slate-300";
                return (
                  <article key={v.id} className={clsx("card overflow-hidden border-l-4 p-5", borderTone)}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Plate value={v.plateNumber} size="md" />
                          <MaintenanceBadge level={m.level} />
                          {v.openIssues > 0 && (
                            <Pill tone="danger">
                              <ShieldAlert className="h-3 w-3" />
                              {v.openIssues} masalah
                            </Pill>
                          )}
                        </div>
                        <Link href={`/vehicles/${v.id}`} className="mt-2 block truncate text-[15.5px] font-bold text-pine-950 hover:text-pine-700">
                          {v.brand} {v.model}
                        </Link>
                        <p className="mt-0.5 truncate text-xs text-muted">
                          {v.branchName} · {v.assignedUserName}
                          {v.variant ? ` · ${v.variant}` : ""}
                        </p>
                      </div>
                      <HealthBadge level={v.health.level} className="hidden sm:inline-flex" />
                    </div>

                    {/* Odometer & target */}
                    <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                      <div className="rounded-xl bg-[#f8faf7] px-3.5 py-3">
                        <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-muted">Odometer</p>
                        <p className="mt-1 font-mono text-[19px] font-semibold leading-none text-pine-950">{formatNumber(v.currentOdometer)}</p>
                        <p className="mt-1 text-[10.5px] text-muted">km saat ini</p>
                      </div>
                      <div className="rounded-xl bg-[#f8faf7] px-3.5 py-3">
                        <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-muted">Target servis</p>
                        <p className="mt-1 font-mono text-[19px] font-semibold leading-none text-pine-950">
                          {v.nextServiceOdometer !== null ? formatNumber(v.nextServiceOdometer) : "—"}
                        </p>
                        <p className="mt-1 text-[10.5px] text-muted">km</p>
                      </div>
                      <div className="col-span-2 rounded-xl bg-[#f8faf7] px-3.5 py-3 sm:col-span-1">
                        <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-muted">Jatuh tempo</p>
                        <p className="mt-1 text-[15px] font-bold leading-tight text-pine-950">
                          {v.nextServiceDate ? formatDate(v.nextServiceDate) : "—"}
                        </p>
                        <p className={clsx("mt-0.5 text-[10.5px] font-semibold", m.level === "OVERDUE" ? "text-rose-600" : "text-muted")}>
                          {daysDeltaLabel(m.daysRemaining)}
                        </p>
                      </div>
                    </div>

                    {/* Progress */}
                    <div className="mt-4">
                      <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                        <span className={clsx("font-bold", m.level === "OVERDUE" ? "text-rose-600" : m.level === "DUE_SOON" ? "text-amber-700" : "text-pine-900")}>
                          {m.reason}
                        </span>
                        <span className="shrink-0 font-mono text-[11px] font-semibold text-muted">
                          {kmDeltaLabel(m.kmRemaining)} · {pct}%
                        </span>
                      </div>
                      <ProgressBar value={m.progress ?? 0} level={m.level} className="h-2.5" />
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[11px] text-muted">
                        <span>
                          Servis terakhir:{" "}
                          <span className="font-semibold text-slate-600">
                            {v.lastServiceDate ? `${formatDate(v.lastServiceDate)}${v.lastServiceOdometer !== null ? ` (${formatKm(v.lastServiceOdometer)})` : ""}` : "belum ada catatan"}
                          </span>
                        </span>
                        <span>
                          Interval {formatNumber(v.serviceIntervalKm)} km / {v.serviceIntervalMonths} bln
                        </span>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
                      {perms?.canAddOdometer && (
                        <Button variant="primary" size="sm" onClick={() => openModal(v.id, "odometer")}>
                          <Gauge className="h-3.5 w-3.5" />
                          Update Odometer
                        </Button>
                      )}
                      {perms?.canAddService && (
                        <Button variant="secondary" size="sm" onClick={() => openModal(v.id, "service")}>
                          <Wrench className="h-3.5 w-3.5" />
                          Catat Servis
                        </Button>
                      )}
                      {perms?.canSendReminder && (
                        <Button variant="ghost" size="sm" onClick={() => openModal(v.id, "reminder")}>
                          <BellRing className="h-3.5 w-3.5" />
                          Ingatkan
                        </Button>
                      )}
                      {!perms?.canAddOdometer && !perms?.canAddService && (
                        <span className="text-[11.5px] text-muted">Hanya dapat melihat jadwal servis.</span>
                      )}
                      <Link
                        href={`/vehicles/${v.id}?tab=servis`}
                        className="ml-auto inline-flex items-center gap-1 text-xs font-bold text-pine-700 transition hover:gap-1.5"
                      >
                        Detail
                        <ChevronRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>

      {/* ============================================================ MODALS */}
      {activeVehicle && (
        <>
          <OdometerModal
            open={modal === "odometer"}
            onClose={closeModal}
            vehicleId={activeVehicle.id}
            plateNumber={activeVehicle.plateNumber}
            currentOdometer={activeVehicle.currentOdometer}
            nextServiceOdometer={activeVehicle.nextServiceOdometer}
            onSaved={refresh}
          />
          <ServiceModal
            open={modal === "service"}
            onClose={closeModal}
            vehicleId={activeVehicle.id}
            plateNumber={activeVehicle.plateNumber}
            currentOdometer={activeVehicle.currentOdometer}
            serviceIntervalKm={activeVehicle.serviceIntervalKm}
            serviceIntervalMonths={activeVehicle.serviceIntervalMonths}
            lastServiceDate={activeVehicle.lastServiceDate}
            onSaved={refresh}
          />
          <ReminderModal
            open={modal === "reminder"}
            onClose={closeModal}
            vehicleId={activeVehicle.id}
            plateNumber={activeVehicle.plateNumber}
            defaultCategory={followUpDefaultCategory}
            onSaved={refresh}
          />
          <FollowUpModal
            open={modal === "followup"}
            onClose={closeModal}
            mode="create"
            vehicleId={activeVehicle.id}
            vehicleLabel={activeVehicleLabel}
            users={users}
            defaultCategory={followUpDefaultCategory}
            defaultTitle={
              activeVehicle.maintenance.level === "OVERDUE"
                ? `Tindak lanjuti servis ${activeVehicle.plateNumber}`
                : `Tindak lanjuti ${activeVehicle.plateNumber}`
            }
            onSaved={refresh}
          />
        </>
      )}
      <IssueStatusModal
        open={issueTarget !== null}
        onClose={() => setIssueTarget(null)}
        vehicleId={issueTarget?.vehicleId ?? 0}
        plateNumber={issueTarget?.plateNumber ?? ""}
        issue={issueTarget}
        onSaved={refresh}
      />
    </div>
  );
}
