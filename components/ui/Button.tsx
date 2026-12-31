import clsx from "clsx";
import type { ButtonHTMLAttributes, ReactNode } from "react";

export type ButtonVariant = "primary" | "accent" | "secondary" | "ghost" | "danger" | "danger-ghost" | "dark";
export type ButtonSize = "sm" | "md" | "lg" | "icon" | "icon-sm";

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "bg-pine-900 text-white shadow-[0_10px_24px_-14px_rgba(14,42,43,0.9)] hover:bg-pine-800 active:bg-pine-950 disabled:bg-slate-300 disabled:shadow-none",
  accent:
    "bg-lime-accent text-pine-950 shadow-[0_10px_24px_-14px_rgba(120,160,20,0.9)] hover:bg-[#b9e657] active:bg-[#aadd45] disabled:bg-slate-300",
  secondary:
    "border border-[#d5ded6] bg-white text-pine-900 shadow-[0_1px_2px_rgba(14,42,43,0.04)] hover:border-pine-300 hover:bg-pine-50/60 active:bg-pine-50 disabled:text-slate-400",
  ghost: "text-pine-800 hover:bg-pine-900/[0.06] active:bg-pine-900/10 disabled:text-slate-400",
  danger: "bg-rose-600 text-white hover:bg-rose-700 active:bg-rose-800 disabled:bg-slate-300",
  "danger-ghost": "text-rose-600 hover:bg-rose-50 active:bg-rose-100 disabled:text-slate-400",
  dark: "bg-white/[0.07] text-white ring-1 ring-inset ring-white/15 hover:bg-white/[0.12]",
};

const SIZES: Record<ButtonSize, string> = {
  sm: "h-9 gap-1.5 rounded-lg px-3 text-xs",
  md: "h-10.5 gap-2 rounded-xl px-4 text-sm",
  lg: "h-12 gap-2 rounded-xl px-5 text-sm",
  icon: "h-10 w-10 rounded-xl",
  "icon-sm": "h-8 w-8 rounded-lg",
};

export function buttonClasses(
  variant: ButtonVariant = "primary",
  size: ButtonSize = "md",
  className?: string,
): string {
  return clsx(
    "inline-flex shrink-0 cursor-pointer items-center justify-center whitespace-nowrap font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pine-600/20 disabled:cursor-not-allowed disabled:opacity-60",
    VARIANTS[variant],
    SIZES[size],
    className,
  );
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  children?: ReactNode;
}

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  className,
  children,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      type="button"
      {...props}
      disabled={disabled || loading}
      className={buttonClasses(variant, size, className)}
    >
      {loading && (
        <span
          className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-r-transparent opacity-70"
          aria-hidden="true"
        />
      )}
      {children}
    </button>
  );
}
