import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import QRCode from "qrcode";
import { ArrowLeft, Download, Printer, QrCode, ScanLine, ShieldCheck } from "lucide-react";
import { LogoMark } from "@/components/Logo";
import { buttonClasses } from "@/components/ui/Button";
import { ForbiddenError, NotFoundError } from "@/lib/errors";
import { formatNumber } from "@/lib/format";
import { OWNERSHIP_LABELS, VEHICLE_TYPE_LABELS } from "@/lib/labels";
import { getServerAppOrigin, scanUrl } from "@/lib/origin";
import { requirePageUser } from "@/lib/page-auth";
import { getVehicleDetail } from "@/lib/queries";
import { PrintButton } from "./PrintButton";

export const metadata: Metadata = {
  title: "Kartu QR Kendaraan",
  robots: { index: false, follow: false },
};

export default async function VehicleQrCardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requirePageUser(`/vehicles/${encodeURIComponent(id)}/qr`);
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) notFound();

  let vehicle;
  try {
    vehicle = getVehicleDetail(user, numericId);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    if (error instanceof ForbiddenError) redirect("/vehicles?forbidden=1");
    throw error;
  }

  const origin = await getServerAppOrigin();
  const url = scanUrl(origin, vehicle.qrToken);
  const qrDataUrl = await QRCode.toDataURL(url, {
    width: 720,
    margin: 1,
    errorCorrectionLevel: "M",
    color: { dark: "#0E2A2B", light: "#FFFFFF" },
  });

  return (
    <div className="print-page min-h-screen bg-paper pb-16">
      {/* Controls */}
      <header className="no-print border-b border-line bg-white/85 backdrop-blur">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <Link
            href={`/vehicles/${vehicle.id}?tab=qr`}
            className="inline-flex items-center gap-1.5 text-[13px] font-bold text-pine-800 transition hover:text-pine-600"
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali ke kendaraan
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`/api/vehicles/${vehicle.id}/qr?download=1&v=${vehicle.qrToken}`}
              className={buttonClasses("secondary", "md")}
            >
              <Download className="h-4 w-4" />
              Unduh PNG
            </a>
            <PrintButton />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 pt-8 sm:px-6">
        <div className="no-print mb-6 text-center">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-pine-600">Kartu QR Vehicle Passport</p>
          <h1 className="mt-1.5 text-[24px] font-extrabold tracking-[-0.03em] text-pine-950 sm:text-[28px]">
            Kartu stiker untuk {vehicle.plateNumber}
          </h1>
          <p className="mx-auto mt-2 max-w-xl text-[13px] leading-relaxed text-muted">
            Cetak pada stiker vinyl/kertas tahan air, tempel di kaca atau dasbor kendaraan. QR mengarah ke{" "}
            <span className="font-semibold text-pine-900">Vehicle Passport</span> yang selalu menampilkan data terbaru
            dari database — tidak ada data pribadi yang tertanam di dalam QR.
          </p>
        </div>

        {/* Printable label */}
        <div className="flex justify-center">
          <article
            className="print-card w-full max-w-[380px] overflow-hidden rounded-[28px] border border-[#d7e0d8] bg-white shadow-[0_30px_70px_-40px_rgba(7,27,28,0.55)]"
            style={{ WebkitPrintColorAdjust: "exact", printColorAdjust: "exact" }}
          >
            {/* Dark header band */}
            <div className="relative overflow-hidden bg-pine-950 px-6 pb-6 pt-5 text-white">
              <div className="bg-dots-dark pointer-events-none absolute inset-0 opacity-35" />
              <div
                className="pointer-events-none absolute -right-16 -top-20 h-48 w-48 rounded-full bg-[#3c5d17]/45 blur-[60px]"
                aria-hidden="true"
              />
              <div className="relative z-10 flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2.5">
                  <LogoMark size={34} />
                  <span className="flex flex-col leading-none">
                    <span className="text-[20px] font-extrabold tracking-[-0.04em]">
                      Vehi<span className="text-lime-accent">Q</span>
                    </span>
                    <span className="mt-1 text-[8.5px] font-bold uppercase tracking-[0.2em] text-white/55">
                      Vehicle Management
                    </span>
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-lime-accent/25 bg-lime-accent/10 px-2.5 py-1 text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-lime-accent">
                  <QrCode className="h-3 w-3" />
                  Vehicle Passport
                </span>
              </div>

              <div className="relative z-10 mt-5">
                <p className="text-[9.5px] font-bold uppercase tracking-[0.18em] text-white/45">Nomor Polisi</p>
                <p className="mt-1.5 inline-flex rounded-xl bg-[#0d1c1d] px-3.5 py-2 font-mono text-[26px] font-bold uppercase leading-none tracking-[0.06em] text-white ring-1 ring-inset ring-white/20">
                  {vehicle.plateNumber}
                </p>
                <p className="mt-3 text-[15px] font-bold leading-tight text-white">
                  {vehicle.brand} {vehicle.model}
                  {vehicle.variant ? <span className="font-semibold text-white/50"> · {vehicle.variant}</span> : null}
                </p>
                <p className="mt-1 text-[11.5px] text-white/55">
                  {vehicle.year} · {VEHICLE_TYPE_LABELS[vehicle.vehicleType]}
                  {vehicle.color ? ` · ${vehicle.color}` : ""}
                </p>
              </div>
            </div>

            {/* QR + instruction */}
            <div className="px-6 pb-6 pt-5 text-center">
              <div className="relative mx-auto w-[232px] max-w-full">
                <div className="rounded-2xl border border-[#dfe7df] bg-white p-3 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.6)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrDataUrl}
                    alt={`QR code Vehicle Passport untuk ${vehicle.plateNumber}`}
                    width={208}
                    height={208}
                    className="block h-auto w-full"
                  />
                </div>
                <span className="absolute -bottom-2 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-pine-950 px-3 py-1 text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-lime-accent shadow-md">
                  <ScanLine className="h-3 w-3" />
                  Scan Saya
                </span>
              </div>

              <p className="mt-7 text-[14.5px] font-extrabold leading-snug tracking-[-0.01em] text-pine-950">
                Pindai untuk melihat passport kendaraan
              </p>
              <p className="mx-auto mt-1.5 max-w-[270px] text-[11.5px] leading-relaxed text-muted">
                Odometer, jadwal servis, dokumen, dan laporan masalah — selalu data terbaru. Gunakan kamera ponsel atau
                menu <span className="font-semibold text-pine-900">Scan QR</span> di aplikasi VehiQ.
              </p>

              <div className="mt-4 rounded-xl border border-dashed border-[#c9d4cb] bg-[#f8faf7] px-3.5 py-2.5">
                <p className="text-[8.5px] font-bold uppercase tracking-[0.16em] text-muted">Tautan passport</p>
                <p className="mt-1 break-all font-mono text-[9.5px] leading-relaxed text-pine-800">{url}</p>
              </div>
            </div>

            {/* Footer meta */}
            <div className="flex items-center justify-between gap-3 border-t border-line bg-[#fafbf9] px-6 py-3.5">
              <div className="min-w-0">
                <p className="text-[8.5px] font-bold uppercase tracking-[0.14em] text-muted">Cabang</p>
                <p className="mt-0.5 truncate text-[12px] font-bold text-pine-950">{vehicle.branchName}</p>
              </div>
              <div className="min-w-0 text-center">
                <p className="text-[8.5px] font-bold uppercase tracking-[0.14em] text-muted">Kepemilikan</p>
                <p className="mt-0.5 truncate text-[12px] font-bold text-pine-950">{OWNERSHIP_LABELS[vehicle.ownershipType]}</p>
              </div>
              <div className="min-w-0 text-right">
                <p className="text-[8.5px] font-bold uppercase tracking-[0.14em] text-muted">Odometer</p>
                <p className="mt-0.5 truncate font-mono text-[12px] font-bold text-pine-950">
                  {formatNumber(vehicle.currentOdometer)} km
                </p>
              </div>
            </div>
          </article>
        </div>

        <div className="no-print mx-auto mt-8 flex max-w-xl flex-col items-center gap-2 text-center">
          <p className="inline-flex items-center gap-1.5 text-[11.5px] text-muted">
            <ShieldCheck className="h-3.5 w-3.5 text-pine-600" />
            Token QR: <span className="font-mono font-semibold text-pine-800">{vehicle.qrToken.slice(0, 6)}••••••••••</span>
            {" · "}rotasi token kapan saja dari tab QR &amp; Scan bila stiker hilang atau bocor.
          </p>
          <p className="inline-flex items-center gap-1.5 text-[11.5px] text-muted">
            <Printer className="h-3.5 w-3.5 text-pine-600" />
            Tips cetak: pilih ukuran kertas A4, skala 100%, aktifkan “Print background graphics” agar warna gelap tercetak.
          </p>
        </div>
      </main>
    </div>
  );
}
