"use client";

import Link from "next/link";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { useGoals } from "@/hooks/use-finance";
import { savingsTargets } from "@/lib/finance/engine";
import { formatBRL, formatPercent } from "@/lib/money";

export function GoalCenter() {
  const { data } = useGoals();
  const goals = (data ?? [])
    .filter((g) => g.metrics.derivedStatus !== "archived")
    .sort((a, b) => a.priority - b.priority || (a.targetDate ?? "9").localeCompare(b.targetDate ?? "9"));
  if (!goals.length) return null;
  const next = goals.find((g) => g.targetDate && g.metrics.remaining > 0 && new Date(`${g.targetDate.slice(0, 10)}T00:00:00`) > new Date());
  const t = next && savingsTargets(next.metrics.remaining, new Date(), new Date(`${next.targetDate!.slice(0, 10)}T00:00:00`));
  const status = (g: (typeof goals)[number]) =>
    g.metrics.remaining <= 0 ? ["Concluída", "success"]
    : g.metrics.atRisk ? ["Atrasada", "warning"]
    : g.metrics.progressRatio >= 0.75 ? ["Perto de concluir", "accent"]
    : !g.targetDate ? ["Sem prazo", "text-muted"]
    : g.metrics.derivedStatus === "not_started" ? ["Não iniciada", "text-muted"]
    : ["No ritmo", "success"];
  return (
    <Card>
      <CardHeader title="Suas metas" description={next && t ? `Próxima contribuição: ${formatBRL(t.weekly)} por semana em ${next.name}` : "Defina um prazo para ver a próxima contribuição"} />
      <CardBody>
        <ul className="divide-y divide-[var(--border-subtle)]">
          {goals.map((g) => {
            const [label, tone] = status(g);
            return (
              <li key={g.id}>
                <Link href={`/goals/${g.id}`} className="flex items-center justify-between gap-3 py-3">
                  <span className="min-w-0 truncate font-medium">{g.name}</span>
                  <span className="flex shrink-0 gap-4 text-[13px]">
                    <span style={{ color: `var(--${tone})` }}>{label}</span>
                    <span className="num w-10 text-right">{formatPercent(g.metrics.progressRatio * 100, 0)}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </CardBody>
    </Card>
  );
}
