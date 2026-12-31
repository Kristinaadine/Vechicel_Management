"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import {
  AlertCircle,
  Camera,
  CameraOff,
  ChevronRight,
  HelpCircle,
  History,
  ImageUp,
  Keyboard,
  Loader2,
  QrCode,
  ScanLine,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { Pill, Plate } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { AlertBanner, Input } from "@/components/ui/Form";
import { PageHeader } from "@/components/ui/PageHeader";
import { apiRequest, errorMessage } from "@/lib/client";
import { formatDateTime } from "@/lib/format";
import { SCAN_METHOD_LABELS } from "@/lib/labels";
import type { IScannerControls } from "@zxing/browser";
import type { BrowserQRCodeReader } from "@zxing/browser";
import type { ScanLogView, ScanMethod, SessionUser } from "@/lib/types";

type CameraState = "idle" | "starting" | "scanning" | "error";

function isLikelyToken(value: string): boolean {
  if (/^https?:\/\//i.test(value.trim())) return true;
  return /^[A-Za-z0-9_-]{12,64}$/.test(value.trim());
}

export function ScanClient({ user, recentScans }: { user: SessionUser; recentScans: ScanLogView[] }) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const readerRef = useRef<BrowserQRCodeReader | null>(null);
  const processingRef = useRef(false);
  const mountedRef = useRef(true);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [cameraState, setCameraState] = useState<CameraState>("idle");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [resolveError, setResolveError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [manualCode, setManualCode] = useState("");
  const [manualError, setManualError] = useState<string | undefined>(undefined);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const stopCamera = useCallback(() => {
    try {
      controlsRef.current?.stop();
    } catch {
      // ignore
    }
    controlsRef.current = null;
    const video = videoRef.current;
    const stream = video?.srcObject as MediaStream | null;
    if (stream) {
      for (const track of stream.getTracks()) track.stop();
      video!.srcObject = null;
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stopCamera();
    };
  }, [stopCamera]);

  const resolveCode = useCallback(
    async (code: string, via: ScanMethod) => {
      const trimmed = code.trim();
      if (!trimmed) return;
      if (processingRef.current) return;
      processingRef.current = true;
      setProcessing(true);
      setResolveError(null);
      try {
        const res = await apiRequest<{ token: string; plateNumber: string }>("/api/scan", {
          method: "POST",
          body: { code: trimmed, via },
        });
        // Scan already logged by the API; the passport page only displays the live data.
        router.push(`/scan/${res.token}?via=${via}`);
      } catch (error) {
        if (!mountedRef.current) return;
        setResolveError(errorMessage(error));
        processingRef.current = false;
        setProcessing(false);
      }
    },
    [router],
  );

  const startCamera = useCallback(async () => {
    if (cameraState === "starting" || cameraState === "scanning") return;
    setCameraError(null);
    setResolveError(null);
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setCameraState("error");
      setCameraError(
        "Browser ini tidak mendukung akses kamera, atau halaman dibuka melalui koneksi tidak aman (gunakan HTTPS atau localhost). Gunakan unggah foto QR atau input manual.",
      );
      return;
    }
    setCameraState("starting");
    try {
      const { BrowserQRCodeReader } = await import("@zxing/browser");
      const reader = new BrowserQRCodeReader(undefined, { delayBetweenScanAttempts: 220, delayBetweenScanSuccess: 900 });
      readerRef.current = reader;
      const video = videoRef.current;
      if (!video) throw new Error("Elemen video tidak tersedia.");
      const controls = await reader.decodeFromConstraints(
        { audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } } },
        video,
        (result) => {
          if (result) {
            // Stop scanning while the server resolves the code.
            const text = result.getText();
            if (!processingRef.current) {
              stopCamera();
              void resolveCode(text, "QR_CAMERA");
            }
          }
        },
      );
      controlsRef.current = controls;
      if (!mountedRef.current) {
        try {
          controls.stop();
        } catch {
          // ignore
        }
        return;
      }
      setCameraState("scanning");
    } catch (error) {
      stopCamera();
      setCameraState("error");
      const name = error instanceof Error ? error.name : "";
      if (name === "NotAllowedError" || name === "SecurityError") {
        setCameraError(
          "Izin kamera ditolak. Aktifkan izin kamera untuk situs ini di pengaturan browser, lalu coba lagi — atau gunakan unggah foto QR / input manual.",
        );
      } else if (name === "NotFoundError" || name === "OverconstrainedError" || name === "DevicesNotFoundError") {
        setCameraError(
          "Kamera tidak ditemukan pada perangkat ini. Gunakan unggah foto QR atau input nomor polisi secara manual.",
        );
      } else if (name === "NotReadableError") {
        setCameraError("Kamera sedang digunakan aplikasi lain. Tutup aplikasi tersebut lalu coba lagi.");
      } else {
        setCameraError("Kamera tidak dapat diakses. Gunakan unggah foto QR atau input manual di samping.");
      }
    }
  }, [cameraState, resolveCode, stopCamera]);

  function handleStopCamera() {
    stopCamera();
    setCameraState("idle");
  }

  function handleManualSubmit(e: FormEvent) {
    e.preventDefault();
    const value = manualCode.trim();
    if (value.length < 2) {
      setManualError("Masukkan nomor polisi, kode QR, atau tautan QR terlebih dahulu.");
      return;
    }
    setManualError(undefined);
    const via: ScanMethod = isLikelyToken(value) ? "MANUAL_TOKEN" : "MANUAL_PLATE";
    void resolveCode(value, via);
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setUploadError("File harus berupa gambar (JPG, PNG, atau WebP).");
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      setUploadError("Ukuran gambar terlalu besar (maksimal 12 MB).");
      return;
    }
    setUploading(true);
    setUploadError(null);
    setResolveError(null);
    const objectUrl = URL.createObjectURL(file);
    try {
      const { BrowserQRCodeReader } = await import("@zxing/browser");
      const reader = readerRef.current ?? new BrowserQRCodeReader();
      const result = await reader.decodeFromImageUrl(objectUrl);
      const text = result.getText();
      await resolveCode(text, "QR_UPLOAD");
    } catch {
      if (mountedRef.current) {
        setUploadError("QR code tidak terbaca dari gambar. Pastikan QR terlihat jelas, tidak terpotong, dan pencahayaan cukup.");
      }
    } finally {
      URL.revokeObjectURL(objectUrl);
      if (mountedRef.current) setUploading(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={
          <>
            <ScanLine className="h-3.5 w-3.5" />
            Identifikasi Kendaraan
          </>
        }
        title="Scan QR Kendaraan"
        description="Pindai stiker QR Vehicle Passport untuk membuka data live kendaraan, lalu perbarui odometer, catat servis, atau laporkan masalah sesuai hak akses Anda."
        actions={
          <Pill tone="dark" dot>
            {user.name} · {user.branchName ?? "Semua cabang"}
          </Pill>
        }
      />

      {resolveError && (
        <AlertBanner
          tone="danger"
          icon={<AlertCircle className="h-5 w-5" />}
          title="Kendaraan tidak dapat diidentifikasi"
          className="items-center"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{resolveError}</span>
            <button
              type="button"
              onClick={() => setResolveError(null)}
              className="inline-flex cursor-pointer items-center gap-1 text-xs font-bold underline underline-offset-2"
            >
              <X className="h-3 w-3" /> Tutup
            </button>
          </div>
        </AlertBanner>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        {/* Camera */}
        <section className="relative overflow-hidden rounded-3xl bg-pine-950 p-4 text-white shadow-[0_34px_80px_-38px_rgba(7,27,28,0.8)] sm:p-5">
          <div className="pointer-events-none absolute inset-0">
            <div className="absolute -left-20 -top-20 h-64 w-64 rounded-full bg-pine-600/30 blur-[90px]" />
            <div className="absolute -bottom-28 right-[-10%] h-72 w-72 rounded-full bg-[#3c5d17]/35 blur-[100px]" />
          </div>

          <div className="relative z-10 mb-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-lime-accent text-pine-950">
                <Camera className="h-4.5 w-4.5" />
              </span>
              <div>
                <h2 className="text-[14.5px] font-bold leading-tight">Kamera Pemindai</h2>
                <p className="text-[11.5px] text-white/50">
                  {cameraState === "scanning" ? "Mencari QR code…" : cameraState === "starting" ? "Menyiapkan kamera…" : "Arahkan ke stiker QR di kendaraan"}
                </p>
              </div>
            </div>
            {cameraState === "scanning" && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/15 px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-[0.1em] text-rose-200 ring-1 ring-inset ring-rose-400/30">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-400" />
                Live
              </span>
            )}
          </div>

          <div className="relative z-10 aspect-[4/3] w-full overflow-hidden rounded-2xl bg-black/70 ring-1 ring-inset ring-white/10 sm:aspect-[16/11]">
            {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
            <video
              ref={videoRef}
              className={clsx("h-full w-full object-cover transition-opacity duration-300", cameraState === "scanning" || cameraState === "starting" ? "opacity-100" : "opacity-0")}
              muted
              playsInline
            />

            {/* Idle overlay */}
            {cameraState === "idle" && (
              <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
                <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/[0.07] text-lime-accent ring-1 ring-inset ring-white/10">
                  <QrCode className="h-8 w-8" />
                </span>
                <p className="mt-4 text-[15px] font-bold">Kamera belum aktif</p>
                <p className="mt-1 max-w-xs text-xs leading-relaxed text-white/50">
                  Aktifkan kamera belakang untuk memindai QR secara langsung. Diizinkan browser saat diminta.
                </p>
                <Button variant="accent" size="md" className="mt-4" onClick={startCamera}>
                  <Camera className="h-4 w-4" />
                  Aktifkan Kamera
                </Button>
              </div>
            )}

            {/* Starting overlay */}
            {cameraState === "starting" && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-pine-950/70 px-6 text-center">
                <Loader2 className="h-8 w-8 animate-spin text-lime-accent" />
                <p className="mt-3 text-sm font-semibold">Menyiapkan kamera…</p>
                <p className="mt-1 text-xs text-white/50">Jika browser meminta izin kamera, pilih “Izinkan”.</p>
              </div>
            )}

            {/* Scanning overlay: frame + animated line */}
            {cameraState === "scanning" && (
              <>
                <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_38%,rgba(4,16,17,0.62)_100%)]" />
                <div className="pointer-events-none absolute left-1/2 top-1/2 aspect-square w-[62%] max-w-[280px] -translate-x-1/2 -translate-y-1/2">
                  <span className="absolute left-0 top-0 h-8 w-8 rounded-tl-xl border-l-[3px] border-t-[3px] border-lime-accent" />
                  <span className="absolute right-0 top-0 h-8 w-8 rounded-tr-xl border-r-[3px] border-t-[3px] border-lime-accent" />
                  <span className="absolute bottom-0 left-0 h-8 w-8 rounded-bl-xl border-b-[3px] border-l-[3px] border-lime-accent" />
                  <span className="absolute bottom-0 right-0 h-8 w-8 rounded-br-xl border-b-[3px] border-r-[3px] border-lime-accent" />
                  <span className="scan-line absolute inset-x-3 h-0.5 rounded-full bg-lime-accent shadow-[0_0_18px_2px_rgba(200,241,105,0.85)]" />
                </div>
                <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center bg-gradient-to-t from-black/70 to-transparent px-4 pb-4 pt-10">
                  <p className="rounded-full bg-black/45 px-3.5 py-1.5 text-[11.5px] font-semibold text-white/85 backdrop-blur-sm">
                    Arahkan kamera ke QR code kendaraan
                  </p>
                </div>
              </>
            )}

            {processing && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-pine-950/80 px-6 text-center backdrop-blur-sm">
                <Loader2 className="h-8 w-8 animate-spin text-lime-accent" />
                <p className="mt-3 text-sm font-bold">Mengidentifikasi kendaraan…</p>
                <p className="mt-1 text-xs text-white/55">Memeriksa token QR dan cakupan cabang Anda.</p>
              </div>
            )}
          </div>

          {cameraState === "error" && cameraError && (
            <div className="relative z-10 mt-4 flex items-start gap-3 rounded-2xl border border-rose-400/25 bg-rose-500/10 px-4 py-3.5 text-[12.5px] leading-relaxed text-rose-100">
              <CameraOff className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="font-bold text-white">Kamera tidak dapat digunakan</p>
                <p className="mt-0.5 text-rose-100/80">{cameraError}</p>
                <button
                  type="button"
                  onClick={startCamera}
                  className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-bold text-white ring-1 ring-inset ring-white/15 transition hover:bg-white/15"
                >
                  <Camera className="h-3.5 w-3.5" />
                  Coba Aktifkan Lagi
                </button>
              </div>
            </div>
          )}

          {cameraState === "scanning" && (
            <div className="relative z-10 mt-4 flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11.5px] leading-relaxed text-white/50">
                Pastikan stiker QR bersih dan tidak silau. Pemindaian berhenti otomatis setelah QR terbaca.
              </p>
              <Button variant="dark" size="sm" onClick={handleStopCamera}>
                <CameraOff className="h-3.5 w-3.5" />
                Hentikan Kamera
              </Button>
            </div>
          )}
        </section>

        {/* Alternatives */}
        <div className="space-y-5">
          {/* Manual input */}
          <section className="card p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-pine-50 text-pine-800">
                <Keyboard className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-[15px] font-bold text-pine-950">Input Manual</h2>
                <p className="mt-0.5 text-xs leading-relaxed text-muted">
                  Kamera tidak tersedia? Ketik nomor polisi kendaraan atau tempel kode/tautan QR dari stiker.
                </p>
              </div>
            </div>
            <form onSubmit={handleManualSubmit} className="mt-4 space-y-3" noValidate>
              <Input
                label="Nomor polisi / kode QR / tautan"
                id="scan-manual"
                value={manualCode}
                onChange={(e) => {
                  setManualCode(e.target.value);
                  setManualError(undefined);
                }}
                placeholder="Contoh: B 1284 KZJ"
                error={manualError}
                hint="Nomor polisi tidak peka huruf besar/kecil dan spasi."
                className="font-mono"
                autoComplete="off"
                autoCapitalize="characters"
              />
              <Button type="submit" variant="primary" size="md" className="w-full" loading={processing && !uploading && cameraState !== "starting"}>
                {!(processing && !uploading && cameraState !== "starting") && <ScanLine className="h-4 w-4" />}
                Identifikasi Kendaraan
              </Button>
            </form>

            <div className="mt-5 border-t border-line pt-4">
              <p className="mb-2.5 text-[11px] font-bold uppercase tracking-[0.12em] text-muted">Atau unggah foto QR</p>
              <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading || processing}
                className="flex w-full cursor-pointer items-center gap-3 rounded-2xl border border-dashed border-[#c7d3c9] bg-[#fafbf9] px-4 py-3.5 text-left transition hover:border-pine-400 hover:bg-pine-50/40 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-pine-700 ring-1 ring-inset ring-line">
                  {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageUp className="h-4 w-4" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-bold text-pine-950">{uploading ? "Membaca QR dari gambar…" : "Pilih gambar QR"}</span>
                  <span className="mt-0.5 block text-[11px] text-muted">JPG, PNG, atau WebP — QR harus terlihat jelas.</span>
                </span>
              </button>
              {uploadError && (
                <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-rose-600" role="alert">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  {uploadError}
                </p>
              )}
            </div>
          </section>

          {/* Tips */}
          <section className="rounded-2xl border border-line bg-white/70 p-5">
            <h3 className="flex items-center gap-2 text-[13px] font-bold text-pine-950">
              <Sparkles className="h-4 w-4 text-pine-600" />
              Tips pemindaian di lapangan
            </h3>
            <ul className="mt-3 space-y-2 text-[12px] leading-relaxed text-muted">
              <li className="flex gap-2">
                <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-pine-500" />
                Jaga jarak 15–25 cm antara kamera dan stiker QR, pastikan seluruh kotak QR masuk bingkai.
              </li>
              <li className="flex gap-2">
                <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-pine-500" />
                Bila stiker kotor atau rusak, gunakan nomor polisi di input manual.
              </li>
              <li className="flex gap-2">
                <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-pine-500" />
                Security Gate hanya dapat mengakses kendaraan operasional di cabangnya sendiri.
              </li>
            </ul>
            <div className="mt-4 flex items-center gap-2 border-t border-line pt-3.5 text-[11.5px] text-muted">
              <HelpCircle className="h-3.5 w-3.5 shrink-0 text-pine-600" />
              Kamera membutuhkan HTTPS atau localhost. Belum punya aplikasi? Gunakan mode unggah gambar.
            </div>
          </section>
        </div>
      </div>

      {/* Recent scans */}
      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
          <div>
            <h2 className="flex items-center gap-2 text-[15px] font-bold tracking-[-0.01em] text-pine-950">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-pine-50 text-pine-700">
                <History className="h-4 w-4" />
              </span>
              Pemindaian Terakhir
            </h2>
            <p className="mt-1 pl-9 text-xs text-muted">Riwayat scan QR dan identifikasi manual terbaru dalam cakupan Anda.</p>
          </div>
          <span className="text-[11px] font-semibold text-muted">{recentScans.length} terakhir</span>
        </div>
        {recentScans.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-10 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-pine-50 text-pine-600">
              <ScanLine className="h-6 w-6" />
            </span>
            <p className="mt-3 text-sm font-bold text-pine-950">Belum ada pemindaian</p>
            <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted">
              Pemindaian QR, unggah gambar, maupun identifikasi manual yang berhasil akan tercatat di sini beserta petugasnya.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#eef1ec]">
            {recentScans.map((s) => (
              <li key={s.id}>
                <Link href={`/vehicles/${s.vehicleId}`} className="group flex items-center gap-3.5 px-5 py-3.5 transition hover:bg-[#f8faf6] sm:px-6">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-pine-50 text-pine-700">
                    <ScanLine className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <Plate value={s.plateNumber ?? "—"} size="sm" />
                      <p className="truncate text-[13.5px] font-bold text-pine-950">
                        {s.brand} {s.model}
                      </p>
                      <span className="text-[11px] font-medium text-muted">{s.branchName}</span>
                    </div>
                    <p className="mt-1 text-[11.5px] text-muted">
                      {s.method ? SCAN_METHOD_LABELS[s.method] : "Scan"} · {s.userName ?? "Pengguna tidak diketahui"}
                    </p>
                  </div>
                  <span className="hidden shrink-0 text-right text-[11px] text-muted sm:block">{formatDateTime(s.createdAt)}</span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-pine-700" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="flex items-start gap-2 rounded-2xl border border-dashed border-[#cfdad2] bg-white/70 px-4 py-3.5 text-xs leading-relaxed text-muted">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-pine-600" />
        QR code hanya berisi tautan dengan token acak — tidak ada data pribadi atau odometer yang tertanam di dalamnya. Seluruh informasi yang tampil diambil live dari database sesuai hak akses dan cabang Anda.
      </p>
    </div>
  );
}
