import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BellRing,
  CalendarClock,
  CarFront,
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  Clock3,
  FileText,
  ListChecks,
  Plus,
  QrCode,
  ScanLine,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import { Avatar, DocBadge, HealthBadge, Plate } from "@/components/ui/Badge";
import { LinkButton } from "@/components/ui/LinkButton";
import { formatDate, formatNumber, formatRelative, todayStr } from "@/lib/format";
import { FOLLOWUP_CATEGORY_LABELS } from "@/lib/labels";
import { canCreateVehicle, canViewAllBranches, getPortalDescription } from "@/lib/permissions";
import { requirePageUser } from "@/lib/page-auth";
import { getDashboardData } from "@/lib/queries";
import type { DashboardData } from "@/lib/types";

export const metadata: Metadata = { title: "Dashboard" };

function greetingAndDate(): { greeting: string; dateLabel: string } {
  const now = new Date();
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", hourCycle: "h23" }).format(now),
  );
  const greeting = hour < 11 ? "Selamat pagi" : hour < 15 ? "Selamat siang" : hour < 19 ? "Selamat sore" : "Selamat malam";
  const dateLabel = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(now);
  return { greeting, dateLabel };
}

function HealthDonut({ data }: { data: DashboardData }) {
  const segments = [
    { label: "Overdue", value: data.overdueVehicles, color: "#f43f5e" },
    { label: "Jatuh Tempo Dekat", value: data.dueSoonVehicles, color: "#f59e0b" },
    { label: "Aman", value: data.healthyVehicles, color: "#2c6a5e" },
    { label: "Nonaktif", value: Math.max(0, data.totalVehicles - data.overdueVehicles - data.dueSoonVehicles - data.healthyVehicles), color: "#cbd5d0" },
  ];
  const total = segments.reduce((acc, s) => acc + s.value, 0);
  const r = 54;
  const circ = 2 * Math.PI * r;
  let offset = 0;
  const activePct = total > 0 ? Math.round(((data.overdueVehicles + data.dueSoonVehicles) / total) * 100) : 0;

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center sm:gap-6">
      <div className="relative h-[164px] w-[164px] shrink-0">
        <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90" role="img" aria-label="Distribusi kesehatan armada">
          <circle cx="70" cy="70" r={r} fill="none" stroke="#edf1ec" strokeWidth="15" />
          {total > 0 &&
            segments.map((s) => {
              if (s.value <= 0) return null;
              const len = (s.value / total) * circ;
              const dash = `${Math.max(len - 2.5, 0.5)} ${circ - Math.max(len - 2.5, 0.5)}`;
              const el = (
                <circle
                  key={s.label}
                  cx="70"
                  cy="70"
                  r={r}
                  fill="none"
                  stroke={s.color}
                  strokeWidth="15"
                  strokeDasharray={dash}
                  strokeDashoffset={-offset}
                  strokeLinecap="butt"
                />
              );
              offset += len;
              return el;
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[30px] font-extrabold leading-none tracking-[-0.04em] text-pine-950">{total}</span>
          <span className="mt-1 text-[10.5px] font-bold uppercase tracking-[0.12em] text-muted">Kendaraan</span>
        </div>
      </div>
      <div className="w-full min-w-0 flex-1 space-y-2.5">
        {segments.map((s) => (
          <div key={s.label} className="flex items-center gap-2.5 text-sm">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: s.color }} />
            <span className="flex-1 truncate text-[13px] font-medium text-slate-600">{s.label}</span>
            <span className="font-mono text-[13px] font-semibold text-pine-950">{s.value}</span>
            <span className="w-10 text-right font-mono text-[11px] text-muted">
              {total > 0 ? `${Math.round((s.value / total) * 100)}%` : "0%"}
            </span>
          </div>
        ))}
        <p className="border-t border-line pt-3 text-xs leading-relaxed text-muted">
          <span className="font-semibold text-pine-900">{activePct}%</span> kendaraan membutuhkan perhatian (overdue atau
          mendekati jatuh tempo).
        </p>
      </div>
    </div>
  );
}

export default async function DashboardPage() {
  const user = await requirePageUser("/dashboard");
  const data = getDashboardData(user);
  const { greeting, dateLabel } = greetingAndDate();
  const firstName = user.name.split(" ")[0] ?? user.name;
  const today = todayStr();
  const canRegister = canCreateVehicle(user);
  const seesAll = canViewAllBranches(user.role);

  const kpis = [
    {
      label: "Total Kendaraan",
      value: data.totalVehicles,
      sub: `${data.operationalCount} operasional · ${data.logisticCount} logistik · ${data.personalCount} pribadi`,
      icon: CarFront,
      href: "/vehicles",
      iconWrap: "bg-pine-50 text-pine-800",
      accent: "bg-pine-600",
    },
    {
      label: "Perlu Tindakan",
      value: data.overdueVehicles,
      sub: `${data.overdueMaintenance} servis · ${data.overdueDocs} dokumen`,
      icon: CircleAlert,
      href: "/vehicles?health=OVERDUE",
      iconWrap: "bg-rose-50 text-rose-600",
      accent: "bg-rose-500",
    },
    {
      label: "Jatuh Tempo Dekat",
      value: data.dueSoonVehicles,
      sub: "Pantau sebelum terlambat",
      icon: Clock3,
      href: "/vehicles?health=DUE_SOON",
      iconWrap: "bg-amber-50 text-amber-600",
      accent: "bg-amber-400",
    },
    {
      label: "Kendaraan Aman",
      value: data.healthyVehicles,
      sub: `${data.totalVehicles > 0 ? Math.round((data.healthyVehicles / data.totalVehicles) * 100) : 0}% armada patuh jadwal`,
      icon: CheckCircle2,
      href: "/vehicles?health=OK",
      iconWrap: "bg-emerald-50 text-emerald-600",
      accent: "bg-emerald-500",
    },
  ];

  return (
    <div className="space-y-6 lg:space-y-7">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-pine-950 px-6 py-7 text-white shadow-[0_34px_80px_-38px_rgba(7,27,28,0.8)] sm:px-8 sm:py-9">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -left-24 top-0 h-72 w-72 rounded-full bg-pine-600/30 blur-[90px]" />
          <div className="absolute -bottom-32 right-[-6%] h-96 w-96 rounded-full bg-[#3c5d17]/35 blur-[110px]" />
          <div className="bg-dots-dark absolute inset-0 opacity-40 [mask-image:linear-gradient(to_right,black,transparent_75%)]" />
          <svg className="absolute -right-16 -top-24 h-[420px] w-[420px] opacity-[0.08]" viewBox="0 0 420 420" fill="none" aria-hidden="true">
            <circle cx="210" cy="210" r="150" stroke="white" strokeWidth="1.5" />
            <circle cx="210" cy="210" r="105" stroke="white" strokeWidth="1.5" strokeDasharray="4 10" />
            <circle cx="210" cy="210" r="200" stroke="white" strokeWidth="1.5" />
          </svg>
        </div>

        <div className="relative z-10 flex flex-col gap-7 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-lime-accent/25 bg-lime-accent/10 px-3 py-1.5 text-[10.5px] font-bold uppercase tracking-[0.14em] text-lime-accent">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-lime-accent" />
              {dateLabel}
            </span>
            <h1 className="mt-4 text-[28px] font-extrabold leading-[1.08] tracking-[-0.035em] sm:text-[36px]">
              {greeting}, {firstName}.
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/65">{getPortalDescription(user.role)}</p>
            <div className="mt-5 flex flex-wrap gap-2 text-[11.5px] font-semibold">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.07] px-3 py-1.5 text-white/75 ring-1 ring-inset ring-white/10">
                <CarFront className="h-3.5 w-3.5 text-lime-accent" />
                {data.totalVehicles} kendaraan · {seesAll ? "semua cabang" : `cabang ${user.branchName ?? "—"}`}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.07] px-3 py-1.5 text-white/75 ring-1 ring-inset ring-white/10">
                <QrCode className="h-3.5 w-3.5 text-lime-accent" />
                {data.scanCountLast7Days} scan QR dalam 7 hari
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.07] px-3 py-1.5 text-white/75 ring-1 ring-inset ring-white/10">
                <ShieldCheck className="h-3.5 w-3.5 text-lime-accent" />
                {data.healthyVehicles} kendaraan aman
              </span>
            </div>
          </div>

          <div className="flex shrink-0 flex-col gap-2.5 sm:flex-row lg:flex-col xl:flex-row">
            <LinkButton href="/scan" variant="accent" size="lg">
              <ScanLine className="h-4.5 w-4.5" />
              Scan QR Kendaraan
            </LinkButton>
            {canRegister ? (
              <LinkButton href="/vehicles/new" variant="dark" size="lg">
                <Plus className="h-4.5 w-4.5" />
                Registrasi Kendaraan
              </LinkButton>
            ) : (
              <LinkButton href="/reports" variant="dark" size="lg">
                <FileText className="h-4.5 w-4.5" />
                Buka Laporan
              </LinkButton>
            )}
          </div>
        </div>
      </section>

      {/* KPI cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <Link
            key={kpi.label}
            href={kpi.href}
            className="group card relative overflow-hidden p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-pine-200 hover:shadow-[0_22px_44px_-26px_rgba(14,42,43,0.35)]"
          >
            <span className={`absolute inset-x-0 top-0 h-1 ${kpi.accent} opacity-80`} />
            <div className="flex items-start justify-between">
              <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${kpi.iconWrap}`}>
                <kpi.icon className="h-5 w-5" strokeWidth={2} />
              </span>
              <span className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-300 transition group-hover:bg-pine-50 group-hover:text-pine-700">
                <ArrowUpRight className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-4 text-[32px] font-extrabold leading-none tracking-[-0.045em] text-pine-950">
              {formatNumber(kpi.value)}
            </p>
            <p className="mt-1.5 text-[13.5px] font-bold text-pine-900">{kpi.label}</p>
            <p className="mt-0.5 text-xs text-muted">{kpi.sub}</p>
          </Link>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Left column */}
        <div className="space-y-6 xl:col-span-2">
          {/* Priority vehicles */}
          <section className="card overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
              <div>
                <h2 className="flex items-center gap-2 text-[15px] font-bold tracking-[-0.01em] text-pine-950">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                    <CircleAlert className="h-4 w-4" />
                  </span>
                  Prioritas Tindakan
                </h2>
                <p className="mt-1 pl-9 text-xs text-muted">Kendaraan dengan servis atau dokumen yang paling mendesak.</p>
              </div>
              <Link
                href="/maintenance"
                className="hidden shrink-0 items-center gap-1 text-xs font-bold text-pine-700 transition hover:gap-1.5 sm:inline-flex"
              >
                Pemeliharaan <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {data.priorityVehicles.length === 0 ? (
              <div className="flex flex-col items-center px-6 py-10 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                  <CheckCircle2 className="h-6 w-6" />
                </span>
                <p className="mt-3 text-sm font-bold text-pine-950">Semua kendaraan dalam kondisi aman</p>
                <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted">
                  Tidak ada servis atau dokumen yang terlambat maupun mendekati jatuh tempo dalam cakupan Anda.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[#eef1ec]">
                {data.priorityVehicles.map((v) => (
                  <li key={v.id}>
                    <Link href={`/vehicles/${v.id}`} className="group flex items-center gap-3.5 px-5 py-3.5 transition hover:bg-[#f8faf6] sm:px-6">
                      <Plate value={v.plateNumber} size="md" className="hidden sm:inline-flex" />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <Plate value={v.plateNumber} size="sm" className="sm:hidden" />
                          <p className="truncate text-sm font-bold text-pine-950">
                            {v.brand} {v.model}
                          </p>
                          <span className="text-[11px] font-medium text-muted">
                            {v.branchName} · {v.assignedUserName}
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-1 text-xs text-slate-500">
                          {v.health.reasons[0] ?? v.health.summary}
                          {v.health.reasons.length > 1 ? ` (+${v.health.reasons.length - 1} lainnya)` : ""}
                        </p>
                      </div>
                      <div className="hidden w-32 shrink-0 flex-col items-end gap-1 md:flex">
                        <HealthBadge level={v.health.level} />
                        <span className="text-[10.5px] text-muted">{formatNumber(v.currentOdometer)} km</span>
                      </div>
                      <div className="flex shrink-0 items-center gap-2 md:hidden">
                        <HealthBadge level={v.health.level} />
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-pine-700" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Expiring documents */}
          <section className="card overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
              <div>
                <h2 className="flex items-center gap-2 text-[15px] font-bold tracking-[-0.01em] text-pine-950">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                    <FileText className="h-4 w-4" />
                  </span>
                  Dokumen Perlu Perhatian
                </h2>
                <p className="mt-1 pl-9 text-xs text-muted">Dokumen kedaluwarsa atau masuk masa pengingat.</p>
              </div>
              <Link
                href="/documents"
                className="hidden shrink-0 items-center gap-1 text-xs font-bold text-pine-700 transition hover:gap-1.5 sm:inline-flex"
              >
                Semua dokumen <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {data.expiringDocs.length === 0 ? (
              <div className="flex items-center gap-3 px-6 py-6">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <CheckCircle2 className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-bold text-pine-950">Tidak ada dokumen yang mendekati jatuh tempo</p>
                  <p className="text-xs text-muted">Seluruh dokumen kendaraan masih dalam masa berlaku aman.</p>
                </div>
              </div>
            ) : (
              <ul className="divide-y divide-[#eef1ec]">
                {data.expiringDocs.map((d) => (
                  <li key={d.id}>
                    <Link href={`/vehicles/${d.vehicleId}?tab=dokumen`} className="group flex items-center gap-3.5 px-5 py-3 transition hover:bg-[#f8faf6] sm:px-6">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#f4f7f2] text-pine-700">
                        <FileText className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-pine-950">
                          {d.type === "TAX" ? "Pajak Kendaraan" : d.type === "INSURANCE" ? "Asuransi" : d.type === "KIR" ? "Uji Kir" : d.type === "OTHER" ? "Dokumen Lain" : "STNK"}
                          <span className="ml-2 font-mono text-xs font-semibold text-slate-500">{d.plateNumber}</span>
                        </p>
                        <p className="mt-0.5 truncate text-xs text-muted">
                          {d.brand} {d.model} · {d.branchName} · berlaku s.d. {formatDate(d.expiryDate)}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <DocBadge level={d.level} />
                        <span className="text-[10.5px] font-medium text-muted">
                          {d.daysRemaining < 0
                            ? `lewat ${Math.abs(d.daysRemaining)} hari`
                            : d.daysRemaining === 0
                              ? "hari ini"
                              : `${d.daysRemaining} hari lagi`}
                        </span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Recent activity (non-gate) or scanner CTA (gate) */}
          {user.role === "GATE" ? (
            <section className="card overflow-hidden p-5 sm:p-6">
              <div className="flex items-start gap-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-pine-950 text-lime-accent">
                  <ScanLine className="h-6 w-6" />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="text-[15px] font-bold text-pine-950">Alur kerja lapangan</h2>
                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    Pindai QR di kendaraan operasional untuk membuka passport kendaraan, lalu perbarui odometer atau
                    catat servis dan masalah langsung dari HP.
                  </p>
                  <ol className="mt-4 grid gap-3 sm:grid-cols-3">
                    {[
                      { icon: QrCode, title: "1. Pindai QR", desc: "Arahkan kamera ke stiker QR di kendaraan." },
                      { icon: Wrench, title: "2. Update data", desc: "Isi odometer, catat servis, atau lapor masalah." },
                      { icon: BellRing, title: "3. Tim tahu", desc: "Admin cabang langsung menerima notifikasi." },
                    ].map((s) => (
                      <li key={s.title} className="rounded-xl border border-line bg-[#fafbf8] px-3.5 py-3">
                        <s.icon className="h-4 w-4 text-pine-700" />
                        <p className="mt-2 text-[13px] font-bold text-pine-950">{s.title}</p>
                        <p className="mt-0.5 text-[11.5px] leading-snug text-muted">{s.desc}</p>
                      </li>
                    ))}
                  </ol>
                  <LinkButton href="/scan" variant="accent" size="md" className="mt-4">
                    <ScanLine className="h-4 w-4" />
                    Mulai Scan Sekarang
                  </LinkButton>
                </div>
              </div>
            </section>
          ) : (
            <section className="card overflow-hidden">
              <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
                <div>
                  <h2 className="flex items-center gap-2 text-[15px] font-bold tracking-[-0.01em] text-pine-950">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-pine-50 text-pine-700">
                      <Clock3 className="h-4 w-4" />
                    </span>
                    Aktivitas Terbaru
                  </h2>
                  <p className="mt-1 pl-9 text-xs text-muted">Perubahan terakhir pada data kendaraan dan pemeliharaan.</p>
                </div>
                {user.role === "ADMIN" && (
                  <Link href="/activity" className="hidden shrink-0 items-center gap-1 text-xs font-bold text-pine-700 transition hover:gap-1.5 sm:inline-flex">
                    Semua aktivitas <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>
              {data.recentActivity.length === 0 ? (
                <p className="px-6 py-8 text-center text-sm text-muted">Belum ada aktivitas tercatat.</p>
              ) : (
                <ul className="divide-y divide-[#eef1ec]">
                  {data.recentActivity.map((a) => (
                    <li key={a.id} className="flex items-start gap-3 px-5 py-3 sm:px-6">
                      <Avatar name={a.actorName} size="sm" className="mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] leading-relaxed text-slate-600">
                          <span className="font-bold text-pine-950">{a.actorName}</span> — {a.description}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted">{formatRelative(a.createdAt)}</p>
                      </div>
                      {a.vehicleId && (
                        <Link
                          href={`/vehicles/${a.vehicleId}`}
                          className="mt-0.5 shrink-0 rounded-lg p-1.5 text-slate-300 transition hover:bg-pine-50 hover:text-pine-700"
                          aria-label="Buka kendaraan"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>

        {/* Right column */}
        <div className="space-y-6">
          <section className="card p-5 sm:p-6">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-[15px] font-bold tracking-[-0.01em] text-pine-950">Kesehatan Armada</h2>
                <p className="mt-0.5 text-xs text-muted">Gabungan status servis & dokumen</p>
              </div>
              <CalendarClock className="h-4.5 w-4.5 text-slate-300" />
            </div>
            <HealthDonut data={data} />
          </section>

          <section className="card p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-[15px] font-bold tracking-[-0.01em] text-pine-950">Sebaran per Cabang</h2>
                <p className="mt-0.5 text-xs text-muted">
                  {seesAll ? "Seluruh cabang operasional" : `Cakupan cabang ${user.branchName ?? "—"}`}
                </p>
              </div>
            </div>
            <ul className="space-y-4">
              {data.branchStats.map((b) => {
                const total = Math.max(b.total, 1);
                return (
                  <li key={b.branchId}>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="rounded-md bg-pine-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-pine-700">{b.branchCode}</span>
                        <span className="truncate text-[13px] font-semibold text-pine-950">{b.branchName}</span>
                      </div>
                      <span className="shrink-0 font-mono text-xs font-semibold text-muted">{b.total} unit</span>
                    </div>
                    <div className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-[#edf1ec]">
                      {b.overdue > 0 && <span className="h-full bg-rose-500" style={{ width: `${(b.overdue / total) * 100}%` }} />}
                      {b.dueSoon > 0 && <span className="h-full bg-amber-400" style={{ width: `${(b.dueSoon / total) * 100}%` }} />}
                      {b.ok > 0 && <span className="h-full bg-pine-600" style={{ width: `${(b.ok / total) * 100}%` }} />}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted">
                      <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-rose-500" />{b.overdue} overdue</span>
                      <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-amber-400" />{b.dueSoon} dekat</span>
                      <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-pine-600" />{b.ok} aman</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          {data.totalVehicles > 0 && (
            <div className="flex items-center gap-3 rounded-2xl border border-dashed border-[#cfdad2] bg-white/60 px-4 py-3.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-lime-accent text-pine-950">
                <CheckCircle2 className="h-4 w-4" />
              </span>
              <p className="text-xs leading-relaxed text-muted">
                <span className="font-bold text-pine-900">{data.healthyVehicles} dari {data.totalVehicles} kendaraan</span>{" "}
                berada dalam kondisi aman pada {formatDate(today, "long")}.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
