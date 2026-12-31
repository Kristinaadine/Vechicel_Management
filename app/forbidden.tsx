import Link from "next/link";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { Logo } from "@/components/Logo";
import { buttonClasses } from "@/components/ui/Button";

export default function Forbidden() {
  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <header className="border-b border-line bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-3.5 sm:px-8">
          <Link href="/dashboard" aria-label="VehiQ Dashboard">
            <Logo />
          </Link>
          <span className="rounded-full bg-pine-50 px-3 py-1 font-mono text-[11px] font-bold text-pine-800">
            HTTP 403
          </span>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-5 py-14 sm:px-8">
        <div className="w-full max-w-lg text-center">
          <div className="relative mx-auto flex h-24 w-24 items-center justify-center">
            <span className="absolute inset-0 rounded-[28px] bg-pine-950" />
            <span className="bg-dots-dark absolute inset-0 rounded-[28px] opacity-40" />
            <ShieldAlert className="relative z-10 h-10 w-10 text-lime-accent" />
          </div>
          <p className="mt-6 font-mono text-[12px] font-bold uppercase tracking-[0.22em] text-pine-600">
            Akses ditolak
          </p>
          <h1 className="mt-2 text-[32px] font-extrabold leading-[1.08] tracking-[-0.04em] text-pine-950 sm:text-[40px]">
            Halaman ini di luar cakupan peran Anda.
          </h1>
          <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-muted">
            Akun Anda tidak memiliki izin untuk membuka halaman ini. Kembali ke dashboard untuk melanjutkan.
          </p>
          <div className="mt-8 flex justify-center">
            <Link href="/dashboard" className={buttonClasses("primary", "lg")}>
              <ArrowLeft className="h-4 w-4" />
              Ke Dashboard
            </Link>
          </div>
        </div>
      </main>

      <footer className="pb-6 text-center text-[11.5px] text-muted">
        VehiQ — Vehicle Management System
      </footer>
    </div>
  );
}
