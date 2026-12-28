"use client";

import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState, Skeleton, SkeletonCard } from "@/components/ui/feedback";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { ProgressBar } from "@/components/ui/feedback";
import { ContributionChart, PlanComparisonChart } from "@/components/charts/contribution-chart";
import { WealthEvolutionChart } from "@/components/charts/wealth-chart";
import { useReports } from "@/hooks/use-finance";
import { formatBRL, formatPercent } from "@/lib/money";
import { GOAL_CATEGORY_LABELS } from "@/lib/validation";

export function ReportsView() {
  const { data, isLoading } = useReports();

  if (isLoading || !data) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((index) => (
            <SkeletonCard key={index} />
          ))}
        </div>
        <Card><CardBody><Skeleton className="h-56 w-full" /></CardBody></Card>
      </div>
    );
  }

  const { totals, monthly, planComparison, categoryBreakdown, goalProgress } = data;
  const hasActivity = monthly.some((point) => point.contributed !== 0);

  if (!hasActivity && goalProgress.length === 0) {
    return (
      <Card>
        <EmptyState
          className="py-20"
          title="Sem dados analíticos"
          description="Crie metas e registre movimentações para gerar relatórios com dados reais."
        />
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.02em] md:text-[30px]">
          Relatórios
        </h1>
        <p className="mt-1.5 max-w-3xl text-[14px] text-[var(--text-secondary)]">
          Análise de patrimônio, contribuições e aderência entre o planejado e o realizado.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Patrimônio acumulado" value={formatBRL(totals.totalSaved)} />
        <Metric label="Total depositado" value={formatBRL(totals.totalDeposits)} />
        <Metric label="Total retirado" value={formatBRL(totals.totalWithdrawals)} />
        <Metric
          label="Média mensal aportada"
          value={totals.averageMonthlyContribution !== null ? formatBRL(totals.averageMonthlyContribution) : "—"}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Evolução patrimonial"
            description="Saldo consolidado nos últimos 12 meses, sem rendimentos."
          />
          <CardBody className="pt-2">
            <WealthEvolutionChart data={monthly.map((point) => ({ label: point.label, balance: point.balance }))} />
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Indicadores" description="Síntese de performance." />
          <CardBody className="space-y-4">
            <Indicator
              label="Taxa de economia sobre a renda"
              value={totals.savingsRate !== null ? formatPercent(totals.savingsRate) : "—"}
              hint="Média mensal aportada dividida pela renda líquida cadastrada."
            />
            <Indicator label="Metas concluídas" value={String(totals.completedGoals)} />
            <Indicator label="Metas ativas" value={String(totals.activeGoals)} />
            <Indicator
              label="Metas em risco"
              value={String(totals.atRiskGoals)}
              tone={totals.atRiskGoals > 0 ? "warning" : "success"}
            />
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader title="Contribuição mensal" description="Depósitos e retiradas por mês." />
        <CardBody className="pt-2">
          <ContributionChart data={monthly.map((point) => ({ label: point.label, deposits: point.deposits, withdrawals: point.withdrawals }))} />
        </CardBody>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Planejado versus realizado"
            description="Comparação por meta com plano ativo."
          />
          <CardBody className="pt-2">
            <PlanComparisonChart
              data={planComparison.map((item) => ({
                goalName: item.goalName,
                plannedTotal: item.plannedTotal,
                realizedTotal: item.realizedTotal,
              }))}
            />
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Aderência ao plano" description="Percentual do planejado que foi efetivamente aportado." />
          {planComparison.length === 0 ? (
            <EmptyState
              className="py-12"
              title="Nenhum plano ativo"
              description="Aplique uma estratégia no planejamento para comparar planejado e realizado."
            />
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)]">
              {planComparison.map((item) => (
                <li key={item.goalId} className="px-5 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <p className="truncate text-[13.5px] font-medium text-[var(--text-primary)]">{item.goalName}</p>
                    <span className="num text-[12.5px] text-[var(--text-secondary)]">
                      {item.adherence !== null ? formatPercent(item.adherence) : "—"}
                    </span>
                  </div>
                  <div className="num mt-1 flex items-center justify-between text-[12px] text-[var(--text-muted)]">
                    <span>Planejado {formatBRL(item.plannedTotal)}</span>
                    <span>Realizado {formatBRL(item.realizedTotal)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Distribuição por categoria" description="Saldo acumulado e objetivo." />
          {categoryBreakdown.length === 0 ? (
            <EmptyState className="py-12" title="Nenhuma categoria" description="Crie metas para visualizar a distribuição." />
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)]">
              {categoryBreakdown
                .slice()
                .sort((a, b) => b.balance - a.balance)
                .map((item) => (
                  <li key={item.category} className="px-5 py-3">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-[13.5px] font-medium text-[var(--text-primary)]">
                        {GOAL_CATEGORY_LABELS[item.category as keyof typeof GOAL_CATEGORY_LABELS] ?? "Personalizada"}
                      </p>
                      <span className="num text-[12.5px] text-[var(--text-secondary)]">
                        {formatBRL(item.balance)} / {formatBRL(item.target)}
                      </span>
                    </div>
                    <ProgressBar className="mt-2" value={item.target > 0 ? item.balance / item.target : 0} />
                  </li>
                ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title="Progresso por meta" description="Status atual e percentual concluído." />
          {goalProgress.length === 0 ? (
            <EmptyState className="py-12" title="Nenhuma meta" description="Crie metas para acompanhar o progresso." />
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)]">
              {goalProgress.map((item) => (
                <li key={item.goalId} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-[13.5px] font-medium text-[var(--text-primary)]">{item.name}</p>
                    <p className="num truncate text-[12px] text-[var(--text-muted)]">
                      {formatBRL(item.balance)} de {formatBRL(item.targetAmount)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <Badge tone="neutral">{formatPercent(item.progressRatio * 100, 0)}</Badge>
                    <StatusBadge status={item.derivedStatus} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardBody>
        <p className="text-[12.5px] text-[var(--text-secondary)]">{label}</p>
        <p className="num mt-1.5 text-[22px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
          {value}
        </p>
      </CardBody>
    </Card>
  );
}

function Indicator({
  label,
  value,
  hint,
  tone = "neutral",
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "neutral" | "success" | "warning";
}) {
  const colors: Record<string, string> = {
    neutral: "var(--text-primary)",
    success: "var(--success)",
    warning: "var(--warning)",
  };
  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <p className="text-[13px] text-[var(--text-secondary)]">{label}</p>
        {hint ? <p className="mt-0.5 text-[11.5px] leading-snug text-[var(--text-muted)]">{hint}</p> : null}
      </div>
      <p className="num shrink-0 text-[16px] font-semibold" style={{ color: colors[tone] }}>
        {value}
      </p>
    </div>
  );
}
