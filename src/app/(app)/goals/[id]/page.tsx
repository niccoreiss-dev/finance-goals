import type { Metadata } from "next";

import { GoalDetailView } from "@/features/goals/goal-detail-view";

export const metadata: Metadata = { title: "Detalhe da meta" };

export default async function GoalDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <GoalDetailView goalId={id} />;
}
