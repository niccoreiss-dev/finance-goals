import type { Metadata } from "next";

import { SavingsCalendar } from "@/features/planning/savings-calendar";
import { PlanningView } from "@/features/planning/planning-view";

export const metadata: Metadata = { title: "Planejamento financeiro" };

export default function PlanningPage() {
  return (
    <div className="space-y-6">
      <PlanningView />
      <SavingsCalendar />
    </div>
  );
}
