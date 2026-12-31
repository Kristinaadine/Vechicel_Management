"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import {
  BellRing,
  CarFront,
  ChevronRight,
  FileText,
  Filter,
  History,
  ListChecks,
  QrCode,
  RotateCcw,
  Search,
  Wrench,
  X,
} from "lucide-react";
import { Avatar, Plate, RoleBadge } from "@/components/ui/Badge";
import { EmptyState, PageHeader } from "@/components/ui/PageHeader";
import { formatDate, formatNumber, TIME_ZONE } from "@/lib/format";
import { ACTIVITY_CATEGORY, ACTIVITY_LABELS } from "@/lib/labels";
import type { ActivityLogView } from "@/lib/types";

type Category = "all" | "vehicle" | "maintenance" | "document" | "followup" | "qr";

const CATEGORY_META: Record<Exclude<Category, "all">, { label: string; icon: typeof CarFront; wrap: string; dot: string }> = {
  vehicle: { label: "Kendaraan", icon: CarFront, wrap: "bg-pine-50 text-pine-700", dot: "bg-pine-600" },
  maintenance: { label: "Pemeliharaan", icon: Wrench, wrap: "bg-sky-50 text-sky-700", dot: "bg-sky-500" },
  document: { label: "Dokumen", icon: FileText, wrap: "bg-amber-50 text-amber-700", dot: "bg-amber-500" },
  followup: { label: "Tindak Lanjut", icon: ListChecks, wrap: "bg-violet-50 text-violet-700", dot: "bg-violet-500" },
  qr: { label: "QR & Scan", icon: QrCode, wrap: "bg-emerald-50 text-emerald-700", dot: "bg-emerald-500" },
};

const CATEGORY_TABS: { key: Category; label: string }[] = [
  { key: "all", label: "Semua" },
  { key: "vehicle", label: "Kendaraan" },
  { key: "maintenance", label: "Pemeliharaan" },
  { key: "document", label: "Dokumen" },
  { key: "followup", label: "Tindak Lanjut" },
  { key: "qr", label: "QR & Scan" },
];

function wibDay(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

function wibTime(iso: string): string {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
    .format(new Date(iso))
    .replace(".", ":");
}

/** Relative time computed from a client-only "now" to avoid hydration drift. */
function relativeLabel(iso: string, now: number): string {
  const mins = Math.floor((now - new Date(iso).getTime()) / 60_000);
  if (mins < 1) return "baru saja";
  if (mins < 60) return `${mins} menit lalu`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "kemarin";
  return `${days} hari lalu`;
}

export function ActivityClient({ logs }: { logs: ActivityLogView[] }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Category>("all");
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
  }, []);

  const counts = useMemo(() => {
    const base: Record<string, number> = { all: logs.length, vehicle: 0, maintenance: 0, document: 0, followup: 0, qr: 0 };
    for (const l of logs) {
      const c = ACTIVITY_CATEGORY[l.action];
      if (c) base[c] += 1;
    }
    return base;
  }, [logs]);

  const filtered = useMemo(() => {
    const q = query.trim().toUpperCase();
    return logs.filter((l) => {
      const cat = ACTIVITY_CATEGORY[l.action] ?? "vehicle";
      if (category !== "all" && cat !== category) return false;
      if (q) {
        const hay = `${l.actorName} ${ACTIVITY_LABELS[l.action] ?? l.action} ${l.description} ${l.vehiclePlate ?? ""} ${l.action}`.toUpperCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, category, query]);

  const groups = useMemo(() => {
    const map = new Map<string, ActivityLogView[]>();
    for (const l of filtered) {
      const day = wibDay(l.createdAt);
      const list = map.get(day) ?? [];
      list.push(l);
      map.set(day, list);
    }
    return Array.from(map.entries()).map(([day, items]) => ({ day, items }));
  }, [filtered]);

  const today = wibDay(new Date().toISOString());
  const filtersActive = query.trim() !== "" || category !== "all";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={
          <>
            <History className="h-3.5 w-3.5" />
            Audit Trail · Administrator
          </>
        }
        title="Log Aktivitas"
        description="Jejak audit seluruh perubahan data kendaraan, servis, odometer, dokumen, masalah, tindak lanjut, pengingat, dan pemindaian QR. Waktu ditampilkan dalam WIB."
      />

      {/* Category tabs */}
      <div className="flex gap-1 overflow-x-auto rounded-2xl border border-line bg-white p-1.5" role="tablist" aria-label="Kategori aktivitas">
        {CATEGORY_TABS.map((t) => {
          const active = category === t.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setCategory(t.key)}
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
                {formatNumber(counts[t.key] ?? 0)}
              </span>
            </button>
          );
        })}
      </div>

      <div className="card p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <label htmlFor="activity-search" className="field-label">
              Cari aktivitas
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="activity-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Nama pelaku, nomor polisi, atau kata kunci deskripsi…"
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
          {filtersActive && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setCategory("all");
              }}
              className="inline-flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold text-pine-700 transition hover:bg-pine-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset filter
            </button>
          )}
        </div>
        <p className="mt-3 flex items-center gap-1.5 text-xs text-muted">
          <Filter className="h-3.5 w-3.5" />
          Menampilkan <span className="font-bold text-pine-900">{filtered.length}</span> dari {logs.length} aktivitas terakhir (maksimal 300)
        </p>
      </div>

      {groups.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<History className="h-6 w-6" />}
            title={logs.length === 0 ? "Belum ada aktivitas tercatat" : "Tidak ada aktivitas yang cocok"}
            description={
              logs.length === 0
                ? "Setiap perubahan data kendaraan, servis, dokumen, dan scan QR akan tampil di sini."
                : "Coba ubah kata kunci atau pilih kategori lain."
            }
            action={
              filtersActive ? (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setCategory("all");
                  }}
                  className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[#d5ded6] bg-white px-4 text-sm font-semibold text-pine-900 transition hover:border-pine-300 hover:bg-pine-50"
                >
                  <RotateCcw className="h-4 w-4" />
                  Reset filter
                </button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <div className="space-y-6">
          {groups.map(({ day, items }) => (
            <section key={day} className="card overflow-hidden">
              <div className="flex items-center justify-between gap-3 border-b border-line bg-[#fafbf8] px-5 py-3.5 sm:px-6">
                <div className="flex items-center gap-2.5">
                  <h2 className="text-[13.5px] font-bold text-pine-950">{formatDate(day, "long")}</h2>
                  {day === today && (
                    <span className="rounded-full bg-lime-accent px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.1em] text-pine-950">Hari ini</span>
                  )}
                </div>
                <span className="text-[11.5px] font-semibold text-muted">{items.length} aktivitas</span>
              </div>
              <ol className="divide-y divide-[#eef1ec]">
                {items.map((l) => {
                  const cat = ACTIVITY_CATEGORY[l.action] ?? "vehicle";
                  const meta = CATEGORY_META[cat as Exclude<Category, "all">];
                  const Icon = meta.icon;
                  return (
                    <li key={l.id} className="flex items-start gap-3.5 px-5 py-4 sm:px-6">
                      <span className={clsx("mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", meta.wrap)}>
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <Avatar name={l.actorName} size="xs" />
                          <span className="text-[13px] font-bold text-pine-950">{l.actorName}</span>
                          <RoleBadge role={l.actorRole} />
                          <span className="rounded-md bg-[#f4f7f2] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-pine-700">
                            {ACTIVITY_LABELS[l.action] ?? l.action}
                          </span>
                        </div>
                        <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600">{l.description}</p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
                          <span className="font-mono font-semibold text-slate-500">{l.action}</span>
                          {l.vehiclePlate && <Plate value={l.vehiclePlate} size="sm" />}
                          <span title={formatDate(day, "long")}>{wibTime(l.createdAt)} WIB</span>
                          {now !== null && <span>· {relativeLabel(l.createdAt, now)}</span>}
                        </div>
                      </div>
                      {l.vehicleId && (
                        <Link
                          href={`/vehicles/${l.vehicleId}`}
                          className="mt-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-300 transition hover:bg-pine-50 hover:text-pine-700"
                          aria-label="Buka kendaraan terkait"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
        </div>
      )}

      <p className="flex items-start gap-2 rounded-2xl border border-dashed border-[#cfdad2] bg-white/70 px-4 py-3.5 text-xs leading-relaxed text-muted">
        <BellRing className="mt-0.5 h-3.5 w-3.5 shrink-0 text-pine-600" />
        Log aktivitas bersifat append-only melalui aplikasi: entri dibuat otomatis oleh server setiap kali aksi berhasil dan tidak dapat diubah dari antarmuka pengguna.
      </p>
    </div>
  );
}
