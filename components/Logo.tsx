import clsx from "clsx";

export function LogoMark({ size = 36, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={clsx("shrink-0", className)}
      aria-hidden="true"
    >
      <rect width="40" height="40" rx="12" fill="#C8F169" />
      <circle cx="19.5" cy="19" r="8.25" stroke="#0E2A2B" strokeWidth="4" />
      <path d="M24.5 24L31 30.5" stroke="#0E2A2B" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({
  variant = "dark",
  compact = false,
  className,
}: {
  variant?: "dark" | "light";
  compact?: boolean;
  className?: string;
}) {
  return (
    <span className={clsx("inline-flex items-center gap-2.5", className)}>
      <LogoMark size={36} />
      {!compact && (
        <span className="flex flex-col leading-none">
          <span
            className={clsx(
              "text-[21px] font-extrabold tracking-[-0.04em]",
              variant === "light" ? "text-white" : "text-pine-950",
            )}
          >
            Vehi<span className={variant === "light" ? "text-lime-accent" : "text-pine-600"}>Q</span>
          </span>
          <span
            className={clsx(
              "mt-1 text-[9px] font-bold uppercase tracking-[0.2em]",
              variant === "light" ? "text-white/45" : "text-muted",
            )}
          >
            Vehicle Management
          </span>
        </span>
      )}
    </span>
  );
}
