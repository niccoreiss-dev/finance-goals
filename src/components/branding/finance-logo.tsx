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
  const Wrapper = animated ? motion.svg : "svg";
  return (
    <Wrapper
      viewBox="0 0 96 96"
      fill="none"
      aria-hidden
      className={cn("h-12 w-12", className)}
      {...(animated
        ? {
            initial: { opacity: 0, scale: 0.88, rotate: -4 },
            animate: { opacity: 1, scale: 1, rotate: 0 },
            transition: { duration: 0.52, ease: [0.22, 1, 0.36, 1] },
          }
        : {})}
    >
      <rect x="10" y="10" width="76" height="76" rx="24" fill="color-mix(in srgb, var(--accent) 16%, transparent)" stroke="color-mix(in srgb, var(--accent) 32%, transparent)" />
      <path d="M27 64V42.5L40 30v21.5L27 64Z" fill="var(--accent)" fillOpacity="0.92" />
      <path d="M43.5 64V24L56.5 36.5v27.5H43.5Z" fill="var(--text-primary)" fillOpacity="0.92" />
      <path d="M60 64V42.5L73 33v31H60Z" fill="var(--text-secondary)" fillOpacity="0.9" />
      <path d="M27 64h46" stroke="var(--text-primary)" strokeOpacity="0.38" strokeWidth="3" strokeLinecap="round" />
    </Wrapper>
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
