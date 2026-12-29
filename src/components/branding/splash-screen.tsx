"use client";

import { useEffect } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

import { FinanceGoalsMark } from "@/components/branding/finance-logo";

const SESSION_KEY = "fg-splash-seen";

export function SplashScreen({
  active,
  onDone,
}: {
  active: boolean;
  onDone: () => void;
}) {
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (!active) return;
    const duration = reducedMotion ? 450 : 2400;
    const timeout = window.setTimeout(() => {
      window.sessionStorage.setItem(SESSION_KEY, "1");
      onDone();
    }, duration);
    return () => window.clearTimeout(timeout);
  }, [active, onDone, reducedMotion]);

  return (
    <AnimatePresence>
      {active ? (
        <motion.div
          key="splash"
          className="fixed inset-0 z-[200] flex items-center justify-center bg-[#090B0F]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reducedMotion ? 0.14 : 0.42, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="relative flex flex-col items-center justify-center px-6 text-center">
            <motion.div
              initial={{ opacity: 0, scale: 0.86 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: reducedMotion ? 0.16 : 0.55, ease: [0.22, 1, 0.36, 1] }}
            >
              <FinanceGoalsMark className="h-20 w-20" animated={!reducedMotion} />
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: reducedMotion ? 0 : 0.18, duration: reducedMotion ? 0.14 : 0.36 }}
              className="mt-5"
            >
              <p className="text-[13px] font-semibold tracking-[0.18em] text-[var(--text-primary)] md:text-[15px]">
                FINANCE GOALS
              </p>
              <p className="mt-1 text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                Wealth Management Suite
              </p>
            </motion.div>

            <div className="mt-6 h-[2px] w-44 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--text-muted)_20%,transparent)]">
              <motion.div
                initial={{ scaleX: 0, originX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: reducedMotion ? 0.35 : 1.9, ease: [0.22, 1, 0.36, 1] }}
                className="h-full w-full rounded-full bg-[var(--accent)]"
              />
            </div>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

export function shouldShowSplash() {
  if (typeof window === "undefined") return false;
  return window.sessionStorage.getItem(SESSION_KEY) !== "1";
}
