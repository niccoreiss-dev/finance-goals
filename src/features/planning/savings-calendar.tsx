"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { useGoals } from "@/hooks/use-finance";
import { savingsTargets } from "@/lib/finance/engine";
import { listTransactions } from "@/lib/local/finance-state";
import { formatBRL } from "@/lib/money";

const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function SavingsCalendar() {
  const [offset, setOffset] = useState(0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const first = new Date(today.getFullYear(), today.getMonth() + offset, 1);
  const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const { data: goals } = useGoals();
  const { data: tx } = useQuery({
    queryKey: ["transactions", "calendar", key(first)],
    queryFn: () => listTransactions({ from: new Date(first.getTime() - 86_400_000), to: new Date(first.getFullYear(), first.getMonth() + 1, 1), pageSize: 100 }),
  });
  const plans = (goals ?? []).flatMap((g) => {
    if (!g.targetDate || g.metrics.derivedStatus === "archived") return [];
    const end = new Date(`${g.targetDate.slice(0, 10)}T00:00:00`);
    const t = savingsTargets(g.metrics.remaining, today, end);
    return t ? [{ end, daily: t.daily }] : [];
  });
  const days = Array.from({ length: count }, (_, i) => {
    const date = new Date(first.getFullYear(), first.getMonth(), i + 1);
    const saved = (tx?.items ?? []).filter((t) => t.transactionDate.slice(0, 10) === key(date)).reduce((sum, t) => sum + t.amount, 0);
    const target = date >= today ? plans.filter((p) => date < p.end).reduce((sum, p) => sum + p.daily, 0) : 0;
    return { day: i + 1, saved, target };
  });
  const total = (field: "saved" | "target") => days.reduce((sum, d) => sum + d[field], 0);
  return (
    <Card>
      <CardHeader title="Calendário de economia" description={`Guardado no mês: ${formatBRL(total("saved"))}. Previsto de hoje ao fim do mês: ${formatBRL(total("target"))}.`} />
      <CardBody>
        <div className="mb-3 flex items-center justify-between">
          <button type="button" className="px-3 py-2" aria-label="Mês anterior" onClick={() => setOffset(offset - 1)}>‹</button>
          <span className="text-[14px] font-medium">{first.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}</span>
          <button type="button" className="px-3 py-2" aria-label="Próximo mês" onClick={() => setOffset(offset + 1)}>›</button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center">
          {["D", "S", "T", "Q", "Q", "S", "S"].map((d, i) => <span key={i} className="text-[11px] text-[var(--text-muted)]">{d}</span>)}
          {Array.from({ length: first.getDay() }, (_, i) => <span key={`v${i}`} />)}
          {days.map((d) => (
            <div key={d.day} className="min-h-14 min-w-0 rounded-md border border-[var(--border-subtle)] py-1 text-[9.5px] md:text-[12px]">
              <p>{d.day}</p>
              {d.saved !== 0 && <p className="num" style={{ color: d.saved > 0 ? "var(--success)" : "var(--danger)" }}>{formatBRL(d.saved)}</p>}
              {d.target > 0 && <p className="num text-[var(--text-muted)]">{formatBRL(d.target)}</p>}
            </div>
          ))}
        </div>
        <p className="mt-3 text-[12px] text-[var(--text-muted)]">Em verde, o que você guardou. Em cinza, o previsto para as metas com prazo.</p>
      </CardBody>
    </Card>
  );
}
