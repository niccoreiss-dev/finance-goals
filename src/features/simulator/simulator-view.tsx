"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";
import { CurrencyInput, DatePicker, Field, Select } from "@/components/ui/input";
import { Tooltip } from "@/components/ui/overlay";
import { ProjectionChart } from "@/components/charts/wealth-chart";
import { useGoals } from "@/hooks/use-finance";
import { formatBRL, formatPercent } from "@/lib/money";
import { formatDateShort, monthsLabel, toInputDate } from "@/lib/utils";
import { forecastCompletion, buildProjectionSeries, toMonthlyContribution, type Frequency } from "@/lib/finance/engine";

type Checkpoint = { months: number; label: string };

const CHECKPOINTS: Checkpoint[] = [
  { months: 6, label: "6 meses" },
  { months: 12, label: "1 ano" },
  { months: 24, label: "2 anos" },
  { months: 60, label: "5 anos" },
];

const FREQUENCIES: { value: Frequency; label: string }[] = [
  { value: "monthly", label: "Mensal" },
  { value: "biweekly", label: "Quinzenal" },
  { value: "weekly", label: "Semanal" },
  { value: "daily", label: "Diário" },
];

export function SimulatorView() {
  const { data: goals } = useGoals();

  const [capital, setCapital] = useState(0);
  const [perPeriod, setPerPeriod] = useState(0);
  const [frequency, setFrequency] = useState<Frequency>("monthly");
  const [target, setTarget] = useState(0);
  const [horizonMonths, setHorizonMonths] = useState(24);
  const [startDate, setStartDate] = useState(() => toInputDate(new Date()));

  const seeded = useMemo(() => {
    const first = (goals ?? []).find((goal) => goal.metrics.derivedStatus !== "archived");
    return first ? { capital: first.metrics.balance, target: first.targetAmount } : null;
  }, [goals]);

  // Seed once from a real goal (without overriding manual edits afterwards).
  const [seededOnce, setSeededOnce] = useState(false);
  useMemo(() => {
    if (seededOnce || !seeded) return null;
    setCapital(seeded.capital);
    setTarget(seeded.target);
    setPerPeriod(Math.round(seeded.target / 24));
    setSeededOnce(true);
    return null;
  }, [seeded, seededOnce]);

  const monthly = toMonthlyContribution(perPeriod, frequency);
  const start = new Date(`${startDate}T12:00:00.000Z`);

  const forecast = useMemo(
    () =>
      forecastCompletion(
        Math.max(target, 0),
        Math.max(capital, 0),
        Math.max(monthly, 0),
        Number.isNaN(start.getTime()) ? new Date() : start,
      ),
    [target, capital, monthly, start],
  );

  const series = useMemo(
    () =>
      buildProjectionSeries({
        target: Math.max(target, 0),
        current: Math.max(capital, 0),
        monthlyContribution: Math.max(monthly, 0),
        startDate: Number.isNaN(start.getTime()) ? new Date() : start,
        months: horizonMonths,
      }),
    [target, capital, monthly, start, horizonMonths],
  );

  const progress = target > 0 ? Math.min(1, capital / target) : 0;
  const chartData = series.map((point) => ({ date: point.date, balance: point.balance }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.02em] md:text-[30px]">
          Simulador financeiro
        </h1>
        <p className="mt-1.5 max-w-3xl text-[14px] text-[var(--text-secondary)]">
          Projeções em tempo real com base apenas em aportes — sem presunção de rendimentos.
        </p>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-1">
          <CardHeader title="Parâmetros" description="Ajuste os controles e veja os resultados recalcularem." />
          <CardBody className="space-y-4">
            <Field label="Capital inicial">
              <CurrencyInput value={capital} onValueChange={setCapital} />
            </Field>

            <Field
              label="Aporte por período"
              hint={`Equivalente mensal: ${formatBRL(monthly)}`}
            >
              <CurrencyInput value={perPeriod} onValueChange={setPerPeriod} />
            </Field>

            <Field label="Frequência dos depósitos">
              <Select value={frequency} onChange={(event) => setFrequency(event.target.value as Frequency)}>
                {FREQUENCIES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Meta desejada">
              <CurrencyInput value={target} onValueChange={setTarget} />
            </Field>

            <Field label="Data inicial">
              <DatePicker value={startDate} onChange={(event) => setStartDate(event.target.value)} />
            </Field>

            <Field
              label="Horizonte temporal"
              hint={`${horizonMonths} meses de projeção no gráfico`}
            >
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={6}
                  max={120}
                  step={6}
                  value={horizonMonths}
                  onChange={(event) => setHorizonMonths(Number(event.target.value))}
                  aria-label="Horizonte temporal em meses"
                  className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[color-mix(in_srgb,var(--text-muted)_25%,transparent)]"
                  style={{ accentColor: "var(--accent)" }}
                />
                <span className="num w-16 shrink-0 text-right text-[13px] font-medium">{horizonMonths}m</span>
              </div>
            </Field>

            <Button
              variant="ghost"
              size="sm"
              fullWidth
              onClick={() => {
                setCapital(0);
                setPerPeriod(0);
                setTarget(0);
                setHorizonMonths(24);
              }}
            >
              Redefinir simulação
            </Button>
          </CardBody>
        </Card>

        <div className="space-y-4 xl:col-span-2">
          <Card>
            <CardHeader
              title="Resultado da simulação"
              description="Cálculo determinístico, mês a mês."
              action={
                <Badge tone={target > 0 && forecast.reachable ? "success" : "warning"}>
                  {target <= 0
                    ? "Defina uma meta"
                    : forecast.reachable
                      ? "Meta alcançável"
                      : "Não alcançável no horizonte"}
                </Badge>
              }
            />
            <CardBody className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-3">
                <ResultMetric
                  label="Patrimônio projetado"
                  value={formatBRL(series.at(-1)?.balance ?? capital)}
                  hint="Saldo no fim do horizonte selecionado"
                />
                <ResultMetric
                  label="Percentual da meta"
                  value={target > 0 ? formatPercent(((series.at(-1)?.balance ?? 0) / target) * 100) : "—"}
                  hint="Relação entre o projetado e a meta"
                />
                <ResultMetric
                  label="Data de conclusão"
                  value={forecast.completionDate ? formatDateShort(forecast.completionDate) : "—"}
                  hint="Mantendo o aporte informado"
                />
              </div>

              <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface-2)] px-3.5 py-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-[12.5px] text-[var(--text-secondary)]">Tempo total estimado</p>
                  <p className="num text-[14px] font-medium text-[var(--text-primary)]">
                    {monthsLabel(forecast.reachable ? forecast.months : Number.POSITIVE_INFINITY)}
                  </p>
                </div>
                <div className="mt-2 flex items-center justify-between gap-3">
                  <p className="text-[12.5px] text-[var(--text-secondary)]">Aportes totais necessários</p>
                  <p className="num text-[14px] font-medium text-[var(--text-primary)]">
                    {formatBRL(Math.max(target - capital, 0))}
                  </p>
                </div>
                <div className="mt-2 flex items-center justify-between gap-3">
                  <p className="text-[12.5px] text-[var(--text-secondary)]">Progresso com capital atual</p>
                  <p className="num text-[14px] font-medium text-[var(--text-primary)]">
                    {formatPercent(progress * 100)}
                  </p>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {CHECKPOINTS.map((checkpoint) => {
                  const point = series.find((item) => item.monthIndex === checkpoint.months);
                  const balance = point?.balance ?? 0;
                  return (
                    <div
                      key={checkpoint.months}
                      className="rounded-[10px] border border-[var(--border-subtle)] px-3 py-2.5"
                    >
                      <p className="text-[11.5px] uppercase tracking-[0.05em] text-[var(--text-muted)]">
                        {checkpoint.label}
                      </p>
                      <p className="num mt-1 text-[15px] font-medium text-[var(--text-primary)]">
                        {formatBRL(balance)}
                      </p>
                      <p className="num mt-0.5 text-[11.5px] text-[var(--text-muted)]">
                        {target > 0 ? formatPercent(Math.min(100, (balance / target) * 100), 0) : "—"}
                      </p>
                    </div>
                  );
                })}
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Crescimento projetado"
              description="Curva de acumulação sem juros compostos."
              action={
                <Tooltip content="Projeções básicas não consideram rendimentos financeiros.">
                  <span className="text-[11.5px] text-[var(--text-muted)] underline decoration-dotted">
                    sem rendimentos
                  </span>
                </Tooltip>
              }
            />
            <CardBody className="pt-2">
              {monthly <= 0 && capital <= 0 ? (
                <EmptyState
                  className="py-12"
                  title="Sem dados para projetar"
                  description="Informe capital inicial ou aporte para visualizar o crescimento."
                />
              ) : (
                <motion.div
                  key={`${monthly}-${capital}-${target}-${horizonMonths}`}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.28 }}
                >
                  <ProjectionChart data={chartData} target={target || undefined} height={264} />
                </motion.div>
              )}
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}

function ResultMetric({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div>
      <div className="flex items-center gap-1.5">
        <p className="text-[12px] text-[var(--text-muted)]">{label}</p>
        <Tooltip content={hint}>
          <span className="flex h-4 w-4 items-center justify-center rounded-full text-[10px] text-[var(--text-muted)] ring-1 ring-[var(--border-subtle)]">?</span>
        </Tooltip>
      </div>
      <p className="num mt-1 text-[20px] font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
        {value}
      </p>
    </div>
  );
}
