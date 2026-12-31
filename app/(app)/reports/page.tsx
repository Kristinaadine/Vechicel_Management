import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import clsx from "clsx";
import {
  ArrowUpRight,
  BarChart3,
  Building2,
  CalendarCheck2,
  CarFront,
  ChevronRight,
  Download,
  FileSpreadsheet,
  FileText,
  PieChart,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import { HealthBadge, MaintenanceBadge, Plate } from "@/components/ui/Badge";
import { LinkButton } from "@/components/ui/LinkButton";
import { EmptyState, PageHeader, ProgressBar } from "@/components/ui/PageHeader";
import { formatDate, formatDateTime, formatNumber } from "@/lib/format";
import { canViewReports } from "@/lib/permissions";
import { requirePageUser } from "@/lib/page-auth";
import { getReportData } from "@/lib/queries";

export const metadata: Metadata = { title: "Laporan" };

const EXPORTS = [
  {
    type: "fleet",
    title: "Laporan Armada Lengkap",
    desc: "Seluruh kendaraan: identitas, cabang, pengguna, odometer, jadwal servis, status dokumen, dan kesehatan armada.",
    icon: CarFront,
    columns: "28 kolom",
  },
  {
    type: "maintenance",
    title: "Laporan Pemeliharaan",
    desc: "Prioritas servis: odometer vs target, sisa km & hari, status servis, servis terakhir, tindak lanjut aktif, dan masalah terbuka.",
    icon: Wrench,
    columns: "15 kolom",
  },
  {
    type: "documents",
    title: "Laporan Dokumen",
    desc: "Masa berlaku STNK, pajak, asuransi, dan uji kir beserta sisa hari, status, dan pengaturan pengingat.",
    icon: FileText,
    columns: "11 kolom",
  },
] as const;

export default async function ReportsPage() {
  const user = await requirePageUser("/reports");
  if (!canViewReports(user)) redirect("/dashboard");

  const data = getReportData(user);
  const todayLabel = formatDate(data.generatedAt.slice(0, 10), "long");
  const nonInactiveTotal = Math.max(data.totalVehicles, 1);

  const kpis = [
    {
      label: "Total Kendaraan",
      value: formatNumber(data.totalVehicles),
      sub: `${data.operationalCount} operasional · ${data.logisticCount} logistik · ${data.personalCount} pribadi`,
      icon: CarFront,
      wrap: "bg-pine-50 text-pine-800",
      accent: "bg-pine-600",
    },
    {
      label: "Kepatuhan Pemeliharaan",
      value: `${data.maintenanceCompliancePct}%`,
      sub: "Kendaraan tanpa servis overdue",
      icon: Wrench,
      wrap: "bg-sky-50 text-sky-600",
      accent: "bg-sky-500",
    },
    {
      label: "Kepatuhan Dokumen",
      value: `${data.documentCompliancePct}%`,
      sub: "Kendaraan tanpa dokumen kedaluwarsa",
      icon: FileText,
      wrap: "bg-amber-50 text-amber-600",
      accent: "bg-amber-400",
    },
    {
      label: "Perlu Perhatian",
      value: formatNumber(data.priorityVehicles.length),
      sub: "Kendaraan overdue atau mendekati jatuh tempo",
      icon: ShieldCheck,
      wrap: "bg-rose-50 text-rose-600",
      accent: "bg-rose-500",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={
          <>
            <BarChart3 className="h-3.5 w-3.5" />
            Laporan &amp; Ekspor Data
          </>
        }
        title="Laporan Armada"
        description="Ringkasan kepatuhan pemeliharaan dan dokumen lintas cabang, siap diekspor ke CSV untuk rapat manajemen atau audit internal."
        actions={
          <>
            <LinkButton href="/dashboard" variant="secondary" size="md">
              Kembali ke Dashboard
            </LinkButton>
            <a href="/api/reports/export?type=fleet" className="inline-flex h-10.5 shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-pine-900 px-4 text-sm font-semibold text-white shadow-[0_10px_24px_-14px_rgba(14,42,43,0.9)] transition hover:bg-pine-800">
              <Download className="h-4 w-4" />
              Ekspor Armada (CSV)
            </a>
          </>
        }
      />

      {/* KPI cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k) => (
          <div key={k.label} className="card relative overflow-hidden p-5">
            <span className={`absolute inset-x-0 top-0 h-1 ${k.accent} opacity-80`} />
            <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${k.wrap}`}>
              <k.icon className="h-5 w-5" />
            </span>
            <p className="mt-4 text-[32px] font-extrabold leading-none tracking-[-0.045em] text-pine-950">{k.value}</p>
            <p className="mt-1.5 text-[13.5px] font-bold text-pine-900">{k.label}</p>
            <p className="mt-0.5 text-xs text-muted">{k.sub}</p>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Branch performance */}
        <section className="card overflow-hidden xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
            <div>
              <h2 className="flex items-center gap-2 text-[15px] font-bold tracking-[-0.01em] text-pine-950">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-pine-50 text-pine-700">
                  <Building2 className="h-4 w-4" />
                </span>
                Kepatuhan per Cabang
              </h2>
              <p className="mt-1 pl-9 text-xs text-muted">Perbandingan jumlah kendaraan aman, mendekati jatuh tempo, dan overdue di setiap cabang.</p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f4f7f2] px-3 py-1.5 text-[11px] font-bold text-pine-800">
              <CalendarCheck2 className="h-3.5 w-3.5" />
              {todayLabel}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="data-table min-w-[720px]">
              <thead>
                <tr>
                  <th>Cabang</th>
                  <th className="text-right">Total</th>
                  <th className="text-right">Operasional</th>
                  <th className="text-right">Logistik</th>
                  <th className="text-right">Pribadi</th>
                  <th className="text-right">Overdue</th>
                  <th className="text-right">Dekat</th>
                  <th>Kepatuhan Kesehatan</th>
                </tr>
              </thead>
              <tbody>
                {data.branches.map((b) => {
                  const pct = b.total > 0 ? Math.round((b.ok / b.total) * 100) : 0;
                  const level = b.total === 0 ? "UNKNOWN" : b.overdue > 0 ? "DUE_SOON" : "OK";
                  return (
                    <tr key={b.branchId}>
                      <td>
                        <div className="flex items-center gap-2.5">
                          <span className="rounded-md bg-pine-50 px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-pine-700">{b.branchCode}</span>
                          <span className="text-[13.5px] font-bold text-pine-950">{b.branchName}</span>
                        </div>
                      </td>
                      <td className="text-right font-mono text-[13px] font-semibold text-pine-950">{b.total}</td>
                      <td className="text-right font-mono text-[13px] text-slate-600">{b.operational}</td>
                      <td className="text-right font-mono text-[13px] text-slate-600">{b.logistic}</td>
                      <td className="text-right font-mono text-[13px] text-slate-600">{b.personal}</td>
                      <td className={clsx("text-right font-mono text-[13px] font-semibold", b.overdue > 0 ? "text-rose-600" : "text-slate-400")}>{b.overdue}</td>
                      <td className={clsx("text-right font-mono text-[13px] font-semibold", b.dueSoon > 0 ? "text-amber-600" : "text-slate-400")}>{b.dueSoon}</td>
                      <td className="min-w-[170px]">
                        <div className="flex items-center gap-2.5">
                          <ProgressBar value={pct / 100} level={level} className="h-2 flex-1" />
                          <span className="w-10 shrink-0 text-right font-mono text-xs font-semibold text-pine-950">{pct}%</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-line px-5 py-3.5 text-[11.5px] text-muted sm:px-6">
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-pine-600" /> Aman</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-amber-400" /> Jatuh tempo dekat</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-rose-500" /> Overdue</span>
            <span className="ml-auto">Persentase = kendaraan berstatus aman / total kendaraan cabang.</span>
          </div>
        </section>

        {/* Ownership split */}
        <section className="card p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="flex items-center gap-2 text-[15px] font-bold tracking-[-0.01em] text-pine-950">
                <PieChart className="h-4 w-4 text-pine-700" />
                Komposisi Kepemilikan
              </h2>
              <p className="mt-0.5 text-xs text-muted">Distribusi kendaraan operasional dan pribadi</p>
            </div>
          </div>

          <div className="mt-5 space-y-4">
            <div>
              <div className="mb-1.5 flex items-center justify-between text-[13px]">
                <span className="font-semibold text-pine-950">Operasional</span>
                <span className="font-mono text-xs font-semibold text-slate-600">
                  {data.operationalCount} unit · {Math.round((data.operationalCount / nonInactiveTotal) * 100)}%
                </span>
              </div>
              <ProgressBar value={data.operationalCount / nonInactiveTotal} level="OK" className="h-2.5" />
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between text-[13px]">
                <span className="font-semibold text-pine-950">Logistik</span>
                <span className="font-mono text-xs font-semibold text-slate-600">
                  {data.logisticCount} unit · {Math.round((data.logisticCount / nonInactiveTotal) * 100)}%
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#edf1ec]">
                <div className="h-full rounded-full bg-amber-500 transition-all duration-700" style={{ width: `${Math.max(2, Math.round((data.logisticCount / nonInactiveTotal) * 100))}%` }} />
              </div>
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between text-[13px]">
                <span className="font-semibold text-pine-950">Pribadi</span>
                <span className="font-mono text-xs font-semibold text-slate-600">
                  {data.personalCount} unit · {Math.round((data.personalCount / nonInactiveTotal) * 100)}%
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#edf1ec]">
                <div className="h-full rounded-full bg-violet-500 transition-all duration-700" style={{ width: `${Math.max(2, Math.round((data.personalCount / nonInactiveTotal) * 100))}%` }} />
              </div>
            </div>
          </div>

          <dl className="mt-6 space-y-2.5 border-t border-line pt-4 text-[13px]">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted">Total unit terdaftar</dt>
              <dd className="font-mono font-semibold text-pine-950">{formatNumber(data.totalVehicles)}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted">Kepatuhan pemeliharaan</dt>
              <dd className="font-mono font-semibold text-pine-950">{data.maintenanceCompliancePct}%</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted">Kepatuhan dokumen</dt>
              <dd className="font-mono font-semibold text-pine-950">{data.documentCompliancePct}%</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted">Dibuat</dt>
              <dd className="text-right text-xs font-medium text-slate-600">{formatDateTime(data.generatedAt)} WIB</dd>
            </div>
          </dl>

          <div className="mt-5 rounded-2xl bg-pine-950 px-4 py-4 text-white">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-lime-accent">Cakupan laporan</p>
            <p className="mt-1.5 text-[13px] leading-relaxed text-white/70">
              {user.role === "MANAGEMENT" ? "Anda melihat data seluruh cabang." : "Anda melihat data seluruh cabang sebagai Administrator."} Angka dihitung secara live dari database saat halaman ini dibuka.
            </p>
          </div>
        </section>
      </div>

      {/* Priority vehicles */}
      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
          <div>
            <h2 className="flex items-center gap-2 text-[15px] font-bold tracking-[-0.01em] text-pine-950">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                <ShieldCheck className="h-4 w-4" />
              </span>
              Kendaraan Prioritas
            </h2>
            <p className="mt-1 pl-9 text-xs text-muted">Maksimal 12 kendaraan dengan status overdue atau jatuh tempo dekat, diurutkan berdasarkan urgensi.</p>
          </div>
          <Link href="/maintenance" className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-pine-700 transition hover:gap-1.5">
            Buka Pemeliharaan
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {data.priorityVehicles.length === 0 ? (
          <EmptyState
            icon={<ShieldCheck className="h-6 w-6" />}
            title="Tidak ada kendaraan prioritas"
            description="Seluruh kendaraan dalam cakupan Anda memiliki jadwal servis dan dokumen yang aman."
          />
        ) : (
          <>
            <div className="hidden overflow-x-auto lg:block">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Kendaraan</th>
                    <th>Cabang</th>
                    <th>Odometer</th>
                    <th>Status Servis</th>
                    <th>Dokumen</th>
                    <th>Kesehatan</th>
                    <th aria-label="Aksi" />
                  </tr>
                </thead>
                <tbody>
                  {data.priorityVehicles.map((v) => (
                    <tr key={v.id}>
                      <td>
                        <div className="flex items-center gap-2.5">
                          <Plate value={v.plateNumber} size="sm" />
                          <div className="min-w-0">
                            <Link href={`/vehicles/${v.id}`} className="block truncate text-[13px] font-bold text-pine-950 hover:text-pine-700">
                              {v.brand} {v.model}
                            </Link>
                            <p className="text-[11px] text-muted">{v.assignedUserName}</p>
                          </div>
                        </div>
                      </td>
                      <td className="text-[12.5px] font-medium text-slate-600">{v.branchName}</td>
                      <td className="whitespace-nowrap font-mono text-[12.5px] font-semibold text-pine-950">{formatNumber(v.currentOdometer)} km</td>
                      <td>
                        <MaintenanceBadge level={v.maintenance.level} />
                        <p className="mt-1 max-w-[180px] text-[11px] leading-snug text-muted">{v.maintenance.reason}</p>
                      </td>
                      <td>
                        <p className="text-[11.5px] font-medium text-slate-600">
                          {v.docsTotal === 0 ? "Tanpa dokumen" : v.docsExpired > 0 ? `${v.docsExpired} kedaluwarsa` : v.docsDueSoon > 0 ? `${v.docsDueSoon} segera habis` : "Berlaku"}
                        </p>
                        <p className="text-[11px] text-muted">{v.docsTotal} dokumen</p>
                      </td>
                      <td>
                        <HealthBadge level={v.health.level} />
                        <p className="mt-1 max-w-[180px] text-[11px] leading-snug text-muted">{v.health.reasons[0] ?? v.health.summary}</p>
                      </td>
                      <td className="text-right">
                        <Link href={`/vehicles/${v.id}`} className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-pine-50 hover:text-pine-700" aria-label={`Buka ${v.plateNumber}`}>
                          <ChevronRight className="h-4 w-4" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="divide-y divide-[#eef1ec] lg:hidden">
              {data.priorityVehicles.map((v) => (
                <li key={v.id}>
                  <Link href={`/vehicles/${v.id}`} className="block px-5 py-4 transition hover:bg-[#f8faf6]">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Plate value={v.plateNumber} size="sm" />
                        <p className="mt-1.5 truncate text-[13.5px] font-bold text-pine-950">
                          {v.brand} {v.model}
                        </p>
                        <p className="text-[11.5px] text-muted">
                          {v.branchName} · {formatNumber(v.currentOdometer)} km
                        </p>
                      </div>
                      <HealthBadge level={v.health.level} />
                    </div>
                    <p className="mt-2 text-[12px] leading-snug text-slate-600">{v.health.reasons[0] ?? v.health.summary}</p>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {/* Export center */}
      <section className="card overflow-hidden">
        <div className="border-b border-line px-5 py-4 sm:px-6">
          <h2 className="flex items-center gap-2 text-[15px] font-bold tracking-[-0.01em] text-pine-950">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-lime-accent text-pine-950">
              <FileSpreadsheet className="h-4 w-4" />
            </span>
            Pusat Ekspor CSV
          </h2>
          <p className="mt-1 pl-9 text-xs text-muted">File CSV menggunakan UTF-8 dengan BOM agar karakter Indonesia tampil sempurna di Microsoft Excel.</p>
        </div>
        <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6 xl:grid-cols-3">
          {EXPORTS.map((ex) => (
            <article key={ex.type} className="flex flex-col rounded-2xl border border-line bg-[#fbfcfa] p-5 transition hover:border-pine-200 hover:shadow-[0_18px_36px_-28px_rgba(14,42,43,0.4)]">
              <div className="flex items-start justify-between gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-pine-950 text-lime-accent">
                  <ex.icon className="h-5 w-5" />
                </span>
                <span className="rounded-full bg-white px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-[0.08em] text-pine-700 ring-1 ring-inset ring-line">
                  {ex.columns}
                </span>
              </div>
              <h3 className="mt-4 text-[15px] font-bold text-pine-950">{ex.title}</h3>
              <p className="mt-1.5 flex-1 text-[12.5px] leading-relaxed text-muted">{ex.desc}</p>
              <a
                href={`/api/reports/export?type=${ex.type}`}
                className="mt-4 inline-flex h-10.5 w-full items-center justify-center gap-2 rounded-xl border border-[#d5ded6] bg-white px-4 text-sm font-semibold text-pine-900 transition hover:border-pine-300 hover:bg-pine-50/60"
              >
                <Download className="h-4 w-4" />
                Unduh CSV
              </a>
            </article>
          ))}
        </div>
        <div className="border-t border-line bg-[#fafbf9] px-5 py-3.5 text-[11.5px] leading-relaxed text-muted sm:px-6">
          Ekspor hanya tersedia untuk peran Administrator / IT dan Management / Leader. Setiap file dihasilkan secara real-time dari data terbaru — termasuk perubahan yang baru saja dicatat tim lapangan.
        </div>
      </section>
    </div>
  );
}
