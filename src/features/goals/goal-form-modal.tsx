"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { CurrencyInput, DatePicker, Field, Input, Select, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/overlay";
import { useToast } from "@/components/ui/toast";
import { useCreateGoal, useUpdateGoal } from "@/hooks/use-finance";
import { formatBRL } from "@/lib/money";
import { toInputDate } from "@/lib/utils";
import { GOAL_CATEGORIES, GOAL_CATEGORY_LABELS } from "@/lib/validation";
import type { Goal } from "@/services/goals";

const PRIORITIES = [
  { value: 1, label: "Alta" },
  { value: 2, label: "Média" },
  { value: 3, label: "Baixa" },
];

export function GoalFormModal({
  open,
  onClose,
  goal,
}: {
  open: boolean;
  onClose: () => void;
  goal?: Goal | null;
}) {
  const create = useCreateGoal();
  const update = useUpdateGoal();
  const { toast } = useToast();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [targetAmount, setTargetAmount] = useState(0);
  const [initialAmount, setInitialAmount] = useState(0);
  const [category, setCategory] = useState<string>("personal");
  const [priority, setPriority] = useState(2);
  const [targetDate, setTargetDate] = useState("");
  const [monthlyContribution, setMonthlyContribution] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setName(goal?.name ?? "");
    setDescription(goal?.description ?? "");
    setTargetAmount(goal?.targetAmount ?? 0);
    setInitialAmount(goal?.initialAmount ?? 0);
    setCategory(goal?.category ?? "personal");
    setPriority(goal?.priority ?? 2);
    setTargetDate(toInputDate(goal?.targetDate ?? null));
    setMonthlyContribution(goal?.plan?.monthlyContribution ?? 0);
    setErrors({});
  }, [open, goal]);

  function validate() {
    const next: Record<string, string> = {};
    if (name.trim().length < 2) next.name = "Informe um nome com pelo menos 2 caracteres.";
    if (targetAmount <= 0) next.targetAmount = "O valor objetivo precisa ser maior que zero.";
    if (initialAmount < 0) next.initialAmount = "Valor inicial não pode ser negativo.";
    if (initialAmount > targetAmount) next.initialAmount = "O capital inicial não pode superar o objetivo.";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function submit() {
    if (!validate()) return;
    const payload = {
      name: name.trim(),
      description: description.trim() || null,
      targetAmount,
      initialAmount,
      category,
      priority,
      targetDate: targetDate || null,
    };

    try {
      if (goal) {
        await update.mutateAsync({ id: goal.id, ...payload });
        toast({ title: "Meta atualizada", description: `${name.trim()} foi salva com sucesso.` });
      } else {
        await create.mutateAsync({
          ...payload,
          monthlyContribution: monthlyContribution > 0 ? monthlyContribution : undefined,
        });
        toast({
          title: "Meta criada",
          description:
            monthlyContribution > 0
              ? `${name.trim()} criada com contribuição de ${formatBRL(monthlyContribution)}/mês.`
              : `${name.trim()} criada com sucesso.`,
        });
      }
      onClose();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Falha ao salvar a meta.";
      toast({ title: "Não foi possível salvar", description: message, tone: "error" });
    }
  }

  const pending = create.isPending || update.isPending;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={goal ? "Editar meta" : "Nova meta financeira"}
      description="Defina objetivo, prazo e prioridade. O planejamento calcula a contribuição necessária."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={submit} loading={pending}>
            {goal ? "Salvar alterações" : "Criar meta"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Nome da meta" error={errors.name}>
          <Input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Ex.: Reserva de emergência"
            maxLength={120}
            autoFocus
          />
        </Field>

        <Field label="Descrição" hint="Opcional — contexto do objetivo.">
          <Textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Ex.: Cobertura de 6 meses de despesas fixas"
            maxLength={500}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Valor objetivo" error={errors.targetAmount}>
            <CurrencyInput value={targetAmount} onValueChange={setTargetAmount} />
          </Field>
          <Field
            label="Capital já acumulado"
            error={errors.initialAmount}
            hint={goal ? "O saldo atual vem das movimentações registradas." : undefined}
          >
            <CurrencyInput
              value={initialAmount}
              onValueChange={setInitialAmount}
              disabled={Boolean(goal)}
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Categoria">
            <Select value={category} onChange={(event) => setCategory(event.target.value)}>
              {GOAL_CATEGORIES.map((option) => (
                <option key={option} value={option}>
                  {GOAL_CATEGORY_LABELS[option]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Prioridade">
            <Select
              value={priority}
              onChange={(event) => setPriority(Number(event.target.value))}
            >
              {PRIORITIES.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Prazo alvo">
            <DatePicker
              value={targetDate}
              min={toInputDate(new Date())}
              onChange={(event) => setTargetDate(event.target.value)}
            />
          </Field>
        </div>

        {goal ? null : (
          <Field
            label="Contribuição mensal planejada"
            hint="Opcional — cria um plano de economia para a meta."
          >
            <CurrencyInput value={monthlyContribution} onValueChange={setMonthlyContribution} />
          </Field>
        )}
      </div>
    </Modal>
  );
}
