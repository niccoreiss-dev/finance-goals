"use client";

import { forwardRef, useId, useState } from "react";

import { cn } from "@/lib/utils";
import { formatNumber, parseCurrencyToCents } from "@/lib/money";
import { Spinner } from "@/components/ui/button";

export function Field({
  label,
  hint,
  error,
  htmlFor,
  children,
  className,
  trailing,
}: {
  label?: string;
  hint?: string;
  error?: string;
  htmlFor?: string;
  children: React.ReactNode;
  className?: string;
  trailing?: React.ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      {label ? (
        <label
          htmlFor={htmlFor}
          className="text-[12.5px] font-medium text-[var(--text-secondary)]"
        >
          {label}
        </label>
      ) : null}
      <div className="relative">
        {children}
        {trailing ? (
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[12.5px] text-[var(--text-muted)]">
            {trailing}
          </span>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="text-[12px] text-[var(--danger)]">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[12px] text-[var(--text-muted)]">{hint}</p>
      ) : null}
    </div>
  );
}

const controlClass =
  "h-10 w-full rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-3 text-[14px] text-[var(--text-primary)] outline-none transition-colors duration-150 placeholder:text-[var(--text-muted)] hover:border-[var(--border-strong)] focus:border-[var(--accent)] disabled:opacity-50";

export type InputProps = React.InputHTMLAttributes<HTMLInputElement> & { icon?: React.ReactNode };

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, icon, ...props },
  ref,
) {
  return (
    <div className="relative">
      {icon ? (
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]">
          {icon}
        </span>
      ) : null}
      <input
        ref={ref}
        className={cn(controlClass, icon && "pl-9", className)}
        {...props}
      />
    </div>
  );
});

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(function Textarea({ className, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      className={cn(controlClass, "h-auto min-h-[84px] py-2.5 leading-relaxed", className)}
      {...props}
    />
  );
});

export const Select = forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(function Select({ className, children, ...props }, ref) {
  return (
    <select
      ref={ref}
      className={cn(controlClass, "cursor-pointer appearance-none pr-8", className)}
      style={{
        backgroundImage:
          "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'%3E%3Cpath fill='%23626D7C' d='M0 0l5 6 5-6z'/%3E%3C/svg%3E\")",
        backgroundRepeat: "no-repeat",
        backgroundPosition: "right 12px center",
      }}
      {...props}
    >
      {children}
    </select>
  );
});

/** Masks user input to pt-BR currency and reports integer cents. */
export const CurrencyInput = forwardRef<
  HTMLInputElement,
  Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value"> & {
    value: number; // cents
    onValueChange: (cents: number) => void;
    prefix?: string;
  }
>(function CurrencyInput(
  { value, onValueChange, prefix = "R$", className, placeholder = "0,00", ...props },
  ref,
) {
  const [display, setDisplay] = useState<string>(() => (value ? formatNumber(value) : ""));
  const [focused, setFocused] = useState(false);

  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[13px] font-medium text-[var(--text-muted)]">
        {prefix}
      </span>
      <input
        ref={ref}
        inputMode="decimal"
        autoComplete="off"
        aria-label={props["aria-label"] ?? "Valor em reais"}
        className={cn(controlClass, "num pl-11 text-right", focused && "text-right", className)}
        value={display}
        placeholder={placeholder}
        onFocus={(event) => {
          setFocused(true);
          props.onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          const cents = parseCurrencyToCents(display);
          setDisplay(cents ? formatNumber(cents) : "");
          onValueChange(cents ?? 0);
          props.onBlur?.(event);
        }}
        onChange={(event) => {
          const raw = event.target.value.replace(/[^\d,.]/g, "");
          setDisplay(raw);
          const cents = parseCurrencyToCents(raw);
          onValueChange(cents ?? 0);
        }}
        {...props}
      />
    </div>
  );
});

export const DatePicker = forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(function DatePicker({ className, ...props }, ref) {
  return (
    <input
      ref={ref}
      type="date"
      className={cn(controlClass, "num cursor-pointer", className)}
      {...props}
    />
  );
});

export function SearchInput({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const id = useId();
  return (
    <Input
      id={id}
      type="search"
      value={value}
      placeholder={placeholder}
      icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

export function LoadingOverlay({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2 text-[13px] text-[var(--text-secondary)]">
      <Spinner />
      {label}
    </div>
  );
}
