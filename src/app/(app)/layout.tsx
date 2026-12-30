import { AuthGate } from "@/features/auth/auth-gate";
import type { ReactNode } from "react";

import { AppProviders } from "@/providers/app-providers";
import { AppShell } from "@/components/layout/app-shell";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <AppProviders>
      <AuthGate><AppShell>{children}</AppShell></AuthGate>
    </AppProviders>
  );
}
