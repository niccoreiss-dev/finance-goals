"use client";

import { motion } from "framer-motion";

import { cn } from "@/lib/utils";

export function FinanceGoalsMark({
  className,
  animated,
}: {
  className?: string;
  animated?: boolean;
}) {
  const Svg = animated ? motion.svg : "svg";
  return (
    <Svg viewBox="12 12 72 72" aria-hidden className={cn("h-12 w-12", className)}
      {...(animated ? { initial: { opacity: 0 }, animate: { opacity: 1 } } : {})}>
      <path d="M18 18H78V78H67V29H18Z" fill="var(--text-primary)" />
      <path d="M18 39H57V78H46V50H18Z" fill="var(--text-secondary)" />
      <path d="M18 60H36V78H18Z" fill="var(--accent)" />
    </Svg>
  );
}

export function FinanceGoalsWordmark({
  stacked,
  animated,
}: {
  stacked?: boolean;
  animated?: boolean;
}) {
  const Wrapper = animated ? motion.div : "div";
  return (
    <Wrapper
      className={cn("flex min-w-0 items-center gap-3", stacked && "flex-col gap-3 text-center")}
      {...(animated
        ? {
            initial: { opacity: 0, y: 10 },
            animate: { opacity: 1, y: 0 },
            transition: { delay: 0.25, duration: 0.42, ease: [0.22, 1, 0.36, 1] },
          }
        : {})}
    >
      <FinanceGoalsMark animated={animated} className={stacked ? "h-14 w-14" : "h-10 w-10"} />
      <div>
        <div className="text-[14px] font-semibold tracking-[0.01em] text-[var(--text-primary)] md:text-[16px]">
          FINANCE GOALS
        </div>
        <div className="mt-0.5 text-[10.5px] uppercase tracking-[0.18em] text-[var(--text-muted)]">
          Wealth Interface
        </div>
      </div>
    </Wrapper>
  );
}
