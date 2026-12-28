"use client";

import { useEffect, useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState, Skeleton } from "@/components/ui/feedback";
import { CurrencyInput, DatePicker, Field, Input, Select } from "@/components/ui/input";
import { Tooltip } from "@/components/ui/overlay";
import { useToast } from "@/components/ui/toast";
import { ProjectionChart } from "@/components/charts/wealth-chart";
import {
  useFinancialProfile,
  useGoals,
  usePlanner,
  useSaveFinancialProfile,
  type PlanEngineResult,
} from "@/hooks/use-finance";
import { formatBRL, formatNumber, formatPercent } from "@/lib/money";
import { formatDateShort, monthsLabel, toInputDate } from "@/lib/utils";
import { PLANNING_MODE_LABELS } from "@/lib/validation";

type Mode = "income_based" | "fixed_contribution" | "deadline_based" | "adaptive";

const MODES: { value: Mode; label: string; description: string }[] = [
  {
    value: "income_based",
    label: "Baseada em renda",
    description: "Calcula a contribuição sustentável a partir da sua disponibilidade financeira.",
  },
  {
    value: "fixed_contribution",
    label: "Contribuição fixa",
    description: "Você define o valor e o sistema projeta prazo e data de conclusão.",
  },
  {
    value: "deadline_based",
    label: "Baseada em prazo",
    description: "Calcula a contribuição obrigatória para cumprir a data desejada.",
  },
  {
    value: "adaptive",
    label: "Adaptativa",
    description: "Replaneja a partir do que foi efetivamente depositado até agora.",
  },
];

export function PlanningView() {
  const { data: goals } = useGoals();
  const { data: profile, isLoading: profileLoading } = useFinancialProfile();
  const saveProfile = useSaveFinancialProfile();
  const planner = usePlanner(false);
  const persistPlanner = usePlanner(true);
  const { toast } = useToast();

  const [mode, setMode] = useState<Mode>("income_based");
  const [goalId, setGoalId] = useState("");
  const [income, setIncome] = useState(0);
  const [fixed, setFixed] = useState(0);
  const [variable, setVariable] = useState(0);
  const [other, setOther] = useState(0);
  const [allocation, setAllocation] = useState(30);
  const [contribution, setContribution] = useState(0);
  const [targetDate, setTargetDate] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    setIncome(profile.monthlyIncome);
    setFixed(profile.fixedExpenses);
    setVariable(profile.variableExpenses);
    setOther(profile.otherObligations);
    setAllocation(profile.savingsAllocationPct);
  }, [profile]);

  useEffect(() => {
    if (!goals?.length) return;
    setGoalId((current) => current || goals[0].id);
  }, [goals]);

  const selectedGoal = useMemo(() => (goals ?? []).find((goal) => goal.id === goalId), [goals, goalId]);
  const targetAmount = selectedGoal?.targetAmount ?? 0;
  const currentAmount = selectedGoal?.metrics.balance ?? 0;
  const planStart = selectedGoal?.plan?.createdAt;
  const plannedMonthly = selectedGoal?.plan?.monthlyContribution ?? 0;

  // Auto-run the planner whenever inputs change (deterministic, no AI).
  useEffect(() => {
    if (!selectedGoal) return;
    void planner.mutateAsync({
      goalId,
      planningMode: mode,
      monthlyContribution: mode === "fixed_contribution" ? contribution : 0,
      allocationPct: mode === "income_based" ? allocation : 0,
      targetDate: targetDate || null,
      targetAmount,
      currentAmount,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goalId, mode, contribution, allocation, targetDate, targetAmount, currentAmount]);

  const availability = income - fixed - variable - other;
  const plan = planner.data?.plan;
  const planError = planner.error instanceof Error ? planner.error.message : null;

  async function persistProfile() {
    setSavingProfile(true);
    setFormError(null);
    try {
      await saveProfile.mutateAsync({
        monthlyIncome: income,
        fixedExpenses: fixed,
        variableExpenses: variable,
        otherObligations: other,
        savingsAllocationPct: allocation,
        monthlySavings: profile?.monthlySavings ?? 0,
      });
      toast({ title: "Perfil financeiro salvo", description: "Os cálculos agora usam estes valores." });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Falha ao salvar.";
      setFormError(message);
      toast({ title: "Falha ao salvar", description: message, tone: "error" });
    } finally {
      setSavingProfile(false);
    }
  }

  async function applyPlan() {
    if (!selectedGoal || !plan) return;
    try {
      const result = await persistPlanner.mutateAsync({
        goalId,
        planningMode: mode,
        monthlyContribution: plan.monthly,
        allocationPct: mode === "income_based" ? allocation : 0,
        targetDate: targetDate || null,
        targetAmount,
        currentAmount,
        reason: `Plano ${PLANNING_MODE_LABELS[mode]} aplicado`,
      });
      toast({
        title: result.persisted ? "Plano aplicado à meta" : "Plano calculado",
        description: `${formatBRL(plan.monthly)} por mês para ${selectedGoal.name}.`,
      });
    } catch (error) {
      toast({
        title: "Não foi possível aplicar",
        description: error instanceof Error ? error.message : "Tente novamente.",
        tone: "error",
      });
    }
  }

  if (profileLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-72" />
        <Card><CardBody className="space-y-3"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></CardBody></Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.02em] md:text-[30px]">
          Planejamento financeiro inteligente
        </h1>
        <p className="mt-1.5 max-w-3xl text-[14px] text-[var(--text-secondary)]">
          Motor determinístico: cada estratégia é calculada por funções puras, com aritmética
          exata em centavos e datas reais — sem estimativas aleatórias.
        </p>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Modalidade de planejamento" description="Escolha como a estratégia deve ser calculada." />
          <CardBody className="grid gap-2 sm:grid-cols-2">
            {MODES.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setMode(option.value)}
                className={
                  mode === option.value
                    ? "rounded-[12px] border border-[color-mix(in_srgb,var(--accent)_40%,transparent)] bg-[var(--accent-soft)] p-3 text-left transition-colors"
                    : "rounded-[12px] border border-[var(--border-subtle)] p-3 text-left transition-colors hover:border-[var(--border-strong)]"
                }
              >
                <p className={mode === option.value ? "text-[13.5px] font-medium text-[var(--accent)]" : "text-[13.5px] font-medium text-[var(--text-primary)]"}>
                  {option.label}
                </p>
                <p className="mt-1 text-[12.5px] leading-snug text-[var(--text-secondary)]">{option.description}</p>
              </button>
            ))}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Perfil financeiro" description="Renda e despesas que alimentam os cálculos." />
          <CardBody className="space-y-3">
            <Field label="Renda líquida mensal">
              <CurrencyInput value={income} onValueChange={setIncome} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Despesas fixas">
                <CurrencyInput value={fixed} onValueChange={setFixed} />
              </Field>
              <Field label="Despesas variáveis">
                <CurrencyInput value={variable} onValueChange={setVariable} />
              </Field>
            </div>
            <Field label="Outras obrigações">
              <CurrencyInput value={other} onValueChange={setOther} />
            </Field>
            <div className="flex items-center justify-between rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface-2)] px-3 py-2.5">
              <div>
                <p className="text-[12.5px] text-[var(--text-secondary)]">Disponibilidade financeira</p>
                <p className="num text-[15px] font-semibold" style={{ color: availability > 0 ? "var(--success)" : "var(--danger)" }}>
                  {formatBRL(availability)}
                </p>
              </div>
              <Tooltip content="Renda líquida menos despesas fixas, variáveis e outras obrigações.">
                <span className="flex h-4 w-4 items-center justify-center rounded-full text-[10px] text-[var(--text-muted)] ring-1 ring-[var(--border-subtle)]">?</span>
              </Tooltip>
            </div>
            {formError ? <p className="text-[12px] text-[var(--danger)]">{formError}</p> : null}
            <Button variant="secondary" size="sm" fullWidth onClick={persistProfile} loading={savingProfile}>
              Salvar perfil financeiro
            </Button>
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader title="Parâmetros da estratégia" description="Ajuste os dados e veja o resultado recalcular em tempo real." />
        <CardBody className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <Field label="Meta">
            <Select value={goalId} onChange={(event) => setGoalId(event.target.value)}>
              {(goals ?? []).map((goal) => (
                <option key={goal.id} value={goal.id}>
                  {goal.name} — {formatBRL(goal.targetAmount)}
                </option>
              ))}
            </Select>
          </Field>

          {mode === "income_based" ? (
            <Field
              label="Percentual de alocação"
              hint={`Capacidade: ${formatBRL(Math.round((availability * allocation) / 100))}/mês`}
            >
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={allocation}
                  onChange={(event) => setAllocation(Number(event.target.value))}
                  aria-label="Percentual de alocação da disponibilidade"
                  className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[color-mix(in_srgb,var(--text-muted)_25%,transparent)] accent-[var(--accent)]"
                  style={{ accentColor: "var(--accent)" }}
                />
                <span className="num w-12 shrink-0 text-right text-[13px] font-medium text-[var(--text-primary)]">
                  {allocation}%
                </span>
              </div>
            </Field>
          ) : null}

          {mode === "fixed_contribution" ? (
            <Field label="Contribuição mensal desejada">
              <CurrencyInput value={contribution} onValueChange={setContribution} />
            </Field>
          ) : null}

          {mode === "income_based" || mode === "deadline_based" || mode === "adaptive" ? (
            <Field label="Prazo alvo" hint={selectedGoal?.targetDate ? `Prazo da meta: ${formatDateShort(selectedGoal.targetDate)}` : undefined}>
              <DatePicker
                value={targetDate || toInputDate(selectedGoal?.targetDate ?? null)}
                min={toInputDate(new Date())}
                onChange={(event) => setTargetDate(event.target.value)}
              />
            </Field>
          ) : null}

          <Field label="Valor objetivo">
            <Input readOnly value={formatNumber(targetAmount)} className="num text-right" />
          </Field>
          <Field label="Capital acumulado">
            <Input readOnly value={formatNumber(currentAmount)} className="num text-right" />
          </Field>
        </CardBody>
      </Card>

      {!selectedGoal ? (
        <Card>
          <EmptyState
            className="py-16"
            title="Nenhuma meta disponível"
            description="Crie uma meta para gerar uma estratégia de acumulação de capital."
          />
        </Card>
      ) : planner.isPending && !plan ? (
        <Card><CardBody className="space-y-3"><Skeleton className="h-24 w-full" /></CardBody></Card>
      ) : planError ? (
        <Card>
          <CardBody>
            <div className="flex items-start gap-3 rounded-[12px] border border-[color-mix(in_srgb,var(--danger)_30%,transparent)] bg-[var(--danger-soft)] px-4 py-3">
              <span className="mt-0.5 text-[var(--danger)]">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><circle cx="12" cy="12" r="9" /><path d="M12 8v4m0 3h.01" /></svg>
              </span>
              <div>
                <p className="text-[13.5px] font-medium text-[var(--danger)]">Não foi possível calcular a estratégia</p>
                <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">{planError}</p>
              </div>
            </div>
          </CardBody>
        </Card>
      ) : plan ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader
              title={plan.headline}
              description={PLANNING_MODE_LABELS[plan.mode] ?? plan.mode}
              action={
                <Badge tone={plan.feasible ? "success" : "warning"}>
                  {plan.feasible ? "Estratégia viável" : "Necessita ajuste"}
                </Badge>
              }
            />
            <CardBody className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Metric label="Contribuição mensal" value={`${formatBRL(plan.monthly)}`} highlight />
                <Metric label="Equivalente semanal" value={formatBRL(plan.weekly)} />
                <Metric label="Equivalente diário" value={formatBRL(plan.daily)} />
                <Metric
                  label="Data de conclusão"
                  value={plan.completionDate ? formatDateShort(plan.completionDate) : "Sem previsão"}
                />
              </div>

              <div className="grid gap-4 border-t border-[var(--border-subtle)] pt-4 sm:grid-cols-2 xl:grid-cols-4">
                <Metric label="Saldo restante" value={formatBRL(plan.remaining)} />
                <Metric label="Tempo estimado" value={plan.months ? monthsLabel(plan.months) : "—"} />
                <Metric
                  label="Contribuição necessária"
                  value={plan.requiredMonthly !== null ? formatBRL(plan.requiredMonthly) : "Sem prazo"}
                />
                <Metric
                  label="Alocação exigida"
                  value={plan.requiredAllocationPct !== null ? formatPercent(plan.requiredAllocationPct) : "—"}
                />
              </div>

              <div className="flex items-start gap-2 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface-2)] px-3.5 py-3">
                <span className="mt-0.5 text-[var(--accent)]">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><path d="M12 16v-5m0-3h.01" /><circle cx="12" cy="12" r="9" /></svg>
                </span>
                <p className="text-[13px] leading-relaxed text-[var(--text-secondary)]">{plan.advice}</p>
              </div>

              {plan.detail ? (
                <dl className="grid gap-x-6 gap-y-2 border-t border-[var(--border-subtle)] pt-4 sm:grid-cols-2">
                  {Object.entries(plan.detail).map(([key, value]) => (
                    <div key={key} className="flex items-center justify-between gap-4 text-[13px]">
                      <dt className="capitalize text-[var(--text-muted)]">{humanize(key)}</dt>
                      <dd className="num font-medium text-[var(--text-primary)]">
                        {typeof value === "number" ? (Math.abs(value) > 1000 ? formatBRL(value) : formatNumber(value)) : (value ?? "—")}
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : null}

              <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-4">
                <Button onClick={applyPlan} loading={persistPlanner.isPending} disabled={plan.monthly <= 0}>
                  Aplicar plano à meta
                </Button>
                <span className="text-[12.5px] text-[var(--text-muted)]">
                  O plano anterior é preservado no histórico de revisões.
                </span>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Evolução projetada" description="Aportes acumulados, sem rendimentos." />
            <CardBody className="pt-2">
              <ProjectionChart data={plan.projection} target={targetAmount} height={248} />
            </CardBody>
          </Card>
        </div>
      ) : null}

      {mode === "adaptive" ? (
        <Card>
          <CardHeader
            title="Replanejamento adaptativo"
            description="Comparação entre o planejado e o realizado, com recalculo automático."
          />
          <CardBody className="grid gap-4 sm:grid-cols-3">
            <Metric label="Contribuição anterior" value={formatBRL(plannedMonthly)} />
            <Metric label="Início do plano" value={planStart ? formatDateShort(planStart) : "—"} />
            <Metric
              label="Novo valor calculado"
              value={plan ? formatBRL(plan.monthly) : "—"}
              highlight
            />
          </CardBody>
        </Card>
      ) : null}
    </div>
  );
}

function Metric({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div>
      <p className="text-[12px] text-[var(--text-muted)]">{label}</p>
      <p
        className={
          highlight
            ? "num mt-1 text-[19px] font-semibold tracking-[-0.01em] text-[var(--accent)]"
            : "num mt-1 text-[15px] font-medium text-[var(--text-primary)]"
        }
      >
        {value}
      </p>
    </div>
  );
}

function humanize(key: string) {
  return key.replace(/([A-Z])/g, " $1").toLowerCase();
}

export type { PlanEngineResult };
