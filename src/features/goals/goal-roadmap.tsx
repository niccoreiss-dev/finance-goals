"use client";

import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { forecastCompletion } from "@/lib/finance/engine";
import { formatBRL } from "@/lib/money";
import { formatDateShort } from "@/lib/utils";

export function GoalRoadmap({ target, balance, monthly }: { target: number; balance: number; monthly: number }) {
  const when = (goal: number, amount: number) => {
    const date = amount > 0 ? forecastCompletion(goal, balance, amount, new Date()).completionDate : null;
    return date ? formatDateShort(new Date(date).toISOString()) : "Sem previsão";
  };
  const row = "flex justify-between gap-3 py-2 text-[13.5px]";
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card>
        <CardHeader title="Marcos" />
        <CardBody>
          {[25, 50, 75, 100].map((p) => (
            <p key={p} className={row}>
              <span>{p}% ({formatBRL(Math.ceil((target * p) / 100))})</span>
              <span>{balance >= (target * p) / 100 ? "Alcançado" : when(Math.ceil((target * p) / 100), monthly)}</span>
            </p>
          ))}
        </CardBody>
      </Card>
      {balance < target && monthly > 0 && (
        <Card>
          <CardHeader title="Cenários" description="Sem contar rendimentos" />
          <CardBody>
            {([["Conservador", 0.75], ["Moderado", 1], ["Acelerado", 1.5]] as const).map(([label, factor]) => (
              <p key={label} className={row}>
                <span>{label}: {formatBRL(Math.round(monthly * factor))}/mês</span>
                <span>{when(target, Math.round(monthly * factor))}</span>
              </p>
            ))}
          </CardBody>
        </Card>
      )}
    </div>
  );
}
