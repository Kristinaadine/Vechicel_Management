"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import clsx from "clsx";
import {
  AlertTriangle,
  BarChart3,
  Bell,
  CarFront,
  CheckCheck,
  ChevronRight,
  FileText,
  History,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  QrCode,
  ScanLine,
  Search,
  Wrench,
  X,
} from "lucide-react";
import { Logo, LogoMark } from "@/components/Logo";
import { Avatar } from "@/components/ui/Badge";
import { formatRelative } from "@/lib/format";
import { ROLE_LABELS } from "@/lib/labels";
import type { NotificationView, Role, SessionUser } from "@/lib/types";

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  roles?: Role[];
  badge?: number;
  exact?: boolean;
}

function pageTitle(pathname: string): { eyebrow: string; title: string } {
  if (pathname.startsWith("/dashboard")) return { eyebrow: "Workspace", title: "Dashboard" };
  if (pathname === "/vehicles/new") return { eyebrow: "Kendaraan", title: "Registrasi Kendaraan" };
  if (/^\/vehicles\/[^/]+/.test(pathname)) return { eyebrow: "Kendaraan", title: "Detail Kendaraan" };
  if (pathname.startsWith("/vehicles")) return { eyebrow: "Workspace", title: "Kendaraan" };
  if (pathname.startsWith("/scan")) return { eyebrow: "Workspace", title: "Scan QR" };
  if (pathname.startsWith("/maintenance")) return { eyebrow: "Workspace", title: "Pemeliharaan" };
  if (pathname.startsWith("/documents")) return { eyebrow: "Workspace", title: "Dokumen" };
  if (pathname.startsWith("/follow-ups")) return { eyebrow: "Workspace", title: "Tindak Lanjut" };
  if (pathname.startsWith("/reports")) return { eyebrow: "Workspace", title: "Laporan" };
  if (pathname.startsWith("/activity")) return { eyebrow: "Workspace", title: "Aktivitas" };
  return { eyebrow: "Workspace", title: "VehiQ" };
}

const NOTIF_STYLES: Record<string, string> = {
  MAINTENANCE: "bg-amber-100 text-amber-700",
  DOCUMENT: "bg-rose-100 text-rose-700",
  FOLLOWUP: "bg-sky-100 text-sky-700",
  SUMMARY: "bg-violet-100 text-violet-700",
  REPORT: "bg-pine-100 text-pine-700",
  QR: "bg-lime-soft text-pine-800",
  REMINDER: "bg-amber-100 text-amber-700",
  ISSUE: "bg-rose-100 text-rose-700",
};

function notifIcon(type: string) {
  switch (type) {
    case "MAINTENANCE":
      return Wrench;
    case "DOCUMENT":
      return FileText;
    case "FOLLOWUP":
      return ListChecks;
    case "SUMMARY":
      return BarChart3;
    case "QR":
      return QrCode;
    case "ISSUE":
      return AlertTriangle;
    default:
      return Bell;
  }
}

function SidebarInner({
  user,
  nav,
  pathname,
  onNavigate,
  onLogout,
  loggingOut,
}: {
  user: SessionUser;
  nav: NavItem[];
  pathname: string;
  onNavigate?: () => void;
  onLogout: () => void;
  loggingOut: boolean;
}) {
  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-pine-950 text-white">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-24 top-0 h-72 w-72 rounded-full bg-pine-600/25 blur-[90px]" />
        <div className="absolute -bottom-24 -right-20 h-72 w-72 rounded-full bg-[#3c5d17]/30 blur-[90px]" />
        <div className="bg-dots-dark absolute inset-0 opacity-30 [mask-image:linear-gradient(to_bottom,black,transparent_70%)]" />
      </div>

      <div className="relative z-10 flex items-center justify-between px-5 pb-5 pt-6">
        <Link href="/dashboard" onClick={onNavigate} className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-accent/50">
          <Logo variant="light" />
        </Link>
      </div>

      <div className="relative z-10 mx-4 mb-5 flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.045] px-3 py-2.5">
        <div className="min-w-0">
          <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-white/35">Cakupan akses</p>
          <p className="mt-0.5 truncate text-xs font-semibold text-white/85">
            {user.role === "ADMIN" || user.role === "MANAGEMENT" ? "Semua cabang" : `Cabang ${user.branchName ?? "—"}`}
          </p>
        </div>
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-lime-accent/12 text-lime-accent">
          <QrCode className="h-3.5 w-3.5" />
        </span>
      </div>

      <nav className="relative z-10 flex-1 space-y-1 overflow-y-auto px-3.5 pb-4" aria-label="Navigasi utama">
        <p className="mb-2 px-2.5 text-[9.5px] font-bold uppercase tracking-[0.17em] text-white/30">Menu</p>
        {nav.map((item) => {
          const active = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={clsx(
                "group flex h-11 items-center gap-3 rounded-xl px-3 text-[13.5px] font-semibold transition-all duration-150",
                active
                  ? "bg-lime-accent text-pine-950 shadow-[0_12px_26px_-14px_rgba(200,241,105,0.55)]"
                  : "text-white/62 hover:bg-white/[0.06] hover:text-white",
              )}
            >
              <item.icon
                className={clsx("h-[18px] w-[18px] shrink-0 transition", active ? "text-pine-950" : "text-white/45 group-hover:text-lime-accent")}
                strokeWidth={active ? 2.3 : 1.9}
              />
              <span className="flex-1 truncate">{item.label}</span>
              {item.badge !== undefined && item.badge > 0 && (
                <span
                  className={clsx(
                    "flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-bold",
                    active ? "bg-pine-900 text-lime-accent" : "bg-white/10 text-white/70",
                  )}
                >
                  {item.badge}
                </span>
              )}
              {item.href === "/scan" && !active && (
                <span className="rounded-md bg-lime-accent/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-lime-accent">
                  QR
                </span>
              )}
              {active && item.href !== "/scan" && item.badge === undefined && <ChevronRight className="h-3.5 w-3.5 opacity-60" />}
            </Link>
          );
        })}
      </nav>

      <div className="relative z-10 px-3.5 pb-3.5">
        <div className="relative overflow-hidden rounded-2xl border border-lime-accent/15 bg-gradient-to-br from-white/[0.08] to-white/[0.025] p-3.5">
          <div className="pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full bg-lime-accent/15 blur-2xl" />
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-lime-accent text-pine-950">
              <ScanLine className="h-3.5 w-3.5" strokeWidth={2.4} />
            </span>
            <p className="text-xs font-bold text-white">QR Vehicle Passport</p>
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-white/50">
            Pindai QR di kendaraan untuk membaca data dan update odometer langsung dari lapangan.
          </p>
          <Link
            href="/scan"
            onClick={onNavigate}
            className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-bold text-lime-accent transition hover:gap-2"
          >
            Buka scanner <ChevronRight className="h-3 w-3" />
          </Link>
        </div>
      </div>

      <div className="relative z-10 border-t border-white/10 px-4 py-4">
        <div className="flex items-center gap-3">
          <Avatar name={user.name} size="md" className="ring-2 ring-white/15" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-bold text-white">{user.name}</p>
            <p className="truncate text-[10.5px] font-medium text-white/45">{ROLE_LABELS[user.role]}</p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            disabled={loggingOut}
            title="Keluar"
            aria-label="Keluar dari akun"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-white/45 transition hover:bg-white/10 hover:text-rose-300 disabled:opacity-50"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

export function AppShell({
  user,
  initialNotifications,
  openFollowUps,
  children,
}: {
  user: SessionUser;
  initialNotifications: NotificationView[];
  openFollowUps: number;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState(initialNotifications);
  const [markingAll, setMarkingAll] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [search, setSearch] = useState("");
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setNotifications(initialNotifications);
  }, [initialNotifications]);

  useEffect(() => {
    setMobileOpen(false);
    setNotifOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileOpen]);

  useEffect(() => {
    if (!notifOpen) return;
    const onDown = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setNotifOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [notifOpen]);

  const nav = useMemo<NavItem[]>(() => {
    const items: NavItem[] = [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { href: "/vehicles", label: "Kendaraan", icon: CarFront },
      { href: "/scan", label: "Scan QR", icon: ScanLine, exact: true },
      { href: "/maintenance", label: "Pemeliharaan", icon: Wrench },
      { href: "/documents", label: "Dokumen", icon: FileText },
    ];
    if (user.role === "ADMIN" || user.role === "MANAGEMENT") {
      items.push({ href: "/reports", label: "Laporan", icon: BarChart3 });
    }
    if (user.role === "ADMIN") {
      items.push({ href: "/activity", label: "Aktivitas", icon: History });
    }
    return items;
  }, [user.role, openFollowUps]);

  const unread = notifications.filter((n) => !n.isRead).length;
  const meta = pageTitle(pathname);

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      window.location.assign("/login");
    }
  }

  async function markAllRead() {
    if (markingAll || unread === 0) return;
    setMarkingAll(true);
    try {
      const res = await fetch("/api/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ all: true }),
      });
      const data = (await res.json()) as { notifications?: NotificationView[] };
      if (data.notifications) setNotifications(data.notifications);
      router.refresh();
    } finally {
      setMarkingAll(false);
    }
  }

  async function openNotification(n: NotificationView) {
    if (!n.isRead) {
      setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)));
      fetch("/api/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: n.id }),
      }).catch(() => undefined);
    }
    setNotifOpen(false);
    if (n.link) router.push(n.link);
    router.refresh();
  }

  function submitSearch(e: FormEvent) {
    e.preventDefault();
    const q = search.trim();
    setMobileOpen(false);
    router.push(q ? `/vehicles?q=${encodeURIComponent(q)}` : "/vehicles");
  }

  return (
    <div className="min-h-dvh bg-paper">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-50 hidden w-[264px] lg:block">
        <SidebarInner user={user} nav={nav} pathname={pathname} onLogout={handleLogout} loggingOut={loggingOut} />
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[75] lg:hidden" role="presentation">
          <div className="modal-backdrop absolute inset-0 bg-pine-950/60" onClick={() => setMobileOpen(false)} />
          <div className="animate-slide-up absolute inset-y-0 left-0 w-[286px] shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-5 z-20 rounded-lg p-2 text-white/60 hover:bg-white/10 hover:text-white"
              aria-label="Tutup menu"
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarInner user={user} nav={nav} pathname={pathname} onNavigate={() => setMobileOpen(false)} onLogout={handleLogout} loggingOut={loggingOut} />
          </div>
        </div>
      )}

      <div className="min-h-dvh lg:pl-[264px]">
        {/* Top bar */}
        <header className="sticky top-0 z-40 border-b border-line bg-paper/85 backdrop-blur-xl">
          <div className="mx-auto flex h-16 w-full max-w-[1480px] items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-white text-pine-900 shadow-sm transition hover:bg-pine-50 lg:hidden"
              aria-label="Buka menu navigasi"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="flex min-w-0 items-center gap-2.5 lg:hidden">
              <LogoMark size={30} />
              <span className="truncate text-sm font-extrabold tracking-tight text-pine-950">{meta.title}</span>
            </div>

            <div className="hidden min-w-0 items-center gap-2 text-sm lg:flex">
              <span className="font-medium text-muted">{meta.eyebrow}</span>
              <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
              <span className="truncate font-bold text-pine-950">{meta.title}</span>
            </div>

            <div className="ml-auto flex items-center gap-2">
              <form onSubmit={submitSearch} className="relative hidden md:block" role="search">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari kendaraan, plat, pengguna…"
                  aria-label="Cari kendaraan"
                  className="h-10 w-[230px] rounded-xl border border-line bg-white/80 pl-9 pr-3 text-[13px] font-medium text-pine-950 outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:w-[290px] focus:border-pine-500 focus:bg-white focus:ring-4 focus:ring-pine-600/10 xl:w-[280px]"
                />
              </form>

              <div className="relative" ref={notifRef}>
                <button
                  type="button"
                  onClick={() => setNotifOpen((v) => !v)}
                  aria-label={`Notifikasi, ${unread} belum dibaca`}
                  aria-expanded={notifOpen}
                  className={clsx(
                    "relative flex h-10 w-10 items-center justify-center rounded-xl border bg-white text-pine-900 shadow-sm transition",
                    notifOpen ? "border-pine-300 ring-4 ring-pine-600/10" : "border-line hover:border-pine-300 hover:bg-pine-50/50",
                  )}
                >
                  <Bell className="h-[18px] w-[18px]" />
                  {unread > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white ring-2 ring-paper">
                      {unread > 9 ? "9+" : unread}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="animate-fade-in absolute right-0 top-12 w-[360px] max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-2xl border border-line bg-white shadow-[0_28px_70px_-22px_rgba(7,27,28,0.4)]">
                    <div className="flex items-center justify-between border-b border-line px-4 py-3.5">
                      <div>
                        <p className="text-sm font-bold text-pine-950">Notifikasi</p>
                        <p className="text-[11px] text-muted">{unread > 0 ? `${unread} belum dibaca` : "Semua sudah dibaca"}</p>
                      </div>
                      <button
                        type="button"
                        onClick={markAllRead}
                        disabled={unread === 0 || markingAll}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-bold text-pine-700 transition hover:bg-pine-50 disabled:cursor-default disabled:opacity-40"
                      >
                        <CheckCheck className="h-3.5 w-3.5" />
                        Tandai semua dibaca
                      </button>
                    </div>
                    <div className="max-h-[400px] overflow-y-auto">
                      {notifications.length === 0 ? (
                        <div className="px-5 py-10 text-center">
                          <Bell className="mx-auto h-7 w-7 text-slate-300" />
                          <p className="mt-2 text-sm font-semibold text-pine-900">Belum ada notifikasi</p>
                          <p className="mt-1 text-xs text-muted">Pengingat dan pembaruan tugas akan muncul di sini.</p>
                        </div>
                      ) : (
                        notifications.map((n) => {
                          const Icon = notifIcon(n.type);
                          return (
                            <button
                              key={n.id}
                              type="button"
                              onClick={() => openNotification(n)}
                              className={clsx(
                                "flex w-full cursor-pointer items-start gap-3 border-b border-[#eef1ec] px-4 py-3 text-left transition last:border-b-0 hover:bg-[#f8faf6]",
                                !n.isRead && "bg-lime-soft/25",
                              )}
                            >
                              <span className={clsx("mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl", NOTIF_STYLES[n.type] ?? "bg-slate-100 text-slate-600")}>
                                <Icon className="h-3.5 w-3.5" />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="flex items-start justify-between gap-2">
                                  <span className={clsx("text-[12.5px] leading-snug", n.isRead ? "font-semibold text-pine-900" : "font-bold text-pine-950")}>
                                    {n.title}
                                  </span>
                                  {!n.isRead && <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-lime-600" />}
                                </span>
                                <span className="mt-0.5 line-clamp-2 block text-[11.5px] leading-relaxed text-muted">{n.message}</span>
                                <span className="mt-1 block text-[10.5px] font-medium text-slate-400">{formatRelative(n.createdAt)}</span>
                              </span>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="ml-1 hidden h-8 w-px bg-line sm:block" />
              <div className="hidden items-center gap-2.5 sm:flex">
                <Avatar name={user.name} size="sm" />
                <div className="hidden leading-tight xl:block">
                  <p className="max-w-[130px] truncate text-xs font-bold text-pine-950">{user.name}</p>
                  <p className="text-[10px] font-medium text-muted">{user.role === "ADMIN" ? "Administrator" : user.role === "GATE" ? "Security Gate" : user.role === "BRANCH_ADMIN" ? "Branch Admin" : "Management"}</p>
                </div>
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1480px] px-4 pb-16 pt-6 sm:px-6 lg:px-8 lg:pb-12 lg:pt-8">{children}</main>
      </div>
    </div>
  );
}
