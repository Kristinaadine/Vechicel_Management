"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";
import clsx from "clsx";

type ToastTone = "success" | "error" | "info" | "warning";

interface ToastItem {
  id: number;
  tone: ToastTone;
  title: string;
  description?: string;
}

interface ToastContextValue {
  toast: (input: { tone?: ToastTone; title: string; description?: string }) => void;
  success: (title: string, description?: string) => void;
  error: (title: string, description?: string) => void;
  info: (title: string, description?: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const TONE_STYLES: Record<ToastTone, { icon: ReactNode; bar: string }> = {
  success: { icon: <CheckCircle2 className="h-5 w-5 text-emerald-600" />, bar: "bg-emerald-500" },
  error: { icon: <XCircle className="h-5 w-5 text-rose-600" />, bar: "bg-rose-500" },
  info: { icon: <Info className="h-5 w-5 text-sky-600" />, bar: "bg-sky-500" },
  warning: { icon: <AlertTriangle className="h-5 w-5 text-amber-600" />, bar: "bg-amber-500" },
};

let toastCounter = 0;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    (input: { tone?: ToastTone; title: string; description?: string }) => {
      const id = ++toastCounter;
      setToasts((prev) => [...prev.slice(-3), { id, tone: input.tone ?? "info", title: input.title, description: input.description }]);
      window.setTimeout(() => dismiss(id), input.tone === "error" ? 6500 : 4200);
    },
    [dismiss],
  );

  const value = useMemo<ToastContextValue>(
    () => ({
      toast,
      success: (title, description) => toast({ tone: "success", title, description }),
      error: (title, description) => toast({ tone: "error", title, description }),
      info: (title, description) => toast({ tone: "info", title, description }),
    }),
    [toast],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[120] flex flex-col items-center gap-2 px-4 sm:inset-x-auto sm:right-5 sm:bottom-5 sm:items-end sm:px-0">
        {toasts.map((t) => {
          const style = TONE_STYLES[t.tone];
          return (
            <div
              key={t.id}
              role="status"
              className="animate-toast-in pointer-events-auto relative flex w-full max-w-sm items-start gap-3 overflow-hidden rounded-2xl border border-white/10 bg-pine-950 py-3.5 pl-4 pr-10 text-white shadow-[0_24px_60px_-18px_rgba(7,27,28,0.6)]"
            >
              <span className={clsx("absolute inset-y-0 left-0 w-1", style.bar)} />
              <span className="mt-0.5 shrink-0">{style.icon}</span>
              <div className="min-w-0">
                <p className="text-sm font-semibold leading-snug">{t.title}</p>
                {t.description && <p className="mt-1 text-xs leading-relaxed text-white/65">{t.description}</p>}
              </div>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                className="absolute right-3 top-3 rounded-md p-1 text-white/50 transition hover:bg-white/10 hover:text-white"
                aria-label="Tutup notifikasi"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside ToastProvider");
  return ctx;
}
