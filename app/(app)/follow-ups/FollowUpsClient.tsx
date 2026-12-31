"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import {
  BellRing,
  CalendarClock,
  CheckCheck,
  CheckCircle2,
  CircleAlert,
  Clock3,
  Filter,
  ListChecks,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  UserRound,
  X,
} from "lucide-react";
import { FollowUpModal } from "@/components/actions/FollowUpModal";
import { Avatar, FollowUpStatusBadge, Pill, Plate } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Form";
import { EmptyState, PageHeader } from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { apiRequest, errorMessage } from "@/lib/client";
import { formatDate, formatRelative, todayStr } from "@/lib/format";
import { FOLLOWUP_CATEGORY_LABELS } from "@/lib/labels";
import { canViewAllBranches } from "@/lib/permissions";
import type {
  Branch,
  FollowUpCategory,
  FollowUpStatus,
  FollowUpView,
  SessionUser,
  UserOption,
  VehicleListItem,
} from "@/lib/types";

type TabKey = "active" | "OPEN" | "IN_PROGRESS" | "DONE" | "ALL";

const TABS: { key: TabKey; label: string }[] = [
  { key: "active", label: "Aktif" },
  { key: "OPEN", label: "Terbuka" },
  { key: "IN_PROGRESS", label: "Dikerjakan" },
  { key: "DONE", label: "Selesai" },
  { key: "ALL", label: "Semua" },
];

const CATEGORIES: FollowUpCategory[] = ["MAINTENANCE", "DOCUMENT", "ISSUE"];

const CATEGORY_TONE: Record<FollowUpCategory, "info" | "warning" | "violet"> = {
  MAINTENANCE: "info",
  DOCUMENT: "warning",
  ISSUE: "violet",
};

export function FollowUpsClient({
  user,
  followUps,
  vehicles,
  users,
  branches,
  editableByVehicle,
  canCreate,
}: {
  user: SessionUser;
  followUps: FollowUpView[];
  vehicles: VehicleListItem[];
  users: UserOption[];
  branches: Branch[];
  editableByVehicle: Record<number, boolean>;
  canCreate: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const today = todayStr();
  const seesAll = canViewAllBranches(user.role);
  const canAny = canCreate && vehicles.length > 0;

  const [tab, setTab] = useState<TabKey>("active");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"ALL" | FollowUpCategory>("ALL");
  const [branch, setBranch] = useState("ALL");
  const [modal, setModal] = useState<{ open: boolean; item: FollowUpView | null }>({ open: false, item: null });
  const [markingId, setMarkingId] = useState<number | null>(null);

  const counts = useMemo(() => {
    let active = 0;
    let open = 0;
    let inProgress = 0;
    let done = 0;
    let overdue = 0;
    for (const f of followUps) {
      if (f.status !== "DONE") active += 1;
      if (f.status === "OPEN") open += 1;
      if (f.status === "IN_PROGRESS") inProgress += 1;
      if (f.status === "DONE") done += 1;
      if (f.status !== "DONE" && f.dueDate !== null && f.dueDate < today) overdue += 1;
    }
    return { active, open, inProgress, done, overdue, all: followUps.length };
  }, [followUps, today]);

  const filtered = useMemo(() => {
    const q = query.trim().toUpperCase();
    const list = followUps.filter((f) => {
      if (tab === "active" && f.status === "DONE") return false;
      if (tab !== "active" && tab !== "ALL" && f.status !== tab) return false;
      if (category !== "ALL" && f.category !== category) return false;
      if (branch !== "ALL" && String(f.branchId) !== branch) return false;
      if (q) {
        const hay = `${f.title} ${f.notes ?? ""} ${f.plateNumber ?? ""} ${f.brand ?? ""} ${f.model ?? ""} ${f.picName ?? ""} ${f.branchName ?? ""}`.toUpperCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    // Open → In progress → Done, then due date asc (no due date last), overdue first within active.
    const rank: Record<FollowUpStatus, number> = { OPEN: 0, IN_PROGRESS: 1, DONE: 2 };
    return list.sort((a, b) => {
      if (tab === "DONE" || tab === "ALL") {
        const r = rank[a.status] - rank[b.status];
        if (r !== 0) return r;
      }
      const aDue = a.dueDate ?? "9999-12-31";
      const bDue = b.dueDate ?? "9999-12-31";
      if (aDue !== bDue) return aDue.localeCompare(bDue);
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [followUps, tab, query, category, branch]);

  const filtersActive = query.trim() !== "" || category !== "ALL" || branch !== "ALL";
  function resetFilters() {
    setQuery("");
    setCategory("ALL");
    setBranch("ALL");
  }

  async function markDone(f: FollowUpView) {
    if (markingId !== null) return;
    setMarkingId(f.id);
    try {
      await apiRequest(`/api/follow-ups/${f.id}`, {
        method: "PATCH",
        body: {
          category: f.category,
          title: f.title,
          notes: f.notes,
          picUserId: f.picUserId,
          dueDate: f.dueDate,
          status: "DONE",
        },
      });
      toast.success("Tindak lanjut selesai", `"${f.title}" ditandai selesai untuk ${f.plateNumber ?? "kendaraan"}.`);
      router.refresh();
    } catch (error) {
      toast.error("Gagal memperbarui tindak lanjut", errorMessage(error));
    } finally {
      setMarkingId(null);
    }
  }

  const vehicleOptions = useMemo(
    () =>
      vehicles.map((v) => ({
        id: v.id,
        plateNumber: v.plateNumber,
        brand: v.brand,
        model: v.model,
        branchName: v.branchName,
      })),
    [vehicles],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={
          <>
            <ListChecks className="h-3.5 w-3.5" />
            {seesAll ? "Seluruh cabang" : `Cabang ${user.branchName ?? "—"}`}
          </>
        }
        title="Tindak Lanjut"
        description="Tugas perbaikan, pembaruan dokumen, dan penanganan masalah beserta PIC dan tenggat waktunya. Tim menerima notifikasi in-app saat tugas dibuat atau diperbarui."
        actions={
          canAny ? (
            <Button variant="primary" size="md" onClick={() => setModal({ open: true, item: null })}>
              <Plus className="h-4 w-4" />
              Buat Tindak Lanjut
            </Button>
          ) : undefined
        }
      />

      {/* Summary tiles */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Aktif", value: counts.active, icon: ListChecks, wrap: "bg-sky-50 text-sky-600", accent: "text-pine-950", sub: `${counts.open} terbuka · ${counts.inProgress} dikerjakan` },
          { label: "Terlambat", value: counts.overdue, icon: CircleAlert, wrap: "bg-rose-50 text-rose-600", accent: counts.overdue > 0 ? "text-rose-600" : "text-pine-950", sub: "Melewati tenggat & belum selesai" },
          { label: "Selesai", value: counts.done, icon: CheckCircle2, wrap: "bg-emerald-50 text-emerald-600", accent: "text-emerald-700", sub: "Tugas yang sudah dituntaskan" },
          { label: "Total", value: counts.all, icon: CalendarClock, wrap: "bg-pine-50 text-pine-800", accent: "text-pine-950", sub: "Seluruh tindak lanjut dalam cakupan" },
        ].map((c) => (
          <div key={c.label} className="card flex items-center gap-3.5 p-4">
            <span className={clsx("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", c.wrap)}>
              <c.icon className="h-5 w-5" />
            </span>
            <span className="min-w-0">
              <span className={clsx("block text-[24px] font-extrabold leading-none tracking-[-0.04em]", c.accent)}>{c.value}</span>
              <span className="mt-1 block truncate text-[12px] font-semibold text-slate-600">{c.label}</span>
              <span className="mt-0.5 hidden truncate text-[10.5px] text-muted xl:block">{c.sub}</span>
            </span>
          </div>
        ))}
      </div>

      {/* Tabs + filters */}
      <div className="space-y-3">
        <div className="flex gap-1 overflow-x-auto rounded-2xl border border-line bg-white p-1.5" role="tablist" aria-label="Filter status tindak lanjut">
          {TABS.map((t) => {
            const active = tab === t.key;
            const count =
              t.key === "active" ? counts.active : t.key === "OPEN" ? counts.open : t.key === "IN_PROGRESS" ? counts.inProgress : t.key === "DONE" ? counts.done : counts.all;
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t.key)}
                className={clsx(
                  "inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-[13px] font-bold transition",
                  active ? "bg-pine-950 text-white shadow-[0_10px_20px_-14px_rgba(14,42,43,0.9)]" : "text-slate-600 hover:bg-pine-50 hover:text-pine-900",
                )}
              >
                {t.label}
                <span
                  className={clsx(
                    "flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-bold",
                    active ? "bg-white/15 text-lime-accent" : "bg-slate-100 text-slate-500",
                  )}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="card p-4 sm:p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
            <div className="min-w-0 flex-1">
              <label htmlFor="fu-search" className="field-label">
                Cari tindak lanjut
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="fu-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Judul, catatan, nomor polisi, PIC…"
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
                label="Kategori"
                id="fu-filter-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as "ALL" | FollowUpCategory)}
                wrapperClassName="min-w-0 lg:w-[165px]"
              >
                <option value="ALL">Semua kategori</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {FOLLOWUP_CATEGORY_LABELS[c]}
                  </option>
                ))}
              </Select>
              {seesAll ? (
                <Select
                  label="Cabang"
                  id="fu-filter-branch"
                  value={branch}
                  onChange={(e) => setBranch(e.target.value)}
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
              {filtersActive && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="col-span-2 inline-flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold text-pine-700 transition hover:bg-pine-50 sm:col-span-1"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </button>
              )}
            </div>
          </div>
          <p className="mt-3 flex items-center gap-1.5 text-xs text-muted">
            <Filter className="h-3.5 w-3.5" />
            Menampilkan <span className="font-bold text-pine-900">{filtered.length}</span> dari {followUps.length} tindak lanjut
          </p>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<ListChecks className="h-6 w-6" />}
            title={
              followUps.length === 0
                ? "Belum ada tindak lanjut"
                : tab === "active" && counts.active === 0
                  ? "Semua tindak lanjut sudah selesai"
                  : "Tidak ada tindak lanjut yang cocok"
            }
            description={
              followUps.length === 0
                ? canCreate
                  ? "Buat tindak lanjut untuk menugaskan PIC dan tenggat atas temuan servis, dokumen, atau masalah kendaraan."
                  : "Tindak lanjut yang dibuat oleh admin cabang atau manajemen akan tampil di sini."
                : tab === "active" && counts.active === 0
                  ? "Tidak ada tugas aktif dalam cakupan Anda. Lihat tab Selesai untuk riwayat tugas yang sudah dituntaskan."
                  : "Ubah tab, kata kunci, atau filter untuk melihat tugas lainnya."
            }
            action={
              followUps.length === 0 && canAny ? (
                <Button variant="primary" onClick={() => setModal({ open: true, item: null })}>
                  <Plus className="h-4 w-4" />
                  Buat Tindak Lanjut
                </Button>
              ) : filtersActive ? (
                <Button variant="secondary" onClick={resetFilters}>
                  <RotateCcw className="h-4 w-4" />
                  Reset filter
                </Button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((f) => {
            const overdue = f.status !== "DONE" && f.dueDate !== null && f.dueDate < today;
            const dueSoon = f.status !== "DONE" && f.dueDate !== null && !overdue && f.dueDate <= addDaysLocal(today, 3);
            const canEdit = editableByVehicle[f.vehicleId] ?? false;
            const mine = f.picUserId === user.id;
            return (
              <article
                key={f.id}
                className={clsx(
                  "card border-l-4 p-5",
                  f.status === "DONE"
                    ? "border-l-emerald-500 bg-[#fcfdfb]"
                    : overdue
                      ? "border-l-rose-500"
                      : f.status === "OPEN"
                        ? "border-l-amber-400"
                        : "border-l-sky-500",
                )}
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <FollowUpStatusBadge status={f.status} />
                      <Pill tone={CATEGORY_TONE[f.category]}>{FOLLOWUP_CATEGORY_LABELS[f.category]}</Pill>
                      {mine && f.status !== "DONE" && <Pill tone="info">Ditugaskan ke Anda</Pill>}
                      {overdue && (
                        <Pill tone="danger" dot>
                          Terlambat {-daysBetween(today, f.dueDate as string)} hari
                        </Pill>
                      )}
                      {dueSoon && <Pill tone="warning" dot>Tenggat dekat</Pill>}
                    </div>

                    <h3 className={clsx("mt-2.5 text-[15.5px] font-bold leading-snug", f.status === "DONE" ? "text-slate-500 line-through" : "text-pine-950")}>
                      {f.title}
                    </h3>
                    {f.notes && <p className="mt-1 whitespace-pre-line text-[13px] leading-relaxed text-slate-600">{f.notes}</p>}

                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[12px] text-muted">
                      {f.plateNumber && (
                        <Link href={`/vehicles/${f.vehicleId}`} className="inline-flex items-center gap-2 font-semibold text-pine-800 hover:text-pine-600">
                          <Plate value={f.plateNumber} size="sm" />
                          <span>
                            {f.brand} {f.model}
                          </span>
                        </Link>
                      )}
                      {f.branchName && <span>{f.branchName}</span>}
                      {f.dueDate && (
                        <span className={clsx("inline-flex items-center gap-1.5", overdue ? "font-bold text-rose-600" : "font-medium")}>
                          <CalendarClock className="h-3.5 w-3.5" />
                          Tenggat {formatDate(f.dueDate, "long")}
                        </span>
                      )}
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-line pt-3 text-[11.5px] text-muted">
                      <span className="inline-flex items-center gap-1.5">
                        {f.picName ? (
                          <>
                            <Avatar name={f.picName} size="xs" />
                            PIC: <span className="font-semibold text-pine-900">{f.picName}</span>
                          </>
                        ) : (
                          <>
                            <UserRound className="h-3.5 w-3.5" />
                            PIC: <span className="font-semibold text-amber-700">belum ditentukan</span>
                          </>
                        )}
                      </span>
                      <span>
                        Dibuat {f.createdByName ?? "Sistem"} · {formatRelative(f.createdAt)}
                      </span>
                      {f.updatedByName && f.updatedAt !== f.createdAt && (
                        <span>
                          Diperbarui {f.updatedByName} · {formatRelative(f.updatedAt)}
                        </span>
                      )}
                    </div>
                  </div>

                  {canEdit && (
                    <div className="flex shrink-0 flex-wrap items-center gap-2 lg:flex-col lg:items-stretch">
                      {f.status !== "DONE" && (
                        <Button variant="primary" size="sm" loading={markingId === f.id} disabled={markingId !== null && markingId !== f.id} onClick={() => markDone(f)}>
                          <CheckCheck className="h-3.5 w-3.5" />
                          Tandai Selesai
                        </Button>
                      )}
                      <Button variant="secondary" size="sm" onClick={() => setModal({ open: true, item: f })}>
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {!canCreate && followUps.length > 0 && (
        <p className="flex items-start gap-2 rounded-2xl border border-dashed border-[#cfdad2] bg-white/70 px-4 py-3.5 text-xs leading-relaxed text-muted">
          <BellRing className="mt-0.5 h-3.5 w-3.5 shrink-0 text-pine-600" />
          Security Gate dapat melihat daftar tindak lanjut sebagai informasi, namun pembuatan dan pembaruan tugas dilakukan oleh Branch Administrator, Management, atau Administrator.
        </p>
      )}

      <FollowUpModal
        open={modal.open}
        onClose={() => setModal({ open: false, item: null })}
        mode={modal.item ? "edit" : "create"}
        vehicles={modal.item ? undefined : vehicleOptions}
        vehicleId={modal.item ? modal.item.vehicleId : undefined}
        vehicleLabel={
          modal.item
            ? `${modal.item.plateNumber ?? ""} · ${modal.item.brand ?? ""} ${modal.item.model ?? ""}`.trim()
            : undefined
        }
        users={users}
        item={modal.item}
        onSaved={() => router.refresh()}
      />
    </div>
  );
}

function addDaysLocal(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function daysBetween(from: string, to: string): number {
  const [y1, m1, d1] = from.split("-").map(Number);
  const [y2, m2, d2] = to.split("-").map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000);
}
