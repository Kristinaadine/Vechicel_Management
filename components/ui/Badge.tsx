import clsx from "clsx";
import type { ReactNode } from "react";
import {
  FOLLOWUP_STATUS_LABELS,
  ISSUE_STATUS_LABELS,
  OWNERSHIP_LABELS,
  ROLE_SHORT_LABELS,
  SEVERITY_LABELS,
} from "@/lib/labels";
import { initials } from "@/lib/format";
import type {
  AlertLevel,
  FollowUpStatus,
  HealthLevel,
  IssueSeverity,
  IssueStatus,
  OwnershipType,
  Role,
} from "@/lib/types";

export type Tone = "danger" | "warning" | "success" | "neutral" | "info" | "violet" | "dark";

const TONES: Record<Tone, { wrap: string; dot: string }> = {
  danger: { wrap: "bg-rose-50 text-rose-700 ring-rose-200/80", dot: "bg-rose-500" },
  warning: { wrap: "bg-amber-50 text-amber-800 ring-amber-200/80", dot: "bg-amber-500" },
  success: { wrap: "bg-emerald-50 text-emerald-700 ring-emerald-200/80", dot: "bg-emerald-500" },
  neutral: { wrap: "bg-slate-100 text-slate-600 ring-slate-200/80", dot: "bg-slate-400" },
  info: { wrap: "bg-sky-50 text-sky-700 ring-sky-200/80", dot: "bg-sky-500" },
  violet: { wrap: "bg-violet-50 text-violet-700 ring-violet-200/80", dot: "bg-violet-500" },
  dark: { wrap: "bg-pine-900 text-white ring-pine-900", dot: "bg-lime-accent" },
};

export function Pill({
  tone = "neutral",
  dot = false,
  icon,
  children,
  className,
}: {
  tone?: Tone;
  dot?: boolean;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const t = TONES[tone];
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold leading-none ring-1 ring-inset",
        t.wrap,
        className,
      )}
    >
      {dot && <span className={clsx("h-1.5 w-1.5 rounded-full", t.dot)} />}
      {icon}
      {children}
    </span>
  );
}

const HEALTH_TONE: Record<HealthLevel, Tone> = {
  OVERDUE: "danger",
  DUE_SOON: "warning",
  OK: "success",
  INACTIVE: "neutral",
};

const HEALTH_LABEL: Record<HealthLevel, string> = {
  OVERDUE: "Overdue",
  DUE_SOON: "Jatuh Tempo Dekat",
  OK: "Aman",
  INACTIVE: "Nonaktif",
};

export function HealthBadge({
  level,
  label,
  className,
}: {
  level: HealthLevel;
  label?: string;
  className?: string;
}) {
  return (
    <Pill tone={HEALTH_TONE[level]} dot className={className}>
      {label ?? HEALTH_LABEL[level]}
    </Pill>
  );
}

const DOC_TONE: Record<AlertLevel, Tone> = {
  OVERDUE: "danger",
  DUE_SOON: "warning",
  OK: "success",
  UNKNOWN: "neutral",
};

const DOC_LABEL: Record<AlertLevel, string> = {
  OVERDUE: "Kedaluwarsa",
  DUE_SOON: "Segera Habis",
  OK: "Berlaku",
  UNKNOWN: "Tanpa Dokumen",
};

export function DocBadge({ level, className }: { level: AlertLevel; className?: string }) {
  return (
    <Pill tone={DOC_TONE[level]} dot className={className}>
      {DOC_LABEL[level]}
    </Pill>
  );
}

const MAINT_TONE: Record<AlertLevel, Tone> = {
  OVERDUE: "danger",
  DUE_SOON: "warning",
  OK: "success",
  UNKNOWN: "neutral",
};

const MAINT_LABEL: Record<AlertLevel, string> = {
  OVERDUE: "Overdue Servis",
  DUE_SOON: "Servis Segera",
  OK: "Servis Terjadwal",
  UNKNOWN: "Belum Diatur",
};

export function MaintenanceBadge({ level, className }: { level: AlertLevel; className?: string }) {
  return (
    <Pill tone={MAINT_TONE[level]} dot className={className}>
      {MAINT_LABEL[level]}
    </Pill>
  );
}

const OWNERSHIP_TONE: Record<OwnershipType, Tone> = {
  OPERATIONAL: "info",
  LOGISTIC: "warning",
  PERSONAL: "violet",
};

export function OwnershipBadge({ type, className }: { type: OwnershipType; className?: string }) {
  return (
    <Pill tone={OWNERSHIP_TONE[type]} className={className}>
      {OWNERSHIP_LABELS[type]}
    </Pill>
  );
}

const ROLE_TONE: Record<Role, Tone> = {
  ADMIN: "dark",
  GATE: "info",
  BRANCH_ADMIN: "warning",
  MANAGEMENT: "violet",
};

export function RoleBadge({ role, className }: { role: Role; className?: string }) {
  return (
    <Pill tone={ROLE_TONE[role]} className={className}>
      {ROLE_SHORT_LABELS[role]}
    </Pill>
  );
}

const FOLLOWUP_TONE: Record<FollowUpStatus, Tone> = {
  OPEN: "danger",
  IN_PROGRESS: "warning",
  DONE: "success",
};

export function FollowUpStatusBadge({ status }: { status: FollowUpStatus }) {
  return (
    <Pill tone={FOLLOWUP_TONE[status]} dot>
      {FOLLOWUP_STATUS_LABELS[status]}
    </Pill>
  );
}

const ISSUE_TONE: Record<IssueStatus, Tone> = {
  OPEN: "danger",
  IN_REVIEW: "warning",
  RESOLVED: "success",
};

export function IssueStatusBadge({ status }: { status: IssueStatus }) {
  return (
    <Pill tone={ISSUE_TONE[status]} dot>
      {ISSUE_STATUS_LABELS[status]}
    </Pill>
  );
}

const SEVERITY_TONE: Record<IssueSeverity, Tone> = {
  HIGH: "danger",
  MEDIUM: "warning",
  LOW: "neutral",
};

export function SeverityBadge({ severity }: { severity: IssueSeverity }) {
  return <Pill tone={SEVERITY_TONE[severity]}>{SEVERITY_LABELS[severity]}</Pill>;
}

/** Indonesian license plate chip. */
export function Plate({
  value,
  size = "md",
  className,
}: {
  value: string;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
}) {
  return (
    <span
      className={clsx(
        "inline-flex items-center justify-center whitespace-nowrap rounded-lg bg-[#0d1c1d] font-mono font-semibold uppercase tracking-[0.07em] text-white ring-1 ring-inset ring-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_2px_6px_-2px_rgba(7,27,28,0.45)]",
        size === "sm" && "px-2 py-0.5 text-[11px] tracking-[0.05em]",
        size === "md" && "px-2.5 py-1 text-xs",
        size === "lg" && "px-3 py-1.5 text-base",
        size === "xl" && "px-4 py-2.5 text-xl sm:text-2xl",
        className,
      )}
    >
      {value}
    </span>
  );
}

const AVATAR_PALETTE = [
  "bg-[#dcefe7] text-[#1c5b48]",
  "bg-[#fce9c8] text-[#8a5a12]",
  "bg-[#dde7fb] text-[#2c4f8f]",
  "bg-[#f3dff5] text-[#7d3587]",
  "bg-[#fde2dc] text-[#a3422c]",
  "bg-[#e3ead2] text-[#53641f]",
];

export function Avatar({
  name,
  size = "md",
  className,
}: {
  name: string;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}) {
  const hash = Array.from(name).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const palette = AVATAR_PALETTE[hash % AVATAR_PALETTE.length];
  return (
    <span
      className={clsx(
        "inline-flex shrink-0 items-center justify-center rounded-full font-bold",
        palette,
        size === "xs" && "h-6 w-6 text-[9px]",
        size === "sm" && "h-8 w-8 text-[11px]",
        size === "md" && "h-9 w-9 text-xs",
        size === "lg" && "h-11 w-11 text-sm",
        className,
      )}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}
