"use client";

import Link from "next/link";
import { useState } from "react";

import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState, ProgressBar, ProgressRing, Skeleton } from "@/components/ui/feedback";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Tooltip } from "@/components/ui/overlay";
import { ProjectionChart } from "@/components/charts/wealth-chart";
import { SavingsBreakdown } from "@/features/goals/savings-breakdown";
import { GoalRoadmap } from "@/features/goals/goal-roadmap";
import { GoalFormModal } from "@/features/goals/goal-form-modal";
import { TransactionFormModal } from "@/features/transactions/transaction-form-modal";
import { useGoal, useTransactions } from "@/hooks/use-finance";
import { formatBRL, formatPercent } from "@/lib/money";
import { formatDateShort, monthsLabel } from "@/lib/utils";
import { GOAL_CATEGORY_LABELS, TRANSACTION_TYPE_LABELS } from "@/lib/validation";
import type { TransactionDTO } from "@/services/transactions";

type TransactionRow = TransactionDTO & { id: string };

export function GoalDetailView({ goalId }: { goalId: string }) {
  const { data: goal, isLoading, isError } = useGoal(goalId);
  const [page, setPage] = useState(1);
  const transactions = useTransactions({ goalId, page, pageSize: 8 });
  const [editOpen, setEditOpen] = useState(false);
  const [txOpen, setTxOpen] = useState(false);
  const [txType, setTxType] = useState<"deposit" | "withdrawal" | "adjustment">("deposit");
  if (isError) {
    return (
      <Card>
        <EmptyState title="Meta não encontrada" description="O objetivo pode ter sido excluído." action={<Link href="/goals"><Button variant="secondary">Voltar para metas</Button></Link>} />
      </Card>
    );
  }

  if (isLoading || !goal) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Card>
          <CardBody className="space-y-4">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-2 w-full" />
            <Skeleton className="h-48 w-full" />
          </CardBody>
        </Card>
      </div>
    );
  }

  const metrics = goal.metrics;
  const projectionData = goal.plan
    ? buildProjection(goal.targetAmount, metrics.balance, goal.plan.monthlyContribution)
    : [];

  const columns: Column<TransactionRow>[] = [
    {
      key: "date",
      header: "Data",
      render: (row) => <span className="num">{formatDateShort(row.transactionDate)}</span>,
    },
    {
      key: "type",
      header: "Tipo",
      render: (row) => (
        <Badge tone={row.amount > 0 ? "success" : "danger"}>{TRANSACTION_TYPE_LABELS[row.type]}</Badge>
      ),
    },
    { key: "description", header: "Descrição", render: (row) => <span className="text-[var(--text-primary)]">{row.description}</span> },
    { key: "goal", header: "Valor", align: "right", render: (row) => (
      <span className={row.amount > 0 ? "num font-medium text-[var(--success)]" : "num font-medium text-[var(--danger)]"}>
        {row.amount > 0 ? "+" : "-"}
        {formatBRL(Math.abs(row.amount))}
      </span>
    ) },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href="/goals" className="mb-2 inline-flex items-center gap-1.5 text-[12.5px] text-[var(--text-muted)] transition-colors hover:text-[var(--text-secondary)]">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M19 12H5m0 0 5 5m-5-5 5-5" /></svg>
            Metas
          </Link>
          <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.02em] md:text-[30px]">{goal.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <StatusBadge status={metrics.derivedStatus} />
            <Badge>{GOAL_CATEGORY_LABELS[goal.category as keyof typeof GOAL_CATEGORY_LABELS] ?? "Personalizada"}</Badge>
            {goal.targetDate ? (
              <Badge tone={metrics.atRisk ? "warning" : "neutral"}>Prazo {formatDateShort(goal.targetDate)}</Badge>
            ) : null}
            {goal.plan ? (
              <Badge tone="accent">Plano {formatBRL(goal.plan.monthlyContribution)}/mês</Badge>
            ) : (
              <Link href="/planning">
                <Badge tone="info">Sem plano — planejar</Badge>
              </Link>
            )}
          </div>
          {goal.description ? (
            <p className="mt-3 max-w-2xl text-[14px] leading-relaxed text-[var(--text-secondary)]">{goal.description}</p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              setTxType("deposit");
              setTxOpen(true);
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M12 5v14M5 12h14" /></svg>
            Depósito
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setTxType("withdrawal");
              setTxOpen(true);
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M5 12h14" /></svg>
            Retirada
          </Button>
          <Button onClick={() => setEditOpen(true)}>Editar meta</Button>
        </div>
      </div>

      {metrics.riskReason ? (
        <div className="flex items-start gap-3 rounded-[12px] border border-[color-mix(in_srgb,var(--warning)_28%,transparent)] bg-[var(--warning-soft)] px-4 py-3">
          <span className="mt-0.5 text-[var(--warning)]">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><path d="M12 8v5m0 3h.01M10.3 3.9 2.6 17a1.6 1.6 0 0 0 1.4 2.4h16a1.6 1.6 0 0 0 1.4-2.4L13.7 3.9a1.6 1.6 0 0 0-2.8 0Z" /></svg>
          </span>
          <div>
            <p className="text-[13.5px] font-medium text-[var(--warning)]">Meta classificada como em risco</p>
            <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">{metrics.riskReason}</p>
          </div>
        </div>
      ) : null}

      {goal.targetDate ? <SavingsBreakdown remaining={metrics.remaining} deadline={goal.targetDate} /> : null}

      <GoalRoadmap target={goal.targetAmount} balance={metrics.balance} monthly={goal.plan?.monthlyContribution ?? metrics.requiredMonthly ?? 0} />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardBody className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-[12.5px] text-[var(--text-secondary)]">Progresso acumulado</p>
                <p className="num mt-1 text-[28px] font-semibold leading-none tracking-[-0.02em] text-[var(--text-primary)]">
                  {formatBRL(metrics.balance)}
                </p>
                <p className="mt-1.5 text-[13px] text-[var(--text-muted)]">
                  de {formatBRL(goal.targetAmount)} · restam {formatBRL(metrics.remaining)}
                </p>
              </div>
              <ProgressRing
                value={metrics.progressRatio}
                size={92}
                stroke={7}
                tone={metrics.derivedStatus === "completed" ? "success" : metrics.atRisk ? "warning" : "accent"}
              >
                <span className="num text-[15px] font-semibold">{formatPercent(metrics.progressRatio * 100, 0)}</span>
              </ProgressRing>
            </div>
            <ProgressBar value={metrics.progressRatio} showValue label="Conclusão" />

            <dl className="grid grid-cols-2 gap-4 border-t border-[var(--border-subtle)] pt-4 sm:grid-cols-4">
              <Detail label="Contribuição planejada" value={goal.plan ? `${formatBRL(goal.plan.monthlyContribution)}/mês` : "Sem plano"} />
              <Detail label="Contribuição necessária" value={metrics.requiredMonthly ? `${formatBRL(metrics.requiredMonthly)}/mês` : "Sem prazo"} />
              <Detail label="Prazo restante" value={metrics.remainingMonths ? monthsLabel(metrics.remainingMonths) : goal.targetDate ? "Prazo expirado" : "Sem prazo"} />
              <Detail
                label="Conclusão prevista"
                value={metrics.forecast?.completionDate ? formatDateShort(metrics.forecast.completionDate) : "Sem previsão"}
              />
            </dl>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Projeção determinística" description="Sem rendimentos — apenas aportes." />
          <CardBody className="pt-2">
            {projectionData.length > 0 ? (
              <ProjectionChart data={projectionData} target={goal.targetAmount} height={200} />
            ) : (
              <EmptyState
                className="py-8"
                title="Sem projeção"
                description="Defina um plano de contribuição para projetar a curva de acumulação."
                action={
                  <Link href="/planning">
                    <Button size="sm" variant="secondary">
                      Ir para planejamento
                    </Button>
                  </Link>
                }
              />
            )}
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Histórico de movimentações"
          description="Fonte de verdade do saldo desta meta."
          action={
            <Button variant="secondary" size="sm" onClick={() => setTxOpen(true)}>
              Registrar
            </Button>
          }
        />
        {transactions.isLoading ? (
          <CardBody className="space-y-3">
            {[0, 1, 2].map((index) => (
              <Skeleton key={index} className="h-10 w-full" />
            ))}
          </CardBody>
        ) : (transactions.data?.items.length ?? 0) === 0 ? (
          <EmptyState
            title="Nenhuma movimentação"
            description="Registre o primeiro depósito para começar a acompanhar a evolução."
          />
        ) : (
          <>
            <DataTable columns={columns} rows={transactions.data?.items ?? []} />
            <footer className="flex items-center justify-between gap-3 border-t border-[var(--border-subtle)] px-5 py-3">
              <p className="num text-[12.5px] text-[var(--text-muted)]">
                Página {transactions.data?.page} de {Math.max(1, Math.ceil((transactions.data?.total ?? 0) / (transactions.data?.pageSize ?? 8)))}
              </p>
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>
                  Anterior
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={page >= Math.ceil((transactions.data?.total ?? 0) / (transactions.data?.pageSize ?? 8))}
                  onClick={() => setPage((value) => value + 1)}
                >
                  Próxima
                </Button>
              </div>
            </footer>
          </>
        )}
      </Card>

      {goal.plan && goal.plan.revisions.length > 0 ? (
        <Card>
          <CardHeader title="Revisões do plano" description="Histórico preservado de cada replanejamento." />
          <ul className="divide-y divide-[var(--border-subtle)]">
            {goal.plan.revisions
              .slice()
              .reverse()
              .map((revision) => (
                <li key={revision.id} className="flex items-center justify-between gap-4 px-5 py-3">
                  <div className="min-w-0">
                    <p className="text-[13.5px] text-[var(--text-primary)]">{revision.reason}</p>
                    <p className="num text-[12.5px] text-[var(--text-muted)]">
                      {formatDateShort(revision.createdAt)}
                      {revision.targetDate ? ` · prazo ${formatDateShort(revision.targetDate)}` : ""}
                    </p>
                  </div>
                  <span className="num shrink-0 text-[13.5px] font-medium text-[var(--text-primary)]">
                    {formatBRL(revision.monthlyContribution)}/mês
                  </span>
                </li>
              ))}
          </ul>
        </Card>
      ) : null}

      <GoalFormModal open={editOpen} onClose={() => setEditOpen(false)} goal={goal} />
      <TransactionFormModal open={txOpen} onClose={() => setTxOpen(false)} defaultGoalId={goal.id} defaultType={txType} />
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[12px] text-[var(--text-muted)]">{label}</dt>
      <dd className="num mt-0.5 text-[14px] font-medium text-[var(--text-primary)]">{value}</dd>
    </div>
  );
}

/** Local deterministic projection using the same engine maths. */
function buildProjection(target: number, current: number, monthly: number) {
  const points: { date: string; balance: number }[] = [];
  const start = new Date();
  let balance = current;
  points.push({ date: start.toISOString(), balance });
  const horizon = monthly > 0 ? Math.min(36, Math.ceil((target - current) / monthly) + 2) : 12;
  for (let i = 1; i <= Math.max(horizon, 12); i += 1) {
    if (balance < target) balance += monthly;
    const date = new Date(start);
    date.setMonth(date.getMonth() + i);
    points.push({ date: date.toISOString(), balance });
  }
  return points;
}
