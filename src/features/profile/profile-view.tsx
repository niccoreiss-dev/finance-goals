"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { useGoals, useLocalProfile, useUpdateProfile } from "@/hooks/use-finance";
import { useTheme } from "@/providers/app-providers";
import { formatBRL } from "@/lib/money";
import { formatDateShort, initials } from "@/lib/utils";

export function ProfileView() {
  const { data: user } = useLocalProfile();
  const update = useUpdateProfile();
  const { data: goals } = useGoals();
  const { toast } = useToast();
  const { theme } = useTheme();

  const [fullName, setFullName] = useState("Perfil local");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [currency, setCurrency] = useState<"BRL" | "USD" | "EUR">("BRL");
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!user) return;
    setFullName(user.fullName);
    setAvatarUrl(user.avatarUrl ?? "");
    setCurrency(user.preferredCurrency);
  }, [user]);

  const activeGoals = (goals ?? []).filter((goal) => goal.metrics.derivedStatus !== "archived");
  const totalSaved = (goals ?? []).reduce((acc, goal) => acc + goal.metrics.balance, 0);

  async function submit() {
    const next: Record<string, string> = {};
    if (fullName.trim().length < 2) next.fullName = "Informe um nome com pelo menos 2 caracteres.";
    if (avatarUrl && !/^https?:\/\/.+/.test(avatarUrl)) next.avatarUrl = "Informe uma URL válida.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    try {
      await update.mutateAsync({
        fullName: fullName.trim(),
        avatarUrl: avatarUrl || null,
        preferredCurrency: currency,
        theme,
      });
      toast({ title: "Perfil local atualizado", description: "As preferências deste dispositivo foram salvas." });
    } catch (error) {
      toast({
        title: "Falha ao salvar",
        description: error instanceof Error ? error.message : "Tente novamente.",
        tone: "error",
      });
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.02em] md:text-[30px]">
          Perfil local
        </h1>
        <p className="mt-1.5 max-w-2xl text-[14px] text-[var(--text-secondary)]">
          Identificação, aparência e preferências armazenadas localmente neste navegador.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Dados deste dispositivo" description="Ajuste o nome exibido, avatar e moeda preferida." />
          <CardBody className="space-y-4">
            <div className="flex items-center gap-4">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--surface-2)] text-[18px] font-semibold text-[var(--text-secondary)] ring-1 ring-[var(--border-subtle)]">
                {initials(fullName || "FG")}
              </span>
              <div className="min-w-0">
                <p className="truncate text-[16px] font-semibold text-[var(--text-primary)]">{fullName}</p>
                <p className="truncate text-[13px] text-[var(--text-muted)]">Armazenamento local · sem autenticação</p>
                <div className="mt-1.5 flex gap-1.5">
                  <Badge tone="accent">Modo local</Badge>
                  <Badge>Backup em JSON</Badge>
                </div>
              </div>
            </div>

            <Field label="Nome exibido" error={errors.fullName}>
              <Input value={fullName} onChange={(event) => setFullName(event.target.value)} maxLength={120} />
            </Field>

            <Field label="Avatar (URL)" error={errors.avatarUrl} hint="Opcional — exibido no menu de perfil.">
              <Input
                value={avatarUrl}
                onChange={(event) => setAvatarUrl(event.target.value)}
                placeholder="https://exemplo.com/foto.png"
              />
            </Field>

            <Field label="Moeda preferida">
              <Select value={currency} onChange={(event) => setCurrency(event.target.value as "BRL" | "USD" | "EUR") }>
                <option value="BRL">Real brasileiro (BRL)</option>
                <option value="USD">Dólar americano (USD)</option>
                <option value="EUR">Euro (EUR)</option>
              </Select>
            </Field>

            <Button onClick={submit} loading={update.isPending}>
              Salvar perfil local
            </Button>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Resumo local" description="Consolidação do portfólio neste navegador." />
          <CardBody className="space-y-4">
            <Stat label="Patrimônio acumulado" value={formatBRL(totalSaved)} />
            <Stat label="Metas ativas" value={String(activeGoals.length)} />
            <Stat label="Total de metas" value={String(goals?.length ?? 0)} />
            <Stat
              label="Metas concluídas"
              value={String((goals ?? []).filter((goal) => goal.metrics.derivedStatus === "completed").length)}
            />
            <Stat
              label="Última atualização"
              value={
                goals && goals.length > 0
                  ? formatDateShort(
                      goals
                        .map((goal) => goal.updatedAt)
                        .sort()
                        .at(-1)!,
                    )
                  : "—"
              }
            />
          </CardBody>
        </Card>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3 last:border-b-0 last:pb-0">
      <p className="text-[13px] text-[var(--text-secondary)]">{label}</p>
      <p className="num text-[14px] font-medium text-[var(--text-primary)]">{value}</p>
    </div>
  );
}
