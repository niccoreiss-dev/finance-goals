import type { Metadata } from "next";

import { PlanningView } from "@/features/planning/planning-view";

export const metadata: Metadata = { title: "Planejamento financeiro" };

export default function PlanningPage() {
  return <PlanningView />;
}
