"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import {
  CarFront,
  ChevronRight,
  Filter,
  Plus,
  QrCode,
  RotateCcw,
  ScanLine,
  Search,
  X,
} from "lucide-react";
import { Avatar, HealthBadge, OwnershipBadge, Plate } from "@/components/ui/Badge";
import { LinkButton } from "@/components/ui/LinkButton";
import { EmptyState } from "@/components/ui/PageHeader";
import { ProgressBar } from "@/components/ui/PageHeader";
import { Select } from "@/components/ui/Form";
import { formatNumber } from "@/lib/format";
import { VEHICLE_TYPE_LABELS } from "@/lib/labels";
import { canCreateVehicle, canViewAllBranches } from "@/lib/permissions";
import type { Branch, HealthLevel, OwnershipType, SessionUser, VehicleListItem } from "@/lib/types";

const HEALTH_FILTERS: { value: "ALL" | HealthLevel; label: string; accent: string }[] = [
  { value: "ALL", label: "Semua", accent: "text-pine-900" },
  { value: "OVERDUE", label: "Overdue", accent: "text-rose-600" },
  { value: "DUE_SOON", label: "Jatuh Tempo Dekat", accent: "text-amber-600" },
  { value: "OK", label: "Aman", accent: "text-emerald-600" },
  { value: "INACTIVE", label: "Nonaktif", accent: "text-slate-500" },
];

export function VehiclesClient({
  user,
  vehicles,
  branches,
  initialQuery,
  initialHealth,
  initialOwnership,
  initialBranch,
}: {
  user: SessionUser;
  vehicles: VehicleListItem[];
  branches: Branch[];
  initialQuery: string;
  initialHealth: string;
  initialOwnership: string;
  initialBranch: string;
}) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [health, setHealth] = useState<"ALL" | HealthLevel>(
    ["OVERDUE", "DUE_SOON", "OK", "INACTIVE"].includes(initialHealth) ? (initialHealth as HealthLevel) : "ALL",
  );
  const [ownership, setOwnership] = useState<"ALL" | OwnershipType>(
    initialOwnership === "PERSONAL" || initialOwnership === "OPERATIONAL" || initialOwnership === "LOGISTIC"
      ? initialOwnership
      : "ALL",
  );
  const [branch, setBranch] = useState(initialBranch !== "ALL" && branches.some((b) => String(b.id) === initialBranch) ? initialBranch : "ALL");

  const counts = useMemo(
    () => ({
      ALL: vehicles.length,
      OVERDUE: vehicles.filter((v) => v.health.level === "OVERDUE").length,
      DUE_SOON: vehicles.filter((v) => v.health.level === "DUE_SOON").length,
      OK: vehicles.filter((v) => v.health.level === "OK").length,
      INACTIVE: vehicles.filter((v) => v.health.level === "INACTIVE").length,
    }),
    [vehicles],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toUpperCase();
    const qCompact = q.replace(/\s+/g, "");
    return vehicles.filter((v) => {
      if (health !== "ALL" && v.health.level !== health) return false;
      if (ownership !== "ALL" && v.ownershipType !== ownership) return false;
      if (branch !== "ALL" && String(v.branchId) !== branch) return false;
      if (q) {
        const haystack = `${v.plateNumber} ${v.brand} ${v.model} ${v.variant ?? ""} ${v.assignedUserName} ${v.branchName} ${v.branchCode} ${VEHICLE_TYPE_LABELS[v.vehicleType]}`.toUpperCase();
        const plateCompact = v.plateNumber.replace(/\s+/g, "").toUpperCase();
        if (!haystack.includes(q) && !(qCompact.length > 0 && plateCompact.includes(qCompact))) return false;
      }
      return true;
    });
  }, [vehicles, query, health, ownership, branch]);

  const filtersActive = query.trim() !== "" || health !== "ALL" || ownership !== "ALL" || branch !== "ALL";

  function resetFilters() {
    setQuery("");
    setHealth("ALL");
    setOwnership("ALL");
    setBranch("ALL");
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-pine-600">
            <CarFront className="h-3.5 w-3.5" />
            {canViewAllBranches(user.role) ? "Seluruh cabang" : `Cabang ${user.branchName ?? "—"}`}
          </div>
          <h1 className="text-[26px] font-extrabold leading-[1.12] tracking-[-0.035em] text-pine-950 sm:text-[32px]">
            Kendaraan
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
            Daftar kendaraan operasional dan pribadi beserta status servis, dokumen, dan kesehatan armada.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <LinkButton href="/scan" variant="secondary" size="md">
            <ScanLine className="h-4 w-4" />
            Scan QR
          </LinkButton>
          {canCreateVehicle(user) && (
            <LinkButton href="/vehicles/new" variant="primary" size="md">
              <Plus className="h-4 w-4" />
              Registrasi Kendaraan
            </LinkButton>
          )}
        </div>
      </div>

      {/* Health summary tiles */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
        {HEALTH_FILTERS.map((f) => {
          const active = health === f.value;
          return (
            <button
              key={f.value}
              type="button"
              onClick={() => setHealth(f.value)}
              aria-pressed={active}
              className={clsx(
                "group cursor-pointer rounded-2xl border px-4 py-3.5 text-left transition-all duration-150",
                active
                  ? "border-pine-700 bg-pine-950 text-white shadow-[0_18px_36px_-22px_rgba(14,42,43,0.8)]"
                  : "border-line bg-white hover:-translate-y-0.5 hover:border-pine-200 hover:shadow-[0_16px_32px_-24px_rgba(14,42,43,0.35)]",
              )}
            >
              <span className={clsx("block text-[11px] font-bold uppercase tracking-[0.1em]", active ? "text-lime-accent" : "text-muted")}>
                {f.label}
              </span>
              <span className={clsx("mt-1.5 flex items-end justify-between gap-2")}>
                <span className={clsx("text-[26px] font-extrabold leading-none tracking-[-0.04em]", active ? "text-white" : f.accent)}>
                  {counts[f.value]}
                </span>
                <span className={clsx("text-[11px] font-medium", active ? "text-white/50" : "text-muted")}>
                  {vehicles.length > 0 ? `${Math.round((counts[f.value] / vehicles.length) * 100)}%` : "0%"}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Filter bar */}
      <div className="card p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
          <div className="min-w-0 flex-1">
            <label htmlFor="vehicle-search" className="field-label">
              Cari kendaraan
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="vehicle-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Nomor polisi, merek/model, pengguna, atau cabang…"
                className="input-base pl-10 pr-9"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-pine-900"
                  aria-label="Hapus pencarian"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:flex lg:items-end">
            <Select
              label="Kepemilikan"
              id="filter-ownership"
              value={ownership}
              onChange={(e) => setOwnership(e.target.value as "ALL" | OwnershipType)}
              wrapperClassName="min-w-0 lg:w-[150px]"
            >
              <option value="ALL">Semua kategori</option>
              <option value="OPERATIONAL">Operasional</option>
              <option value="LOGISTIC">Logistik</option>
              <option value="PERSONAL">Pribadi</option>
            </Select>
            <Select
              label="Status kesehatan"
              id="filter-health"
              value={health}
              onChange={(e) => setHealth(e.target.value as "ALL" | HealthLevel)}
              wrapperClassName="min-w-0 lg:w-[170px]"
            >
              <option value="ALL">Semua status</option>
              <option value="OVERDUE">Overdue</option>
              <option value="DUE_SOON">Jatuh Tempo Dekat</option>
              <option value="OK">Aman</option>
              <option value="INACTIVE">Nonaktif</option>
            </Select>
            {canViewAllBranches(user.role) ? (
              <Select
                label="Cabang"
                id="filter-branch"
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                wrapperClassName="col-span-2 min-w-0 sm:col-span-1 lg:w-[150px]"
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
            {filtersActive && (
              <button
                type="button"
                onClick={resetFilters}
                className="col-span-2 inline-flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold text-pine-700 transition hover:bg-pine-50 sm:col-span-1"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset filter
              </button>
            )}
          </div>
        </div>
        <p className="mt-3 flex items-center gap-1.5 text-xs text-muted">
          <Filter className="h-3.5 w-3.5" />
          Menampilkan <span className="font-bold text-pine-900">{filtered.length}</span> dari {vehicles.length} kendaraan
          {health !== "ALL" ? ` · status ${HEALTH_FILTERS.find((f) => f.value === health)?.label}` : ""}
        </p>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<CarFront className="h-6 w-6" />}
            title={vehicles.length === 0 ? "Belum ada kendaraan" : "Tidak ada kendaraan yang cocok"}
            description={
              vehicles.length === 0
                ? "Registrasi kendaraan pertama untuk menerbitkan QR Vehicle Passport dan mulai memantau servis serta dokumen."
                : "Coba ubah kata kunci pencarian atau reset filter untuk melihat seluruh kendaraan dalam cakupan Anda."
            }
            action={
              vehicles.length === 0 && canCreateVehicle(user) ? (
                <LinkButton href="/vehicles/new" variant="primary">
                  <Plus className="h-4 w-4" />
                  Registrasi Kendaraan
                </LinkButton>
              ) : (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[#d5ded6] bg-white px-4 text-sm font-semibold text-pine-900 transition hover:border-pine-300 hover:bg-pine-50"
                >
                  <RotateCcw className="h-4 w-4" />
                  Reset filter
                </button>
              )
            }
          />
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="card hidden overflow-hidden lg:block">
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Kendaraan</th>
                    <th>Kategori &amp; Cabang</th>
                    <th>Pengguna</th>
                    <th>Odometer &amp; Servis</th>
                    <th>Status Kesehatan</th>
                    <th aria-label="Aksi" />
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((v) => (
                    <tr key={v.id} className="cursor-pointer" onClick={() => router.push(`/vehicles/${v.id}`)}>
                      <td>
                        <div className="flex items-center gap-3">
                          <Plate value={v.plateNumber} size="md" />
                          <div className="min-w-0">
                            <Link
                              href={`/vehicles/${v.id}`}
                              onClick={(e) => e.stopPropagation()}
                              className="block truncate text-[13.5px] font-bold text-pine-950 hover:text-pine-700"
                            >
                              {v.brand} {v.model}
                            </Link>
                            <p className="mt-0.5 truncate text-[11.5px] text-muted">
                              {v.variant ? `${v.variant} · ` : ""}
                              {v.year ? `${v.year} · ` : ""}{VEHICLE_TYPE_LABELS[v.vehicleType]}
                              {v.color ? ` · ${v.color}` : ""}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td>
                        <OwnershipBadge type={v.ownershipType} />
                        <p className="mt-1.5 text-xs font-medium text-slate-600">{v.branchName}</p>
                      </td>
                      <td>
                        <div className="flex items-center gap-2.5">
                          <Avatar name={v.assignedUserName} size="sm" />
                          <div className="min-w-0">
                            <p className="max-w-[150px] truncate text-[13px] font-semibold text-pine-950">{v.assignedUserName}</p>
                            <p className="max-w-[150px] truncate text-[11px] text-muted">{v.assignedUserPhone ?? v.assignedUserEmail ?? "—"}</p>
                          </div>
                        </div>
                      </td>
                      <td className="min-w-[190px]">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-mono text-[13px] font-semibold text-pine-950">{formatNumber(v.currentOdometer)} km</span>
                          <span className="text-[10.5px] font-medium text-muted">
                            {v.maintenance.kmRemaining !== null
                              ? v.maintenance.kmRemaining <= 0
                                ? `lewat ${formatNumber(Math.abs(v.maintenance.kmRemaining))} km`
                                : `sisa ${formatNumber(v.maintenance.kmRemaining)} km`
                              : "belum diatur"}
                          </span>
                        </div>
                        <ProgressBar value={v.maintenance.progress ?? 0} level={v.maintenance.level} className="mt-1.5 h-1.5" />
                        <p className="mt-1.5 text-[11px] text-muted">{v.maintenance.reason}</p>
                      </td>
                      <td>
                        <HealthBadge level={v.health.level} />
                        <p className="mt-1.5 max-w-[180px] text-[11px] leading-snug text-muted">{v.health.summary}</p>
                      </td>
                      <td className="text-right">
                        <div className="inline-flex items-center gap-1">
                          <Link
                            href={`/vehicles/${v.id}/qr`}
                            onClick={(e) => e.stopPropagation()}
                            title={`Kartu QR ${v.plateNumber}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-pine-700 transition hover:bg-pine-50 hover:text-pine-950"
                          >
                            <QrCode className="h-4 w-4" />
                          </Link>
                          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-300">
                            <ChevronRight className="h-4 w-4" />
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile / tablet cards */}
          <div className="grid gap-3 sm:grid-cols-2 lg:hidden">
            {filtered.map((v) => (
              <Link
                key={v.id}
                href={`/vehicles/${v.id}`}
                className="card group block p-4 transition hover:border-pine-200 hover:shadow-[0_18px_36px_-24px_rgba(14,42,43,0.4)]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Plate value={v.plateNumber} size="md" />
                    <p className="mt-2 truncate text-sm font-bold text-pine-950">
                      {v.brand} {v.model}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-muted">
                      {v.year} · {VEHICLE_TYPE_LABELS[v.vehicleType]} · {v.branchName}
                    </p>
                  </div>
                  <HealthBadge level={v.health.level} />
                </div>

                <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
                  <OwnershipBadge type={v.ownershipType} />
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600 ring-1 ring-inset ring-slate-200/80">
                    <Avatar name={v.assignedUserName} size="xs" className="h-4 w-4 text-[7px]" />
                    {v.assignedUserName}
                  </span>
                </div>

                <div className="mt-3 border-t border-line pt-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-mono text-[13px] font-semibold text-pine-950">{formatNumber(v.currentOdometer)} km</span>
                    <span className="text-[11px] text-muted">{v.maintenance.reason}</span>
                  </div>
                  <ProgressBar value={v.maintenance.progress ?? 0} level={v.maintenance.level} className="mt-2 h-1.5" />
                </div>
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
