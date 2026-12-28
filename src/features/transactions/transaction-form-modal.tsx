"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { CurrencyInput, DatePicker, Field, Input, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/overlay";
import { useToast } from "@/components/ui/toast";
import { useCreateTransaction, useGoals } from "@/hooks/use-finance";
import { formatBRL } from "@/lib/money";
import { toInputDate } from "@/lib/utils";
import { TRANSACTION_TYPE_LABELS } from "@/lib/validation";
import type { Goal } from "@/services/goals";

export function TransactionFormModal({
  open,
  onClose,
  defaultGoalId,
  defaultType = "deposit",
}: {
  open: boolean;
  onClose: () => void;
  defaultGoalId?: string;
  defaultType?: "deposit" | "withdrawal" | "adjustment";
}) {
  const { data: goals } = useGoals();
  const create = useCreateTransaction();
  const { toast } = useToast();

  const activeGoals: Goal[] = (goals ?? []).filter(
    (goal) => goal.metrics.derivedStatus !== "archived",
  );

  const [goalId, setGoalId] = useState(defaultGoalId ?? activeGoals[0]?.id ?? "");
  const [type, setType] = useState<"deposit" | "withdrawal" | "adjustment">(defaultType);
  const [amount, setAmount] = useState(0);
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(() => toInputDate(new Date()));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [idempotencyKey, setIdempotencyKey] = useState("");

  useEffect(() => {
    if (!open) return;
    setGoalId(defaultGoalId ?? activeGoals[0]?.id ?? "");
    setType(defaultType);
    setAmount(0);
    setDescription("");
    setDate(toInputDate(new Date()));
    setErrors({});
    setIdempotencyKey(crypto.randomUUID());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultGoalId, defaultType]);

  const selected = (goals ?? []).find((goal) => goal.id === goalId);

  function validate() {
    const next: Record<string, string> = {};
    if (!goalId) next.goalId = "Selecione uma meta.";
    if (amount <= 0) next.amount = "Informe um valor maior que zero.";
    if (description.trim().length < 2) next.description = "Descreva a movimentação.";
    if (!date) next.transactionDate = "Informe a data.";
    if (
      type === "withdrawal" &&
      selected &&
      amount > selected.metrics.balance
    ) {
      next.amount = `Saldo disponível: ${formatBRL(selected.metrics.balance)}.`;
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function submit() {
    if (!validate()) return;
    try {
      const result = await create.mutateAsync({
        goalId,
        type,
        amount,
        description: description.trim(),
        transactionDate: date,
        idempotencyKey,
      });
      toast({
        title: result.duplicate
          ? "Movimentação já registrada"
          : type === "deposit"
            ? "Depósito registrado"
            : type === "withdrawal"
              ? "Retirada registrada"
              : "Ajuste registrado",
        description: result.duplicate
          ? "A operação foi ignorada para evitar duplicidade."
          : `${formatBRL(amount)} em ${selected?.name ?? "meta"}.`,
        tone: result.duplicate ? "info" : "success",
      });
      onClose();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Falha ao registrar movimentação.";
      toast({ title: "Não foi possível registrar", description: message, tone: "error" });
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Registrar movimentação"
      description="Depósitos e retiradas atualizam imediatamente o saldo da meta vinculada."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={submit} loading={create.isPending}>
            Confirmar movimentação
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Tipo de movimentação">
          <div className="grid grid-cols-3 gap-1 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface-2)] p-1">
            {(["deposit", "withdrawal", "adjustment"] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setType(option)}
                className={
                  type === option
                    ? "rounded-[7px] bg-[var(--surface-3)] py-1.5 text-[12.5px] font-medium text-[var(--text-primary)]"
                    : "rounded-[7px] py-1.5 text-[12.5px] text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
                }
              >
                {TRANSACTION_TYPE_LABELS[option]}
              </button>
            ))}
          </div>
        </Field>

        <Field label="Meta vinculada" error={errors.goalId}>
          <Select value={goalId} onChange={(event) => setGoalId(event.target.value)}>
            <option value="">Selecione…</option>
            {activeGoals.map((goal) => (
              <option key={goal.id} value={goal.id}>
                {goal.name} — saldo {formatBRL(goal.metrics.balance)}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Valor" error={errors.amount} hint={type === "withdrawal" && selected ? `Saldo atual: ${formatBRL(selected.metrics.balance)}` : undefined}>
          <CurrencyInput value={amount} onValueChange={setAmount} autoFocus />
        </Field>

        <Field label="Descrição" error={errors.description}>
          <Input
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Ex.: Aporte mensal de salário"
            maxLength={200}
          />
        </Field>

        <Field label="Data da movimentação" error={errors.transactionDate}>
          <DatePicker value={date} onChange={(event) => setDate(event.target.value)} />
        </Field>
      </div>
    </Modal>
  );
}
