import clsx from "clsx";
import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";

interface FieldExtras {
  label?: ReactNode;
  error?: string | null;
  hint?: ReactNode;
  wrapperClassName?: string;
}

function FieldShell({
  id,
  label,
  required,
  error,
  hint,
  wrapperClassName,
  children,
}: {
  id?: string;
  label?: ReactNode;
  required?: boolean;
  error?: string | null;
  hint?: ReactNode;
  wrapperClassName?: string;
  children: ReactNode;
}) {
  return (
    <div className={wrapperClassName}>
      {label && (
        <label htmlFor={id} className="field-label">
          {label}
          {required && <span className="ml-0.5 text-rose-500">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="field-error" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="field-hint">{hint}</p>
      ) : null}
    </div>
  );
}

export interface InputProps extends InputHTMLAttributes<HTMLInputElement>, FieldExtras {}

export function Input({ label, error, hint, wrapperClassName, className, id, name, required, ...props }: InputProps) {
  const inputId = id ?? name;
  const control = (
    <input
      id={inputId}
      name={name}
      required={required}
      aria-invalid={error ? true : undefined}
      {...props}
      className={clsx("input-base", error && "border-rose-400 focus:border-rose-500 focus:ring-rose-500/10", className)}
    />
  );
  if (!label && !error && !hint) return control;
  return (
    <FieldShell id={inputId} label={label} required={required} error={error} hint={hint} wrapperClassName={wrapperClassName}>
      {control}
    </FieldShell>
  );
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement>, FieldExtras {}

export function Select({ label, error, hint, wrapperClassName, className, id, name, required, children, ...props }: SelectProps) {
  const selectId = id ?? name;
  const control = (
    <select
      id={selectId}
      name={name}
      required={required}
      aria-invalid={error ? true : undefined}
      {...props}
      className={clsx("select-base", error && "border-rose-400 focus:border-rose-500 focus:ring-rose-500/10", className)}
    >
      {children}
    </select>
  );
  if (!label && !error && !hint) return control;
  return (
    <FieldShell id={selectId} label={label} required={required} error={error} hint={hint} wrapperClassName={wrapperClassName}>
      {control}
    </FieldShell>
  );
}

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement>, FieldExtras {}

export function Textarea({ label, error, hint, wrapperClassName, className, id, name, required, rows = 3, ...props }: TextareaProps) {
  const textareaId = id ?? name;
  const control = (
    <textarea
      id={textareaId}
      name={name}
      rows={rows}
      required={required}
      aria-invalid={error ? true : undefined}
      {...props}
      className={clsx("textarea-base", error && "border-rose-400 focus:border-rose-500 focus:ring-rose-500/10", className)}
    />
  );
  if (!label && !error && !hint) return control;
  return (
    <FieldShell id={textareaId} label={label} required={required} error={error} hint={hint} wrapperClassName={wrapperClassName}>
      {control}
    </FieldShell>
  );
}

export function AlertBanner({
  tone = "warning",
  icon,
  title,
  children,
  className,
}: {
  tone?: "warning" | "danger" | "info" | "success";
  icon?: ReactNode;
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  const tones = {
    warning: "border-amber-200 bg-amber-50 text-amber-900",
    danger: "border-rose-200 bg-rose-50 text-rose-900",
    info: "border-sky-200 bg-sky-50 text-sky-900",
    success: "border-emerald-200 bg-emerald-50 text-emerald-900",
  };
  return (
    <div className={clsx("flex items-start gap-3 rounded-xl border px-4 py-3 text-sm", tones[tone], className)}>
      {icon && <span className="mt-0.5 shrink-0">{icon}</span>}
      <div className="min-w-0">
        {title && <p className="font-semibold leading-snug">{title}</p>}
        {children && <div className={clsx("text-[13px] leading-relaxed opacity-90", title && "mt-0.5")}>{children}</div>}
      </div>
    </div>
  );
}
