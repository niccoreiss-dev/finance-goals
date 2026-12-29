import type { Metadata } from "next";

import { DashboardView } from "@/features/dashboard/dashboard-view";

export const metadata: Metadata = { title: "Finance Goals" };

export default function HomePage() {
  return <DashboardView />;
}
