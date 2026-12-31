"use client";

import { useMemo, useState, type FormEvent } from "react";
import clsx from "clsx";
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  BellRing,
  Building2,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  LockKeyhole,
  QrCode,
  ScanLine,
  ShieldCheck,
  Smartphone,
  Wrench,
} from "lucide-react";
import { Logo } from "@/components/Logo";
import { Plate } from "@/components/ui/Badge";
import { AlertBanner, Input } from "@/components/ui/Form";
import type { Role } from "@/lib/types";

const DEMO_PASSWORD = "Vehiq#2026";

const DEMO_ACCOUNTS: {
  role: Role;
  label: string;
  name: string;
  email: string;
  icon: typeof ShieldCheck;
  iconWrap: string;
}[] = [
  {
    role: "ADMIN",
    label: "Administrator / IT",
    name: "Raka Pradipta",
    email: "admin@vehiq.id",
    icon: ShieldCheck,
    iconWrap: "bg-pine-900 text-lime-accent",
  },
  {
    role: "GATE",
    label: "Security Gate",
    name: "Yusuf Hidayat",
    email: "gate@vehiq.id",
    icon: ScanLine,
    iconWrap: "bg-sky-100 text-sky-700",
  },
  {
    role: "BRANCH_ADMIN",
    label: "Branch Administrator",
    name: "Sinta Maharani",
    email: "branch@vehiq.id",
    icon: Building2,
    iconWrap: "bg-amber-100 text-amber-700",
  },
  {
    role: "MANAGEMENT",
    label: "Management / Leader",
    name: "Dewi Anggraini",
    email: "mgmt@vehiq.id",
    icon: BarChart3,
    iconWrap: "bg-violet-100 text-violet-700",
  },
];

/** Decorative QR-style SVG for the login hero card (not a real, scannable code). */
function QrArt({ className }: { className?: string }) {
  const size = 21;
  const inFinder = (x: number, y: number) =>
    (x < 7 && y < 7) || (x >= size - 7 && y < 7) || (x < 7 && y >= size - 7);
  const finderOn = (lx: number, ly: number) => {
    if (lx === 0 || lx === 6 || ly === 0 || ly === 6) return true;
    if (lx >= 2 && lx <= 4 && ly >= 2 && ly <= 4) return true;
    return false;
  };

  const path = useMemo(() => {
    let d = "";
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        let on: boolean;
        if (inFinder(x, y)) {
          const lx = x < 7 ? x : size - 1 - x;
          const ly = y < 7 ? y : size - 1 - y;
          on = finderOn(lx, ly);
        } else if (x === 6 || y === 6) {
          on = (x + y) % 2 === 0;
        } else {
          on = (x * 11 + y * 17 + ((x * y) % 11)) % 7 < 3;
        }
        if (on) d += `M${x} ${y}h1v1h-1z`;
      }
    }
    return d;
  }, []);

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className={className} shapeRendering="crispEdges" aria-hidden="true">
      <rect width={size} height={size} fill="#ffffff" />
      <path d={path} fill="#0e2a2b" />
    </svg>
  );
}

export function LoginForm({ next }: { next: string }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function pickAccount(account: (typeof DEMO_ACCOUNTS)[number]) {
    setEmail(account.email);
    setPassword(DEMO_PASSWORD);
    setSelectedRole(account.role);
    setError(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (loading) return;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Gagal masuk. Silakan coba lagi.");
        setLoading(false);
        return;
      }
      window.location.assign(next);
    } catch {
      setError("Tidak dapat terhubung ke server. Periksa koneksi Anda lalu coba lagi.");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-dvh bg-[#f4f6f2] lg:grid lg:grid-cols-[1.06fr_0.94fr]">
      {/* ---------------- Left hero ---------------- */}
      <aside className="relative hidden overflow-hidden bg-pine-950 px-10 py-10 text-white lg:flex lg:flex-col xl:px-16 xl:py-12">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -left-32 top-1/4 h-[420px] w-[420px] rounded-full bg-pine-600/25 blur-[110px]" />
          <div className="absolute -bottom-40 right-[-10%] h-[520px] w-[520px] rounded-full bg-[#3c5d17]/40 blur-[130px]" />
          <div className="bg-dots-dark absolute inset-0 opacity-50 [mask-image:linear-gradient(to_bottom,black,transparent_75%)]" />
          <svg
            className="absolute -right-24 top-8 h-[560px] w-[560px] opacity-[0.09]"
            viewBox="0 0 560 560"
            fill="none"
            aria-hidden="true"
          >
            <circle cx="280" cy="280" r="200" stroke="white" strokeWidth="1.5" />
            <circle cx="280" cy="280" r="140" stroke="white" strokeWidth="1.5" strokeDasharray="3 10" />
            <circle cx="280" cy="280" r="270" stroke="white" strokeWidth="1.5" />
            <path d="M60 420C160 340 240 360 310 280C370 210 430 190 520 180" stroke="#C8F169" strokeWidth="2" strokeDasharray="8 12" />
          </svg>
        </div>

        <div className="relative z-10">
          <Logo variant="light" />
        </div>

        <div className="relative z-10 my-auto max-w-[560px] py-8">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-lime-accent/25 bg-lime-accent/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.13em] text-lime-accent">
            <QrCode className="h-3.5 w-3.5" />
            QR Vehicle Passport
          </div>
          <h1 className="text-[42px] font-extrabold leading-[1.04] tracking-[-0.045em] xl:text-[52px]">
            Armada tertata,
            <br />
            operasional{" "}
            <span className="relative inline-block text-lime-accent">
              tanpa drama.
              <svg
                className="absolute -bottom-2 left-0 h-2.5 w-full text-lime-accent/50"
                viewBox="0 0 220 10"
                preserveAspectRatio="none"
                fill="none"
                aria-hidden="true"
              >
                <path d="M3 7C50 2 150 2 217 6" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              </svg>
            </span>
          </h1>
          <p className="mt-6 max-w-[470px] text-[15px] leading-relaxed text-white/65">
            Satu QR untuk mengenali kendaraan, memperbarui odometer, dan memantau servis serta dokumen — sebelum
            jatuh tempo. Semua data operasional ada dalam satu sumber yang rapi.
          </p>

          {/* QR passport preview card */}
          <div className="relative mx-auto mt-10 w-full max-w-[430px] lg:mx-0">
            <div className="rotate-[-2deg] rounded-[26px] border border-white/12 bg-white/[0.065] p-4 shadow-[0_30px_70px_-25px_rgba(0,0,0,0.65)] backdrop-blur-xl transition-transform duration-500 hover:rotate-0 xl:p-5">
              <div className="mb-3.5 flex items-center justify-between px-1">
                <span className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-lime-accent/90">
                  <span className="flex h-5 w-5 items-center justify-center rounded-md bg-lime-accent text-pine-950">
                    <QrCode className="h-3 w-3" />
                  </span>
                  QR Vehicle Passport
                </span>
                <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-white/45">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-lime-accent" />
                  Live
                </span>
              </div>

              <div className="rounded-[18px] border border-white/10 bg-pine-950/55 p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <Plate value="B 1284 KZJ" size="lg" />
                    <p className="mt-3 text-[15px] font-bold tracking-[-0.01em] text-white">Toyota Avanza 1.3 G</p>
                    <p className="mt-0.5 text-xs text-white/50">Operasional · Cabang Jakarta · Agus Setiawan</p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2 py-1 text-[10px] font-bold text-rose-200 ring-1 ring-inset ring-rose-400/25">
                        <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
                        Servis overdue
                      </span>
                      <span className="inline-flex items-center rounded-full bg-white/[0.06] px-2 py-1 text-[10px] font-bold text-white/65 ring-1 ring-inset ring-white/10">
                        STNK berlaku
                      </span>
                    </div>
                  </div>
                  <div className="shrink-0 rounded-2xl bg-white p-2 shadow-[0_12px_24px_-10px_rgba(0,0,0,0.6)]">
                    <QrArt className="h-[88px] w-[88px] rounded-md xl:h-[98px] xl:w-[98px]" />
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 border-t border-white/10 pt-3.5">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-white/40">Odometer</p>
                    <p className="mt-0.5 font-mono text-lg font-semibold tracking-tight text-white">
                      42.650 <span className="text-xs font-medium text-white/45">km</span>
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-white/40">Servis berikutnya</p>
                    <p className="mt-0.5 font-mono text-lg font-semibold tracking-tight text-amber-300">
                      42.500 <span className="text-xs font-medium text-white/45">km</span>
                    </p>
                  </div>
                </div>
                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div className="h-full w-[96%] rounded-full bg-gradient-to-r from-amber-300 to-rose-400" />
                </div>
                <div className="mt-3 flex items-center justify-between text-[11px]">
                  <span className="font-medium text-rose-200">Lewat 150 km dari jadwal servis</span>
                  <span className="flex items-center gap-1 font-semibold text-lime-accent">
                    Update via scan <ArrowRight className="h-3 w-3" />
                  </span>
                </div>
              </div>
            </div>

            {/* floating chips */}
            <div className="absolute -right-5 -top-5 hidden rotate-[4deg] items-center gap-2.5 rounded-2xl border border-white/15 bg-white px-3.5 py-2.5 text-pine-950 shadow-[0_18px_40px_-15px_rgba(0,0,0,0.55)] sm:flex xl:-right-10">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <Check className="h-4 w-4" strokeWidth={3} />
              </span>
              <span>
                <span className="block text-[11px] font-bold leading-tight">Odometer diperbarui</span>
                <span className="block text-[10px] text-muted">42.650 km · Security Gate</span>
              </span>
            </div>
            <div className="absolute -bottom-6 -left-3 hidden -rotate-[3deg] items-center gap-2.5 rounded-2xl border border-white/10 bg-pine-900/95 px-3.5 py-2.5 text-white shadow-[0_18px_40px_-15px_rgba(0,0,0,0.6)] backdrop-blur sm:flex xl:-left-8">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-lime-accent/15 text-lime-accent">
                <BellRing className="h-3.5 w-3.5" />
              </span>
              <span>
                <span className="block text-[11px] font-bold leading-tight">Pengingat terkirim</span>
                <span className="block text-[10px] text-white/50">ke 2 pengguna cabang Jakarta</span>
              </span>
            </div>
          </div>
        </div>

        <div className="relative z-10 grid grid-cols-3 gap-4 border-t border-white/10 pt-6">
          {[
            { icon: ShieldCheck, title: "4 peran akses", desc: "Hak akses terpisah & tercatat" },
            { icon: Smartphone, title: "1 scan, data live", desc: "QR membuka data & aksi" },
            { icon: Wrench, title: "Deteksi dini", desc: "Servis & dokumen sebelum telat" },
          ].map((item) => (
            <div key={item.title} className="flex items-start gap-2.5">
              <item.icon className="mt-0.5 h-4 w-4 shrink-0 text-lime-accent" />
              <div>
                <p className="text-[12px] font-bold text-white">{item.title}</p>
                <p className="mt-0.5 text-[11px] leading-snug text-white/45">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </aside>

      {/* ---------------- Right form ---------------- */}
      <main className="relative flex min-h-dvh flex-col justify-center px-5 py-8 sm:px-8 lg:px-12 xl:px-20">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-grid-light opacity-60 [mask-image:linear-gradient(to_bottom,black,transparent)] lg:hidden" />
        <div className="relative mx-auto w-full max-w-[440px]">
          <div className="mb-8 flex items-center justify-between lg:hidden">
            <Logo />
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-pine-700 shadow-sm ring-1 ring-line">
              <LockKeyhole className="h-3 w-3" /> Secure
            </span>
          </div>

          <div className="animate-slide-up">
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-pine-600">
              <span className="h-1.5 w-1.5 rounded-full bg-lime-accent ring-2 ring-lime-accent/30" />
              Selamat datang kembali
            </div>
            <h2 className="mt-3 text-[30px] font-extrabold leading-tight tracking-[-0.035em] text-pine-950 sm:text-[34px]">
              Masuk ke workspace
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Gunakan akun perusahaan Anda untuk mengelola kendaraan, servis, dan dokumen.
            </p>
            {next !== "/dashboard" && (
              <div className="mt-4">
                <AlertBanner tone="info" title="Anda akan diarahkan ke halaman yang dituju setelah masuk." />
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-7 space-y-4" noValidate>
              {error && (
                <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-[13px] font-medium leading-snug text-rose-700">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <Input
                label="Email perusahaan"
                id="login-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="nama@vehiq.id"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (selectedRole) setSelectedRole(null);
                }}
                required
                className="h-12"
              />

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="login-password" className="text-[13px] font-semibold text-pine-900">
                    Kata sandi <span className="text-rose-500">*</span>
                  </label>
                  <span className="text-[11px] font-medium text-muted">Akun demo terisi otomatis</span>
                </div>
                <div className="relative">
                  <input
                    id="login-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Masukkan kata sandi"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="input-base h-12 pr-12"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-pine-900"
                    aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                  >
                    {showPassword ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="group mt-1 inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-pine-900 px-5 text-sm font-bold text-white shadow-[0_14px_30px_-14px_rgba(14,42,43,0.9)] transition-all hover:bg-pine-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pine-600/25 active:scale-[0.995] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {loading ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    Memeriksa akun…
                  </>
                ) : (
                  <>
                    Masuk ke VehiQ
                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-lime-accent text-pine-950 transition-transform group-hover:translate-x-0.5">
                      <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.6} />
                    </span>
                  </>
                )}
              </button>
            </form>

            <div className="my-6 flex items-center gap-3">
              <span className="h-px flex-1 bg-line" />
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted">Atau pilih akun demo</span>
              <span className="h-px flex-1 bg-line" />
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {DEMO_ACCOUNTS.map((account) => {
                const active = selectedRole === account.role;
                return (
                  <button
                    key={account.role}
                    type="button"
                    aria-pressed={active}
                    onClick={() => pickAccount(account)}
                    className={clsx(
                      "group relative flex cursor-pointer items-center gap-3 rounded-2xl border bg-white p-3 text-left transition-all duration-150",
                      active
                        ? "border-pine-700 bg-pine-50/60 shadow-[0_10px_24px_-16px_rgba(14,42,43,0.55)] ring-2 ring-pine-700/10"
                        : "border-line hover:-translate-y-0.5 hover:border-pine-300 hover:shadow-[0_12px_26px_-20px_rgba(14,42,43,0.4)]",
                    )}
                  >
                    <span className={clsx("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", account.iconWrap)}>
                      <account.icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[10px] font-bold uppercase tracking-[0.1em] text-muted">
                        {account.label}
                      </span>
                      <span className="mt-0.5 block truncate text-[13px] font-bold text-pine-950">{account.name}</span>
                      <span className="block truncate text-[11px] text-muted">{account.email}</span>
                    </span>
                    <span
                      className={clsx(
                        "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition",
                        active ? "border-pine-800 bg-pine-900 text-lime-accent" : "border-slate-200 text-transparent group-hover:border-pine-300",
                      )}
                    >
                      <Check className="h-3 w-3" strokeWidth={3} />
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex items-center gap-2 rounded-xl border border-dashed border-[#cfdad2] bg-white/60 px-3.5 py-2.5 text-[12px] text-muted">
              <KeyRound className="h-3.5 w-3.5 shrink-0 text-pine-600" />
              <span>
                Kata sandi semua akun demo: <code className="rounded-md bg-pine-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-pine-900">{DEMO_PASSWORD}</code>
              </span>
            </div>

            <p className="mt-6 flex items-center justify-center gap-1.5 text-center text-[11px] leading-relaxed text-muted">
              <LockKeyhole className="h-3 w-3 shrink-0" />
              Hak akses setiap peran divalidasi di server dan setiap perubahan tercatat di audit log.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
