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
  FileText,
  Filter,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { DocumentModal } from "@/components/actions/DocumentModal";
import { ReminderModal } from "@/components/actions/ReminderModal";
import { DocBadge, Pill, Plate } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Form";
import { ConfirmDialog, Modal } from "@/components/ui/Modal";
import { EmptyState, PageHeader } from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { apiRequest, errorMessage } from "@/lib/client";
import { formatDate, formatNumber } from "@/lib/format";
import { DOC_TYPE_LABELS, DOC_TYPE_SHORT_LABELS, OWNERSHIP_LABELS } from "@/lib/labels";
import { canViewAllBranches } from "@/lib/permissions";
import type {
  AlertLevel,
  Branch,
  DocType,
  DocumentWithVehicle,
  SessionUser,
  VehicleListItem,
  VehiclePermissions,
} from "@/lib/types";

type StatusFilter = "ALL" | AlertLevel;

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: "ALL", label: "Semua status" },
  { value: "OVERDUE", label: "Kedaluwarsa" },
  { value: "DUE_SOON", label: "Segera Habis" },
  { value: "OK", label: "Berlaku" },
];

const DOC_TYPES: DocType[] = ["STNK", "TAX", "INSURANCE", "KIR", "OTHER"];

function daysLabel(days: number): string {
  if (days < 0) return `Lewat ${Math.abs(days)} hari`;
  if (days === 0) return "Jatuh tempo hari ini";
  return `${days} hari lagi`;
}

function docIconTone(level: AlertLevel): string {
  if (level === "OVERDUE") return "bg-rose-50 text-rose-600";
  if (level === "DUE_SOON") return "bg-amber-50 text-amber-600";
  return "bg-pine-50 text-pine-700";
}

export function DocumentsClient({
  user,
  documents,
  vehicles,
  branches,
  permsByVehicle,
}: {
  user: SessionUser;
  documents: DocumentWithVehicle[];
  vehicles: VehicleListItem[];
  branches: Branch[];
  permsByVehicle: Record<number, VehiclePermissions>;
}) {
  const router = useRouter();
  const toast = useToast();
  const seesAll = canViewAllBranches(user.role);

  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("ALL");
  const [type, setType] = useState<"ALL" | DocType>("ALL");
  const [branch, setBranch] = useState("ALL");

  // Modal state
  const [docModal, setDocModal] = useState<{ open: boolean; vehicleId: number; doc: DocumentWithVehicle | null }>({
    open: false,
    vehicleId: 0,
    doc: null,
  });
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerVehicleId, setPickerVehicleId] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<DocumentWithVehicle | null>(null);
  const [reminderTarget, setReminderTarget] = useState<DocumentWithVehicle | null>(null);
  const [busy, setBusy] = useState(false);

  const counts = useMemo(() => {
    const base: Record<StatusFilter, number> = { ALL: documents.length, OVERDUE: 0, DUE_SOON: 0, OK: 0, UNKNOWN: 0 };
    for (const d of documents) base[d.level] += 1;
    return base;
  }, [documents]);

  const filtered = useMemo(() => {
    const q = query.trim().toUpperCase();
    return documents.filter((d) => {
      if (status !== "ALL" && d.level !== status) return false;
      if (type !== "ALL" && d.type !== type) return false;
      if (branch !== "ALL" && String(d.branchId) !== branch) return false;
      if (q) {
        const hay = `${DOC_TYPE_LABELS[d.type]} ${d.documentNumber ?? ""} ${d.plateNumber} ${d.brand} ${d.model} ${d.branchName} ${d.assignedUserName}`.toUpperCase();
        const compact = d.plateNumber.replace(/\s+/g, "").toUpperCase();
        if (!hay.includes(q) && !compact.includes(q.replace(/\s+/g, ""))) return false;
      }
      return true;
    });
  }, [documents, query, status, type, branch]);

  const filtersActive = query.trim() !== "" || status !== "ALL" || type !== "ALL" || branch !== "ALL";
  function resetFilters() {
    setQuery("");
    setStatus("ALL");
    setType("ALL");
    setBranch("ALL");
  }

  const canAddAnywhere = vehicles.some((v) => permsByVehicle[v.id]?.canManageDocs);
  const addableVehicles = useMemo(
    () => vehicles.filter((v) => permsByVehicle[v.id]?.canManageDocs),
    [vehicles, permsByVehicle],
  );
  const existingTypesForModal = useMemo(() => {
    if (!docModal.vehicleId) return [] as DocType[];
    return Array.from(new Set(documents.filter((d) => d.vehicleId === docModal.vehicleId && d.type !== "OTHER").map((d) => d.type)));
  }, [documents, docModal.vehicleId]);

  function openAdd() {
    if (addableVehicles.length === 0) return;
    setPickerVehicleId(String(addableVehicles[0].id));
    setPickerOpen(true);
  }

  function confirmPicker() {
    const id = Number(pickerVehicleId);
    if (!id) return;
    setPickerOpen(false);
    setDocModal({ open: true, vehicleId: id, doc: null });
  }

  async function handleDelete() {
    if (!deleteTarget || busy) return;
    setBusy(true);
    try {
      await apiRequest(`/api/vehicles/${deleteTarget.vehicleId}/documents/${deleteTarget.id}`, { method: "DELETE" });
      toast.success("Dokumen dihapus", `${DOC_TYPE_LABELS[deleteTarget.type]} untuk ${deleteTarget.plateNumber} telah dihapus.`);
      setDeleteTarget(null);
      router.refresh();
    } catch (error) {
      toast.error("Gagal menghapus dokumen", errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  const pickerVehicle = addableVehicles.find((v) => String(v.id) === pickerVehicleId);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={
          <>
            <FileText className="h-3.5 w-3.5" />
            {seesAll ? "Seluruh cabang" : `Cabang ${user.branchName ?? "—"}`}
          </>
        }
        title="Dokumen Kendaraan"
        description="Pantau masa berlaku STNK, pajak, asuransi, dan uji kir seluruh kendaraan. Status dihitung otomatis dari tanggal kedaluwarsa dan pengaturan pengingat."
        actions={
          canAddAnywhere ? (
            <Button variant="primary" size="md" onClick={openAdd}>
              <Plus className="h-4 w-4" />
              Tambah Dokumen
            </Button>
          ) : undefined
        }
      />

      {/* Summary tiles */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {(
          [
            { key: "ALL" as StatusFilter, label: "Total Dokumen", icon: FileText, wrap: "bg-pine-50 text-pine-800", accent: "text-pine-950" },
            { key: "OK" as StatusFilter, label: "Berlaku", icon: CheckCircle2, wrap: "bg-emerald-50 text-emerald-600", accent: "text-emerald-700" },
            { key: "DUE_SOON" as StatusFilter, label: "Segera Habis", icon: Clock3, wrap: "bg-amber-50 text-amber-600", accent: "text-amber-600" },
            { key: "OVERDUE" as StatusFilter, label: "Kedaluwarsa", icon: CircleAlert, wrap: "bg-rose-50 text-rose-600", accent: "text-rose-600" },
          ]
        ).map((c) => {
          const active = status === c.key;
          return (
            <button
              key={c.key}
              type="button"
              onClick={() => setStatus(active && c.key !== "ALL" ? "ALL" : c.key)}
              aria-pressed={active}
              className={clsx(
                "card flex cursor-pointer items-center gap-3.5 p-4 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-pine-200",
                active && c.key !== "ALL" && "border-pine-700 ring-2 ring-pine-700/10",
              )}
            >
              <span className={clsx("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", c.wrap)}>
                <c.icon className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className={clsx("block text-[24px] font-extrabold leading-none tracking-[-0.04em]", c.accent)}>{counts[c.key]}</span>
                <span className="mt-1 block truncate text-[12px] font-semibold text-slate-600">{c.label}</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="card p-4 sm:p-5">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-end">
          <div className="min-w-0 flex-1">
            <label htmlFor="doc-search" className="field-label">
              Cari dokumen
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="doc-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Nomor polisi, nomor dokumen, merek/model, pengguna…"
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
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:flex xl:items-end">
            <Select
              label="Jenis dokumen"
              id="doc-type"
              value={type}
              onChange={(e) => setType(e.target.value as "ALL" | DocType)}
              wrapperClassName="min-w-0 xl:w-[160px]"
            >
              <option value="ALL">Semua jenis</option>
              {DOC_TYPES.map((t) => (
                <option key={t} value={t}>
                  {DOC_TYPE_LABELS[t]}
                </option>
              ))}
            </Select>
            <Select
              label="Status"
              id="doc-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as StatusFilter)}
              wrapperClassName="min-w-0 xl:w-[150px]"
            >
              {STATUS_OPTIONS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </Select>
            {seesAll ? (
              <Select
                label="Cabang"
                id="doc-branch"
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                wrapperClassName="min-w-0 xl:w-[140px]"
              >
                <option value="ALL">Semua cabang</option>
                {branches.map((b) => (
                  <option key={b.id} value={String(b.id)}>
                    {b.name}
                  </option>
                ))}
              </Select>
            ) : (
              <div className="hidden xl:block xl:w-[140px]" />
            )}
            {filtersActive && (
              <button
                type="button"
                onClick={resetFilters}
                className="col-span-2 inline-flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold text-pine-700 transition hover:bg-pine-50 sm:col-span-1 xl:col-span-1"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
          </div>
        </div>
        <p className="mt-3 flex items-center gap-1.5 text-xs text-muted">
          <Filter className="h-3.5 w-3.5" />
          Menampilkan <span className="font-bold text-pine-900">{filtered.length}</span> dari {documents.length} dokumen · diurutkan dari tanggal kedaluwarsa terdekat
        </p>
      </div>

      {filtered.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<FileText className="h-6 w-6" />}
            title={documents.length === 0 ? "Belum ada dokumen" : "Tidak ada dokumen yang cocok"}
            description={
              documents.length === 0
                ? canAddAnywhere
                  ? "Tambahkan STNK, pajak, asuransi, atau uji kir agar masa berlakunya terpantau otomatis."
                  : "Dokumen kendaraan akan tampil di sini setelah ditambahkan oleh Branch Administrator atau Administrator."
                : "Coba ubah filter atau reset untuk melihat seluruh dokumen."
            }
            action={
              documents.length > 0 ? (
                <Button variant="secondary" onClick={resetFilters}>
                  <RotateCcw className="h-4 w-4" />
                  Reset filter
                </Button>
              ) : canAddAnywhere ? (
                <Button variant="primary" onClick={openAdd}>
                  <Plus className="h-4 w-4" />
                  Tambah Dokumen
                </Button>
              ) : undefined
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
                    <th>Dokumen</th>
                    <th>Kendaraan</th>
                    <th>Berlaku s.d.</th>
                    <th>Status</th>
                    <th>Pengingat</th>
                    <th className="text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((d) => {
                    const perms = permsByVehicle[d.vehicleId];
                    return (
                      <tr key={d.id}>
                        <td>
                          <div className="flex items-center gap-3">
                            <span className={clsx("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", docIconTone(d.level))}>
                              <FileText className="h-4 w-4" />
                            </span>
                            <div className="min-w-0">
                              <p className="text-[13.5px] font-bold text-pine-950">{DOC_TYPE_LABELS[d.type]}</p>
                              <p className="mt-0.5 max-w-[160px] truncate font-mono text-[11px] text-muted">{d.documentNumber ?? "Tanpa nomor"}</p>
                            </div>
                          </div>
                        </td>
                        <td>
                          <Link href={`/vehicles/${d.vehicleId}?tab=dokumen`} className="group inline-flex items-center gap-2">
                            <Plate value={d.plateNumber} size="sm" />
                            <span className="text-[12.5px] font-semibold text-pine-900 group-hover:text-pine-700">
                              {d.brand} {d.model}
                            </span>
                          </Link>
                          <p className="mt-1 text-[11px] text-muted">
                            {d.branchName} · {OWNERSHIP_LABELS[d.ownershipType]}
                          </p>
                        </td>
                        <td>
                          <p className="whitespace-nowrap text-[13px] font-semibold text-pine-950">{formatDate(d.expiryDate, "long")}</p>
                          <p
                            className={clsx(
                              "mt-0.5 text-[11px] font-medium",
                              d.level === "OVERDUE" ? "text-rose-600" : d.level === "DUE_SOON" ? "text-amber-700" : "text-muted",
                            )}
                          >
                            {daysLabel(d.daysRemaining)}
                          </p>
                        </td>
                        <td>
                          <DocBadge level={d.level} />
                        </td>
                        <td>
                          <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#f4f7f2] px-2 py-1 text-[11px] font-semibold text-pine-800">
                            <CalendarClock className="h-3 w-3" />H-{d.reminderDays}
                          </span>
                        </td>
                        <td>
                          <div className="flex items-center justify-end gap-1">
                            {perms?.canSendReminder && d.level !== "OK" && (
                              <button
                                type="button"
                                onClick={() => setReminderTarget(d)}
                                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold text-pine-800 transition hover:bg-pine-50"
                                title="Kirim pengingat ke cabang"
                              >
                                <BellRing className="h-3.5 w-3.5" />
                                Ingatkan
                              </button>
                            )}
                            {perms?.canManageDocs && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setDocModal({ open: true, vehicleId: d.vehicleId, doc: d })}
                                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition hover:bg-pine-50 hover:text-pine-800"
                                  aria-label={`Edit ${DOC_TYPE_LABELS[d.type]} ${d.plateNumber}`}
                                  title="Edit"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(d)}
                                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
                                  aria-label={`Hapus ${DOC_TYPE_LABELS[d.type]} ${d.plateNumber}`}
                                  title="Hapus"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </>
                            )}
                            {!perms?.canManageDocs && !perms?.canSendReminder && (
                              <Link
                                href={`/vehicles/${d.vehicleId}?tab=dokumen`}
                                className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-bold text-pine-700 hover:bg-pine-50"
                              >
                                Lihat
                                <ChevronRight className="h-3.5 w-3.5" />
                              </Link>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile / tablet cards */}
          <div className="grid gap-3 sm:grid-cols-2 lg:hidden">
            {filtered.map((d) => {
              const perms = permsByVehicle[d.vehicleId];
              return (
                <article key={d.id} className={clsx("card p-4", d.level === "OVERDUE" && "border-rose-200", d.level === "DUE_SOON" && "border-amber-200")}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className={clsx("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", docIconTone(d.level))}>
                        <FileText className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-[14.5px] font-bold text-pine-950">{DOC_TYPE_LABELS[d.type]}</h3>
                        <p className="mt-0.5 truncate font-mono text-[11px] text-muted">{d.documentNumber ?? "Tanpa nomor"}</p>
                      </div>
                    </div>
                    <DocBadge level={d.level} />
                  </div>

                  <Link href={`/vehicles/${d.vehicleId}?tab=dokumen`} className="mt-3.5 flex items-center gap-2 rounded-xl bg-[#f8faf7] px-3 py-2.5">
                    <Plate value={d.plateNumber} size="sm" />
                    <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold text-pine-900">
                      {d.brand} {d.model}
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" />
                  </Link>

                  <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-[12px]">
                    <div>
                      <dt className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-muted">Berlaku s.d.</dt>
                      <dd className="mt-0.5 font-semibold text-pine-950">{formatDate(d.expiryDate)}</dd>
                    </div>
                    <div>
                      <dt className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-muted">Sisa waktu</dt>
                      <dd
                        className={clsx(
                          "mt-0.5 font-semibold",
                          d.level === "OVERDUE" ? "text-rose-600" : d.level === "DUE_SOON" ? "text-amber-700" : "text-pine-900",
                        )}
                      >
                        {daysLabel(d.daysRemaining)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-muted">Cabang</dt>
                      <dd className="mt-0.5 font-medium text-slate-600">{d.branchName}</dd>
                    </div>
                    <div>
                      <dt className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-muted">Pengingat</dt>
                      <dd className="mt-0.5 font-medium text-slate-600">H-{d.reminderDays} · {formatNumber(d.vehicleCurrentOdometer)} km</dd>
                    </div>
                  </dl>

                  {(perms?.canManageDocs || (perms?.canSendReminder && d.level !== "OK")) && (
                    <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-line pt-3">
                      {perms?.canManageDocs && (
                        <>
                          <Button variant="secondary" size="sm" onClick={() => setDocModal({ open: true, vehicleId: d.vehicleId, doc: d })}>
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </Button>
                          <Button variant="danger-ghost" size="sm" onClick={() => setDeleteTarget(d)}>
                            <Trash2 className="h-3.5 w-3.5" />
                            Hapus
                          </Button>
                        </>
                      )}
                      {perms?.canSendReminder && d.level !== "OK" && (
                        <Button variant="ghost" size="sm" className="ml-auto" onClick={() => setReminderTarget(d)}>
                          <BellRing className="h-3.5 w-3.5" />
                          Ingatkan
                        </Button>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </>
      )}

      {/* Vehicle picker (add) */}
      <Modal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Pilih Kendaraan"
        description="Dokumen akan ditambahkan ke kendaraan yang dipilih."
        icon={<FileText className="h-5 w-5" />}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setPickerOpen(false)}>
              Batal
            </Button>
            <Button variant="primary" onClick={confirmPicker} disabled={!pickerVehicleId}>
              Lanjutkan
            </Button>
          </>
        }
      >
        <Select
          label="Kendaraan"
          id="doc-picker-vehicle"
          value={pickerVehicleId}
          onChange={(e) => setPickerVehicleId(e.target.value)}
        >
          {addableVehicles.map((v) => (
            <option key={v.id} value={v.id}>
              {v.plateNumber} — {v.brand} {v.model} ({v.branchName})
            </option>
          ))}
        </Select>
        {pickerVehicle && (
          <div className="mt-3 rounded-xl border border-line bg-[#f8faf7] px-3.5 py-3 text-xs text-muted">
            <div className="flex items-center gap-2">
              <Plate value={pickerVehicle.plateNumber} size="sm" />
              <span className="font-semibold text-pine-950">
                {pickerVehicle.brand} {pickerVehicle.model}
              </span>
            </div>
            <p className="mt-2">
              Dokumen terdaftar:{" "}
              <span className="font-semibold text-pine-900">
                {existingTypesForVehicle(documents, pickerVehicle.id).length > 0
                  ? existingTypesForVehicle(documents, pickerVehicle.id)
                      .map((t) => DOC_TYPE_SHORT_LABELS[t])
                      .join(", ")
                  : "belum ada"}
              </span>
            </p>
          </div>
        )}
      </Modal>

      {/* Add / Edit document */}
      {docModal.vehicleId > 0 && (
        <DocumentModal
          open={docModal.open}
          onClose={() => setDocModal({ open: false, vehicleId: 0, doc: null })}
          vehicleId={docModal.vehicleId}
          plateNumber={docModal.doc?.plateNumber ?? vehicles.find((v) => v.id === docModal.vehicleId)?.plateNumber ?? ""}
          doc={docModal.doc}
          existingTypes={existingTypesForModal}
          onSaved={() => router.refresh()}
        />
      )}

      {/* Reminder */}
      {reminderTarget && (
        <ReminderModal
          open={reminderTarget !== null}
          onClose={() => setReminderTarget(null)}
          vehicleId={reminderTarget.vehicleId}
          plateNumber={reminderTarget.plateNumber}
          defaultCategory="DOCUMENT"
          onSaved={() => router.refresh()}
        />
      )}

      {/* Delete */}
      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={busy}
        title="Hapus dokumen?"
        confirmLabel="Hapus Dokumen"
        icon={<Trash2 className="h-5 w-5" />}
        description={
          deleteTarget ? (
            <>
              Dokumen <strong>{DOC_TYPE_LABELS[deleteTarget.type]}</strong> ({deleteTarget.documentNumber ?? "tanpa nomor"}) milik{" "}
              <strong>{deleteTarget.plateNumber}</strong> akan dihapus permanen. Pengingat untuk dokumen ini juga berhenti.
            </>
          ) : null
        }
      />

      {documents.length > 0 && (
        <p className="flex items-start gap-2 text-xs leading-relaxed text-muted">
          <Pill tone="info">Tips</Pill>
          <span>
            Status <strong>Segera Habis</strong> muncul saat sisa masa berlaku ≤ pengingat dokumen (default 30 hari). Gunakan tombol{" "}
            <strong>Ingatkan</strong> untuk mengirim notifikasi in-app ke Branch Administrator &amp; Security Gate cabang terkait.
          </span>
        </p>
      )}
    </div>
  );
}

function existingTypesForVehicle(documents: DocumentWithVehicle[], vehicleId: number): DocType[] {
  return Array.from(new Set(documents.filter((d) => d.vehicleId === vehicleId && d.type !== "OTHER").map((d) => d.type)));
}
