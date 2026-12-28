"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useInView, useMotionValue, useSpring } from "framer-motion";

import { cn } from "@/lib/utils";
import { formatBRL, formatPercent } from "@/lib/money";

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "animate-pulse rounded-[8px] bg-[color-mix(in_srgb,var(--text-muted)_16%,transparent)]",
        className,
      )}
    />
  );
}

export function SkeletonCard() {
  return (
    <div className="surface-card p-5">
      <Skeleton className="h-3 w-24" />
      <Skeleton className="mt-4 h-7 w-32" />
      <Skeleton className="mt-3 h-3 w-40" />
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
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 px-6 py-12 text-center",
        className,
      )}
    >
      {icon ? (
        <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-secondary)] text-[var(--text-muted)]">
          {icon}
        </span>
      ) : null}
      <div>
        <p className="text-[15px] font-semibold text-[var(--text-primary)]">{title}</p>
        {description ? (
          <p className="mx-auto mt-1 max-w-sm text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
            {description}
          </p>
        ) : null}
      </div>
      {action}
    </div>
  );
}

/** Progress bar with interpolated spring animation. */
export function ProgressBar({
  value,
  tone = "accent",
  className,
  label,
  showValue,
}: {
  value: number; // 0..1
  tone?: "accent" | "success" | "warning" | "danger";
  className?: string;
  label?: string;
  showValue?: boolean;
}) {
  const clamped = Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
  const motionValue = useMotionValue(0);
  const scaleX = useSpring(motionValue, { stiffness: 90, damping: 20, mass: 0.6 });

  useEffect(() => {
    motionValue.set(clamped);
  }, [clamped, motionValue]);

  const colors: Record<string, string> = {
    accent: "var(--accent)",
    success: "var(--success)",
    warning: "var(--warning)",
    danger: "var(--danger)",
  };

  return (
    <div className={cn("w-full", className)}>
      {label || showValue ? (
        <div className="mb-2 flex items-center justify-between text-[12.5px]">
          <span className="text-[var(--text-secondary)]">{label}</span>
          {showValue ? (
            <span className="num font-medium text-[var(--text-primary)]">
              {formatPercent(clamped * 100, 1)}
            </span>
          ) : null}
        </div>
      ) : null}
      <div
        role="progressbar"
        aria-valuenow={Math.round(clamped * 100)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label ?? "Progresso"}
        className="h-1.5 w-full overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--text-muted)_22%,transparent)]"
      >
        <motion.div
          style={{ scaleX, originX: 0, backgroundColor: colors[tone] }}
          className="h-full w-full rounded-full"
        />
      </div>
    </div>
  );
}

export function ProgressRing({
  value,
  size = 72,
  stroke = 6,
  children,
  tone = "accent",
}: {
  value: number;
  size?: number;
  stroke?: number;
  children?: React.ReactNode;
  tone?: "accent" | "success" | "warning";
}) {
  const clamped = Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const colors: Record<string, string> = {
    accent: "var(--accent)",
    success: "var(--success)",
    warning: "var(--warning)",
  };

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="color-mix(in srgb, var(--text-muted) 25%, transparent)"
          strokeWidth={stroke}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={colors[tone]}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: circumference * (1 - (mounted ? clamped : 0)) }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">{children}</div>
    </div>
  );
}

/** Number count-up used by metric cards. */
export function AnimatedNumber({
  value,
  format = (v: number) => formatBRL(Math.round(v)),
  className,
}: {
  value: number;
  format?: (value: number) => string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const [display, setDisplay] = useState(() => format(0));
  const spring = useSpring(0, { stiffness: 70, damping: 22, mass: 0.8 });

  useEffect(() => {
    if (!inView) return;
    spring.set(value);
  }, [inView, spring, value]);

  useEffect(() => {
    return spring.on("change", (latest) => setDisplay(format(latest)));
  }, [spring, format]);

  return (
    <span ref={ref} className={cn("num", className)}>
      {display}
    </span>
  );
}
