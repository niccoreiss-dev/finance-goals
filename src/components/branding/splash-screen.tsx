"use client";

import { useEffect } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";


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
    const duration = reducedMotion ? 450 : 2900;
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
          <div className="flex flex-col items-center gap-6">
            <svg viewBox="12 12 72 72" className="h-20 w-20 overflow-visible" aria-hidden>
              <motion.path d="M18 18H78V78H67V29H18Z" fill="#F4F6FA" initial={reducedMotion ? false : { opacity: 0, x: 24, y: -24 }} animate={{ opacity: 1, x: 0, y: 0 }} transition={{ delay: 0.45, duration: 0.8, ease: [0.22, 1, 0.36, 1] }} />
              <motion.path d="M18 39H57V78H46V50H18Z" fill="#929BAA" initial={reducedMotion ? false : { opacity: 0, x: -4, y: 28 }} animate={{ opacity: 1, x: 0, y: 0 }} transition={{ delay: 0.3, duration: 0.8, ease: [0.22, 1, 0.36, 1] }} />
              <motion.path d="M18 60H36V78H18Z" fill="#A3E635" initial={reducedMotion ? false : { opacity: 0, x: -24, y: 8 }} animate={{ opacity: 1, x: 0, y: 0 }} transition={{ delay: 0.15, duration: 0.8, ease: [0.22, 1, 0.36, 1] }} />
            </svg>
            <motion.p className="text-[15px] font-semibold tracking-[0.24em] text-[#F4F6FA]"
              initial={reducedMotion ? false : { clipPath: "inset(0 100% 0 0)" }}
              animate={{ clipPath: "inset(0 0% 0 0)" }}
              transition={{ delay: 1.2, duration: 0.9, ease: [0.65, 0, 0.35, 1] }}>
              FINANCE GOALS
            </motion.p>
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
