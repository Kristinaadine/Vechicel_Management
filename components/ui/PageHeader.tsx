import clsx from "clsx";
import type { ReactNode } from "react";

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  className,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={clsx("flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="min-w-0">
        {eyebrow && (
          <div className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-pine-600">
            {eyebrow}
          </div>
        )}
        <h1 className="text-[26px] font-extrabold leading-[1.12] tracking-[-0.035em] text-pine-950 sm:text-[32px]">
          {title}
        </h1>
        {description && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={clsx("flex flex-col items-center justify-center px-6 py-14 text-center", className)}>
      {icon && (
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-pine-50 text-pine-600">
          {icon}
        </div>
      )}
      <h3 className="text-base font-bold text-pine-950">{title}</h3>
      {description && <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** Small progress bar used for odometer-to-next-service and compliance visuals. */
export function ProgressBar({
  value,
  level = "OK",
  className,
}: {
  value: number;
  level?: "OVERDUE" | "DUE_SOON" | "OK" | "UNKNOWN" | "INACTIVE";
  className?: string;
}) {
  const pct = Math.max(0, Math.min(100, Math.round(value * 100)));
  const fill =
    level === "OVERDUE"
      ? "bg-rose-500"
      : level === "DUE_SOON"
        ? "bg-amber-400"
        : level === "INACTIVE" || level === "UNKNOWN"
          ? "bg-slate-300"
          : "bg-pine-600";
  return (
    <div
      className={clsx("h-2 w-full overflow-hidden rounded-full bg-[#edf1ec]", className)}
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={clsx("h-full rounded-full transition-all duration-700", fill)}
        style={{ width: `${Math.max(2, pct)}%` }}
      />
    </div>
  );
}

export function InfoRow({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={clsx("flex items-start justify-between gap-4 py-2.5 text-sm", className)}>
      <span className="shrink-0 text-muted">{label}</span>
      <span className="min-w-0 text-right font-semibold text-pine-950">{children}</span>
    </div>
  );
}
