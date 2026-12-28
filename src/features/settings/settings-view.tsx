"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { CurrencyInput, Field, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { useFinancialProfile, useSaveFinancialProfile } from "@/hooks/use-finance";
import { useTheme } from "@/providers/app-providers";
import { formatBRL, formatPercent } from "@/lib/money";

export function SettingsView() {
  const { data: profile, isLoading } = useFinancialProfile();
  const save = useSaveFinancialProfile();
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();

  const [income, setIncome] = useState(0);
  const [fixed, setFixed] = useState(0);
  const [variable, setVariable] = useState(0);
  const [other, setOther] = useState(0);
  const [allocation, setAllocation] = useState(30);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    setIncome(profile.monthlyIncome);
    setFixed(profile.fixedExpenses);
    setVariable(profile.variableExpenses);
    setOther(profile.otherObligations);
    setAllocation(profile.savingsAllocationPct);
  }, [profile]);

  const availability = income - fixed - variable - other;
  const savingsCapacity = Math.round((availability * allocation) / 100);

  async function submit() {
    if (income > 0 && availability <= 0) {
      setError("As despesas não podem exceder a renda líquida.");
      return;
    }
    setError(null);
    try {
      await save.mutateAsync({
        monthlyIncome: income,
        fixedExpenses: fixed,
        variableExpenses: variable,
        otherObligations: other,
        savingsAllocationPct: allocation,
        monthlySavings: savingsCapacity > 0 ? savingsCapacity : 0,
      });
      toast({
        title: "Configurações salvas",
        description: "O planejamento financeiro passará a usar estes valores.",
      });
    } catch (submitError) {
      const message = submitError instanceof Error ? submitError.message : "Falha ao salvar.";
      setError(message);
      toast({ title: "Falha ao salvar", description: message, tone: "error" });
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.02em] md:text-[30px]">
          Configurações
        </h1>
        <p className="mt-1.5 max-w-3xl text-[14px] text-[var(--text-secondary)]">
          Base financeira usada pelo motor de planejamento e pelas métricas do painel.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Perfil financeiro"
            description="Renda líquida mensal e obrigações que determinam sua disponibilidade."
          />
          <CardBody className="space-y-4">
            {isLoading ? (
              <p className="text-[13px] text-[var(--text-muted)]">Carregando dados…</p>
            ) : (
              <>
                <Field label="Renda líquida mensal">
                  <CurrencyInput value={income} onValueChange={setIncome} />
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Despesas fixas" hint="Aluguel, financiamentos, assinaturas.">
                    <CurrencyInput value={fixed} onValueChange={setFixed} />
                  </Field>
                  <Field label="Despesas variáveis" hint="Alimentação, transporte, lazer.">
                    <CurrencyInput value={variable} onValueChange={setVariable} />
                  </Field>
                </div>
                <Field label="Outras obrigações" hint="Educações, dependentes, dívidas.">
                  <CurrencyInput value={other} onValueChange={setOther} />
                </Field>
                <Field
                  label="Percentual de alocação para metas"
                  hint="Percentual da disponibilidade destinado às metas financeiras."
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={allocation}
                      onChange={(event) => setAllocation(Number(event.target.value))}
                      aria-label="Percentual de alocação"
                      className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[color-mix(in_srgb,var(--text-muted)_25%,transparent)]"
                      style={{ accentColor: "var(--accent)" }}
                    />
                    <span className="num w-12 text-right text-[13px] font-medium">{allocation}%</span>
                  </div>
                </Field>

                <div className="grid gap-3 sm:grid-cols-2">
                  <Summary label="Disponibilidade financeira" value={formatBRL(availability)} tone={availability > 0 ? "success" : "danger"} />
                  <Summary label="Capacidade de economia" value={formatBRL(savingsCapacity)} tone="accent" />
                </div>

                {error ? <p className="text-[12.5px] text-[var(--danger)]">{error}</p> : null}

                <Button onClick={submit} loading={save.isPending}>
                  Salvar configurações
                </Button>
              </>
            )}
          </CardBody>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Aparência" description="Tema aplicado sem recarregar a aplicação." />
            <CardBody>
              <Field label="Tema da interface">
                <Select
                  value={theme}
                  onChange={(event) => setTheme(event.target.value as "dark" | "light")}
                >
                  <option value="dark">Escuro (padrão)</option>
                  <option value="light">Claro</option>
                </Select>
              </Field>
              <div className="mt-3 flex items-center gap-2 text-[12.5px] text-[var(--text-muted)]">
                <Badge tone="accent">Transição suave</Badge>
                <span>preferência salva no dispositivo</span>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Moeda" description="Formatação exibida em toda a aplicação." />
            <CardBody>
              <p className="text-[13px] text-[var(--text-secondary)]">
                Real brasileiro (BRL) com separadores pt-BR e precisão de centavos.
              </p>
              <p className="num mt-2 text-[15px] font-medium text-[var(--text-primary)]">{formatBRL(1234567)}</p>
            </CardBody>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader
          title="Como o motor calcula"
          description="Regras determinísticas aplicadas em todos os módulos."
        />
        <CardBody className="space-y-3 text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
          <p>
            <span className="font-medium text-[var(--text-primary)]">Disponibilidade financeira</span> = renda
            líquida − despesas fixas − despesas variáveis − outras obrigações.
          </p>
          <p>
            <span className="font-medium text-[var(--text-primary)]">Capacidade de economia</span> =
            disponibilidade × percentual de alocação ({formatPercent(allocation, 0)}).
          </p>
          <p>
            <span className="font-medium text-[var(--text-primary)]">Contribuição por prazo</span> = (valor
            da meta − capital acumulado) ÷ meses restantes, com períodos parciais calculados por dias reais.
          </p>
          <p>
            <span className="font-medium text-[var(--text-primary)]">Projeções</span> consideram apenas
            aportes, sem juros compostos. Toda aritmética é inteira em centavos, sem ponto flutuante.
          </p>
        </CardBody>
      </Card>
    </div>
  );
}

function Summary({ label, value, tone }: { label: string; value: string; tone: "success" | "danger" | "accent" }) {
  const colors: Record<string, string> = {
    success: "var(--success)",
    danger: "var(--danger)",
    accent: "var(--accent)",
  };
  return (
    <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface-2)] px-3.5 py-2.5">
      <p className="text-[12px] text-[var(--text-muted)]">{label}</p>
      <p className="num mt-0.5 text-[15px] font-semibold" style={{ color: colors[tone] }}>
        {value}
      </p>
    </div>
  );
}
