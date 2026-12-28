"use client";

import { forwardRef, type ReactNode } from "react";
import { motion, type HTMLMotionProps } from "framer-motion";

import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "subtle";
type Size = "sm" | "md" | "lg";

const base =
  "inline-flex select-none items-center justify-center gap-2 rounded-[10px] font-medium tracking-[-0.01em] transition-colors duration-150 disabled:pointer-events-none disabled:opacity-45";

const variants: Record<Variant, string> = {
  primary:
    "bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] shadow-[0_1px_2px_rgba(0,0,0,0.18)]",
  secondary:
    "bg-[var(--surface-secondary)] text-[var(--text-primary)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-elevated)]",
  ghost:
    "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-secondary)]",
  subtle:
    "bg-[var(--accent-soft)] text-[var(--accent)] hover:brightness-110 border border-transparent",
  danger:
    "bg-[var(--danger-soft)] text-[var(--danger)] hover:brightness-110 border border-[color-mix(in_srgb,var(--danger)_35%,transparent)]",
};

const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-[13px]",
  md: "h-10 px-4 text-[14px]",
  lg: "h-11 px-5 text-[15px]",
};

export type ButtonProps = HTMLMotionProps<"button"> & {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  fullWidth?: boolean;
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", loading, fullWidth, className, children, disabled, ...props },
  ref,
) {
  return (
    <motion.button
      ref={ref}
      whileTap={{ scale: 0.975 }}
      whileHover={{ y: -0.5 }}
      transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
      className={cn(base, variants[variant], sizes[size], fullWidth && "w-full", className)}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <Spinner /> : null}
      {children as ReactNode}
    </motion.button>
  );
});

export type IconButtonProps = HTMLMotionProps<"button"> & {
  label: string;
  variant?: Variant;
  size?: "sm" | "md";
};

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(
  function IconButton({ label, variant = "ghost", size = "md", className, children, ...props }, ref) {
    return (
      <motion.button
        ref={ref}
        aria-label={label}
        title={label}
        whileTap={{ scale: 0.94 }}
        transition={{ duration: 0.12 }}
        className={cn(
          "inline-flex items-center justify-center rounded-[10px] transition-colors duration-150",
          size === "sm" ? "h-7 w-7" : "h-9 w-9",
          variants[variant],
          className,
        )}
        {...props}
      >
        {children as ReactNode}
      </motion.button>
    );
  },
);

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-block h-3.5 w-3.5 animate-spin rounded-full border-[1.5px] border-current border-t-transparent",
        className,
      )}
      aria-hidden
    />
  );
}
