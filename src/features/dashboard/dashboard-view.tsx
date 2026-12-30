"use client";

import Link from "next/link";
import { useState } from "react";
import { motion } from "framer-motion";

import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState, ProgressBar, Skeleton, SkeletonCard, AnimatedNumber } from "@/components/ui/feedback";
import { GoalCenter } from "@/features/goals/goal-center";
import { Tooltip } from "@/components/ui/overlay";
import { WealthEvolutionChart } from "@/components/charts/wealth-chart";
import { useLocalProfile, useOverview } from "@/hooks/use-finance";
import { formatBRL, formatPercent } from "@/lib/money";
import { formatDateShort, monthsLabel } from "@/lib/utils";
import { GOAL_CATEGORY_LABELS } from "@/lib/validation";
import type { PeriodPreset } from "@/services/analytics";

const PERIODS: { value: PeriodPreset; label: string }[] = [
  { value: "month", label: "Este mês" },
  { value: "quarter", label: "Trimestre" },
  { value: "year", label: "Ano" },
  { value: "all", label: "Tudo" },
];

export function DashboardView() {
  const [period, setPeriod] = useState<PeriodPreset>("month");
  const { data, isLoading, isError, refetch } = useOverview(period);
  const { data: user } = useLocalProfile();

  if (isError) {
    return (
      <Card>
        <EmptyState
          title="Não foi possível carregar o painel"
          description="Verifique sua conexão e tente novamente. Seus dados permanecem salvos."
          action={
            <Button variant="secondary" onClick={() => void refetch()}>
              Tentar novamente
            </Button>
          }
        />
      </Card>
    );
  }

  if (isLoading || !data) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((index) => (
            <SkeletonCard key={index} />
          ))}
        </div>
        <Card>
          <Skeleton className="h-64 w-full rounded-none rounded-b-[12px]" />
        </Card>
      </div>
    );
  }

  const { metrics, mainGoal, evolution, recent, goals } = data;
  const hasGoals = goals.length > 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.02em] text-[var(--text-primary)] md:text-[30px]">
            Painel financeiro
          </h1>
          <p className="mt-1.5 text-[14px] text-[var(--text-secondary)]">
            Visão consolidada do seu patrimônio, {(user?.fullName?.split(" ")[0] ?? "investidor").toLowerCase()}.
          </p>
        </div>
        <div className="flex items-center gap-1 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface-2)] p-1">
          {PERIODS.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setPeriod(option.value)}
              className={
                period === option.value
                  ? "rounded-[7px] bg-[var(--surface-3)] px-3 py-1.5 text-[12.5px] font-medium text-[var(--text-primary)]"
                  : "rounded-[7px] px-3 py-1.5 text-[12.5px] text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
              }
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <GoalCenter />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Total economizado"
          hint="Soma do saldo atual das metas ativas e concluídas."
          value={<AnimatedNumber value={metrics.totalSaved} />}
          footer={`${metrics.activeGoals} ${metrics.activeGoals === 1 ? "meta ativa" : "metas ativas"}`}
          delta={metrics.totalSavedDelta}
          delay={0}
        />
        <MetricCard
          label="Metas ativas"
          hint="Objetivos em andamento, não iniciados ou em risco."
          value={<span className="num">{metrics.activeGoals}</span>}
          footer={
            goals.filter((goal) => goal.metrics.derivedStatus === "at_risk").length > 0
              ? `${goals.filter((goal) => goal.metrics.derivedStatus === "at_risk").length} em risco`
              : "Nenhuma meta em risco"
          }
          delta={null}
          delay={0.05}
        />
        <MetricCard
          label="Economia no período"
          hint="Depósitos líquidos registrados no período selecionado."
          value={<AnimatedNumber value={metrics.monthlySavings} />}
          footer={`${formatBRL(metrics.deposits)} em depósitos · ${formatBRL(metrics.withdrawals)} em retiradas`}
          delta={metrics.monthlySavingsDelta}
          delay={0.1}
        />
        <MetricCard
          label="Taxa média de economia"
          hint="Percentual da renda líquida efetivamente economizado no período."
          value={
            metrics.averageSavingsRate === null ? (
              <span className="text-[var(--text-muted)]">—</span>
            ) : (
              <AnimatedNumber
                value={metrics.averageSavingsRate}
                format={(value) => formatPercent(value)}
              />
            )
          }
          footer={
            metrics.averageSavingsRate === null
              ? "Defina sua renda em Configurações para calcular"
              : `Renda líquida considerada: ${formatBRL(data.financialProfile.monthlyIncome)}`
          }
          delta={null}
          delay={0.15}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {mainGoal ? (
          <Card className="lg:col-span-2">
            <CardHeader
              title="Meta prioritária"
              description="Objetivo com maior prioridade e progresso acumulado."
              action={
                <Link href={`/goals/${mainGoal.id}`} className="shrink-0">
                  <Button variant="secondary" size="sm">
                    Ver detalhes
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><path d="M5 12h14m0 0-5-5m5 5-5 5" /></svg>
                  </Button>
                </Link>
              }
            />
            <CardBody className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[17px] font-semibold text-[var(--text-primary)]">{mainGoal.name}</p>
                  <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                    {GOAL_CATEGORY_LABELS[mainGoal.category as keyof typeof GOAL_CATEGORY_LABELS] ?? "Personalizada"}
                    {mainGoal.targetDate ? ` · prazo ${formatDateShort(mainGoal.targetDate)}` : ""}
                  </p>
                </div>
                <Badge tone={mainGoal.requiredMonthly && mainGoal.plannedMonthly < mainGoal.requiredMonthly ? "warning" : "accent"}>
                  {mainGoal.progressRatio >= 1
                    ? "Concluída"
                    : mainGoal.requiredMonthly && mainGoal.plannedMonthly < mainGoal.requiredMonthly
                      ? "Ritmo abaixo do necessário"
                      : "No ritmo planejado"}
                </Badge>
              </div>

              <ProgressBar value={mainGoal.progressRatio} showValue label="Progresso" />

              <dl className="grid grid-cols-2 gap-4 border-t border-[var(--border-subtle)] pt-4 sm:grid-cols-4">
                <Metric label="Acumulado" value={formatBRL(mainGoal.balance)} />
                <Metric label="Objetivo" value={formatBRL(mainGoal.targetAmount)} />
                <Metric label="Restante" value={formatBRL(mainGoal.remaining)} />
                <Metric
                  label="Conclusão prevista"
                  value={
                    mainGoal.completionDate
                      ? `${formatDateShort(mainGoal.completionDate)} · ${monthsLabel(
                          mainGoal.completionDate
                            ? (new Date(mainGoal.completionDate).getTime() - Date.now()) / (86_400_000 * 30.4375)
                            : 0,
                        )}`
                      : "Sem previsão"
                  }
                />
              </dl>
            </CardBody>
          </Card>
        ) : (
          <Card className="lg:col-span-2">
            <EmptyState
              className="py-14"
              title="Nenhuma meta definida"
              description="Crie sua primeira meta para o painel exibir progresso, prazo e projeção de conclusão."
              action={
                <Link href="/goals">
                  <Button size="sm">Criar meta</Button>
                </Link>
              }
            />
          </Card>
        )}

        <Card>
          <CardHeader title="Metas em andamento" description="Progresso por objetivo ativo." />
          <CardBody className="space-y-4">
            {goals.filter((goal) => goal.metrics.derivedStatus !== "archived" && goal.metrics.derivedStatus !== "completed").length === 0 ? (
              <p className="text-[13px] text-[var(--text-secondary)]">
                Nenhuma meta ativa no momento.
              </p>
            ) : (
              goals
                .filter(
                  (goal) =>
                    goal.metrics.derivedStatus !== "archived" &&
                    goal.metrics.derivedStatus !== "completed",
                )
                .slice(0, 4)
                .map((goal) => (
                  <Link
                    key={goal.id}
                    href={`/goals/${goal.id}`}
                    className="block rounded-[10px] p-2 transition-colors hover:bg-[var(--surface-2)]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[13.5px] font-medium text-[var(--text-primary)]">
                        {goal.name}
                      </span>
                      <span className="num shrink-0 text-[12.5px] text-[var(--text-secondary)]">
                        {formatPercent(goal.metrics.progressRatio * 100, 0)}
                      </span>
                    </div>
                    <ProgressBar className="mt-2" value={goal.metrics.progressRatio} />
                  </Link>
                ))
            )}
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Evolução patrimonial"
          description="Saldo acumulado mês a mês, sem considerar rendimentos financeiros."
          action={
            hasGoals ? (
              <Link href="/history">
                <Button variant="ghost" size="sm">
                  Histórico completo
                </Button>
              </Link>
            ) : null
          }
        />
        <CardBody className="pt-2">
          <WealthEvolutionChart data={evolution} showContributed />
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Atividade recente"
          description="Últimas movimentações registradas nas suas metas."
          action={
            <Link href="/transactions">
              <Button variant="ghost" size="sm">
                Ver todas
              </Button>
            </Link>
          }
        />
        {recent.length === 0 ? (
          <EmptyState
            title="Nenhuma movimentação"
            description="Registre depósitos e retiradas para acompanhar a evolução real das suas metas."
            action={
              <Link href="/transactions">
                <Button size="sm" variant="secondary">
                  Registrar movimentação
                </Button>
              </Link>
            }
          />
        ) : (
          <ul className="divide-y divide-[var(--border-subtle)]">
            {recent.map((item, index) => (
              <motion.li
                key={item.id}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: index * 0.03 }}
                className="flex items-center justify-between gap-4 px-5 py-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={
                      item.amount > 0
                        ? "flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--success-soft)] text-[var(--success)]"
                        : "flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--danger-soft)] text-[var(--danger)]"
                    }
                    aria-hidden
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      {item.amount > 0 ? <path d="M12 5v14M5 12h14" /> : <path d="M5 12h14" />}
                    </svg>
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[13.5px] font-medium text-[var(--text-primary)]">
                      {item.description}
                    </p>
                    <p className="truncate text-[12.5px] text-[var(--text-muted)]">
                      {item.goalName} · {formatDateShort(item.transactionDate)}
                    </p>
                  </div>
                </div>
                <span
                  className={
                    item.amount > 0
                      ? "num shrink-0 text-[14px] font-medium text-[var(--success)]"
                      : "num shrink-0 text-[14px] font-medium text-[var(--danger)]"
                  }
                >
                  {item.amount > 0 ? "+" : "-"}
                  {formatBRL(Math.abs(item.amount))}
                </span>
              </motion.li>
            ))}
          </ul>
        )}
      </Card>

      {goals.length > 0 ? (
        <Card>
          <CardHeader title="Status das metas" description="Classificação automática por prazo e contribuição." />
          <ul className="divide-y divide-[var(--border-subtle)]">
            {goals.slice(0, 5).map((goal) => (
              <li key={goal.id} className="flex items-center justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <p className="truncate text-[13.5px] font-medium text-[var(--text-primary)]">{goal.name}</p>
                  <p className="truncate text-[12.5px] text-[var(--text-muted)]">
                    {formatBRL(goal.metrics.balance)} de {formatBRL(goal.targetAmount)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  {goal.metrics.riskReason ? (
                    <Tooltip content={goal.metrics.riskReason}>
                      <span className="text-[11.5px] text-[var(--text-muted)] underline decoration-dotted">
                        critério
                      </span>
                    </Tooltip>
                  ) : null}
                  <StatusBadge status={goal.metrics.derivedStatus} />
                </div>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </div>
  );
}

function MetricCard({
  label,
  value,
  footer,
  hint,
  delta,
  delay,
}: {
  label: string;
  value: React.ReactNode;
  footer?: string;
  hint: string;
  delta: { pct: number; direction: "up" | "down" | "flat" } | null;
  delay: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.26, delay, ease: [0.22, 1, 0.36, 1] }}
      className="surface-card flex flex-col justify-between gap-3 p-5 transition-colors duration-200 hover:border-[var(--border-strong)]"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <p className="text-[12.5px] font-medium text-[var(--text-secondary)]">{label}</p>
          <Tooltip content={hint}>
            <span className="flex h-4 w-4 items-center justify-center rounded-full text-[10px] text-[var(--text-muted)] ring-1 ring-[var(--border-subtle)]" tabIndex={0}>
              ?
            </span>
          </Tooltip>
        </div>
        {delta ? <DeltaPill delta={delta} /> : null}
      </div>
      <p className="text-[24px] font-semibold leading-none tracking-[-0.02em] text-[var(--text-primary)]">
        {value}
      </p>
      {footer ? (
        <p className="text-[12px] leading-snug text-[var(--text-muted)]">{footer}</p>
      ) : null}
    </motion.div>
  );
}

function DeltaPill({ delta }: { delta: { pct: number; direction: "up" | "down" | "flat" } }) {
  if (delta.direction === "flat") {
    return <span className="text-[11.5px] text-[var(--text-muted)]">estável</span>;
  }
  const up = delta.direction === "up";
  return (
    <span
      className={
        up
          ? "num inline-flex items-center gap-1 rounded-full bg-[var(--success-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--success)]"
          : "num inline-flex items-center gap-1 rounded-full bg-[var(--danger-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--danger)]"
      }
    >
      <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden>
        <path d={up ? "M12 19V5m0 0-6 6m6-6 6 6" : "M12 5v14m0 0 6-6m-6 6-6-6"} />
      </svg>
      {formatPercent(Math.abs(delta.pct))}
    </span>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[12px] text-[var(--text-muted)]">{label}</dt>
      <dd className="num mt-0.5 text-[14.5px] font-medium text-[var(--text-primary)]">{value}</dd>
    </div>
  );
}
