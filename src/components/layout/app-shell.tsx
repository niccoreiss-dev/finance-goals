"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

import { MobileTabBar, Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { SplashScreen, shouldShowSplash } from "@/components/branding/splash-screen";

type SplashState = "checking" | "visible" | "done";

export function AppShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [splashState, setSplashState] = useState<SplashState>("checking");
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    try {
      setSplashState(shouldShowSplash() ? "visible" : "done");
    } catch {
      setSplashState("done");
    }
  }, []);

  if (splashState === "checking") {
    return <div className="min-h-screen bg-[#090B0F]" />;
  }

  return (
    <div className="flex min-h-screen bg-[var(--bg)]">
      <SplashScreen active={splashState === "visible"} onDone={() => setSplashState("done")} />
      <Sidebar
        collapsed={collapsed}
        onToggle={() => setCollapsed((value) => !value)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onOpenMobileNav={() => setMobileOpen(true)} />
        <main className="flex-1 pb-[72px] lg:pb-0">
          <div className="mx-auto w-full max-w-[1320px] px-4 py-6 md:px-8 md:py-8">
            <AnimatePresence mode="wait">
              <motion.div
                key={typeof window === "undefined" ? "ssr" : window.location.pathname}
                initial={{ opacity: 0, y: reducedMotion ? 0 : 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: reducedMotion ? 0 : -4 }}
                transition={{ duration: reducedMotion ? 0.12 : 0.24, ease: [0.22, 1, 0.36, 1] }}
              >
                {children}
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
      </div>
      <MobileTabBar />
    </div>
  );
}
