"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { motion } from "framer-motion";

import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState, ProgressBar, ProgressRing, Skeleton } from "@/components/ui/feedback";
import { SearchInput, Select } from "@/components/ui/input";
import { ConfirmationDialog, Popover, PopoverItem, PopoverLabel, Tooltip } from "@/components/ui/overlay";
import { useToast } from "@/components/ui/toast";
import { GoalFormModal } from "@/features/goals/goal-form-modal";
import { useDeleteGoal, useGoals, useUpdateGoal } from "@/hooks/use-finance";
import { formatBRL, formatPercent } from "@/lib/money";
import { formatDateShort, monthsLabel } from "@/lib/utils";
import { GOAL_CATEGORIES, GOAL_CATEGORY_LABELS } from "@/lib/validation";
import type { Goal } from "@/services/goals";

type SortKey = "priority" | "progress" | "deadline" | "amount";

export function GoalsView() {
  const { data: goals, isLoading } = useGoals();
  const update = useUpdateGoal();
  const remove = useDeleteGoal();
  const { toast } = useToast();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Goal | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Goal | null>(null);
  const [status, setStatus] = useState("all");
  const [category, setCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortKey>("priority");
  const [view, setView] = useState<"grid" | "list">("grid");

  const filtered = useMemo(() => {
    const items = (goals ?? []).filter((goal) => {
      if (status !== "all" && goal.metrics.derivedStatus !== status) return false;
      if (category !== "all" && goal.category !== category) return false;
      if (search) {
        const term = search.toLowerCase();
        if (!goal.name.toLowerCase().includes(term)) return false;
      }
      return true;
    });

    return items.sort((a, b) => {
      switch (sort) {
        case "progress":
          return b.metrics.progressRatio - a.metrics.progressRatio;
        case "deadline": {
          const aTime = a.targetDate ? new Date(a.targetDate).getTime() : Infinity;
          const bTime = b.targetDate ? new Date(b.targetDate).getTime() : Infinity;
          return aTime - bTime;
        }
        case "amount":
          return b.targetAmount - a.targetAmount;
        default:
          return a.priority - b.priority || b.metrics.progressRatio - a.metrics.progressRatio;
      }
    });
  }, [goals, status, category, search, sort]);

  const totalTarget = filtered.reduce((acc, goal) => acc + goal.targetAmount, 0);
  const totalBalance = filtered.reduce((acc, goal) => acc + goal.metrics.balance, 0);

  async function confirmDelete() {
    if (!pendingDelete) return;
    try {
      await remove.mutateAsync(pendingDelete.id);
      toast({
        title: "Meta excluída",
        description: `${pendingDelete.name} e suas movimentações foram removidos.`,
      });
    } catch (error) {
      toast({
        title: "Falha ao excluir",
        description: error instanceof Error ? error.message : "Tente novamente.",
        tone: "error",
      });
    } finally {
      setPendingDelete(null);
    }
  }

  async function changeStatus(goal: Goal, next: "archived" | "in_progress" | "completed") {
    try {
      await update.mutateAsync({ id: goal.id, status: next });
      toast({ title: "Status atualizado", description: `${goal.name} agora está ${next === "archived" ? "arquivada" : next === "completed" ? "concluída" : "em andamento"}.` });
    } catch (error) {
      toast({
        title: "Falha ao atualizar",
        description: error instanceof Error ? error.message : "Tente novamente.",
        tone: "error",
      });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.02em] md:text-[30px]">
            Metas financeiras
          </h1>
          <p className="mt-1.5 max-w-2xl text-[14px] text-[var(--text-secondary)]">
            Cada objetivo é acompanhado por saldo, prazo e classificação automática de risco.
          </p>
        </div>
        <Button
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M12 5v14M5 12h14" /></svg>
          Nova meta
        </Button>
      </div>

      <Card>
        <CardBody className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="grid flex-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <SearchInput value={search} onChange={setSearch} placeholder="Buscar por nome" />
            <Select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filtrar por status">
              <option value="all">Todos os status</option>
              <option value="not_started">Não iniciadas</option>
              <option value="in_progress">Em andamento</option>
              <option value="at_risk">Em risco</option>
              <option value="completed">Concluídas</option>
              <option value="archived">Arquivadas</option>
            </Select>
            <Select value={category} onChange={(event) => setCategory(event.target.value)} aria-label="Filtrar por categoria">
              <option value="all">Todas as categorias</option>
              {GOAL_CATEGORIES.map((option) => (
                <option key={option} value={option}>
                  {GOAL_CATEGORY_LABELS[option]}
                </option>
              ))}
            </Select>
            <Select value={sort} onChange={(event) => setSort(event.target.value as SortKey)} aria-label="Ordenar">
              <option value="priority">Ordenar por prioridade</option>
              <option value="progress">Ordenar por progresso</option>
              <option value="deadline">Ordenar por prazo</option>
              <option value="amount">Ordenar por valor</option>
            </Select>
          </div>
          <div className="flex items-center gap-1 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface-2)] p-1">
            {(["grid", "list"] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setView(option)}
                aria-label={option === "grid" ? "Visualização em grade" : "Visualização em lista"}
                className={
                  view === option
                    ? "rounded-[7px] bg-[var(--surface-3)] p-1.5 text-[var(--text-primary)]"
                    : "rounded-[7px] p-1.5 text-[var(--text-muted)] transition-colors hover:text-[var(--text-secondary)]"
                }
              >
                {option === "grid" ? (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" /></svg>
                ) : (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
                )}
              </button>
            ))}
          </div>
        </CardBody>
      </Card>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <Card key={index}>
              <CardBody className="space-y-4">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-6 w-40" />
                <Skeleton className="h-1.5 w-full" />
                <Skeleton className="h-3 w-24" />
              </CardBody>
            </Card>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState
            className="py-16"
            title={goals && goals.length > 0 ? "Nenhuma meta corresponde aos filtros" : "Nenhuma meta cadastrada"}
            description={
              goals && goals.length > 0
                ? "Ajuste os filtros para visualizar outros objetivos."
                : "Crie sua primeira meta para começar a planejar a acumulação de capital."
            }
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                Criar meta
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-4 text-[13px] text-[var(--text-secondary)]">
            <span>
              <span className="num font-medium text-[var(--text-primary)]">{filtered.length}</span>{" "}
              {filtered.length === 1 ? "meta" : "metas"} ·{" "}
              <span className="num">{formatBRL(totalBalance)}</span> de{" "}
              <span className="num">{formatBRL(totalTarget)}</span>
            </span>
            <Badge tone="accent">
              {formatPercent(totalTarget > 0 ? (totalBalance / totalTarget) * 100 : 0)} do total
            </Badge>
          </div>

          {view === "grid" ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filtered.map((goal, index) => (
                <GoalCard
                  key={goal.id}
                  goal={goal}
                  index={index}
                  onEdit={() => {
                    setEditing(goal);
                    setFormOpen(true);
                  }}
                  onDelete={() => setPendingDelete(goal)}
                  onArchive={() => changeStatus(goal, "archived")}
                  onRestore={() => changeStatus(goal, "in_progress")}
                />
              ))}
            </div>
          ) : (
            <Card>
              <CardHeader title="Todas as metas" description="Visão tabular com métricas consolidadas." />
              <ul className="divide-y divide-[var(--border-subtle)]">
                {filtered.map((goal) => (
                  <li key={goal.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                    <Link href={`/goals/${goal.id}`} className="min-w-0 flex-1">
                      <p className="truncate text-[13.5px] font-medium text-[var(--text-primary)]">{goal.name}</p>
                      <p className="num truncate text-[12.5px] text-[var(--text-muted)]">
                        {formatBRL(goal.metrics.balance)} / {formatBRL(goal.targetAmount)}
                      </p>
                    </Link>
                    <div className="hidden w-40 md:block">
                      <ProgressBar value={goal.metrics.progressRatio} />
                    </div>
                    <StatusBadge status={goal.metrics.derivedStatus} />
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}

      <GoalFormModal open={formOpen} onClose={() => setFormOpen(false)} goal={editing} />

      <ConfirmationDialog
        open={Boolean(pendingDelete)}
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
        loading={remove.isPending}
        danger
        confirmLabel="Excluir meta"
        title="Excluir esta meta?"
        description={`A meta "${pendingDelete?.name}" e todas as movimentações vinculadas serão removidas permanentemente. Esta ação não pode ser desfeita.`}
      />
    </div>
  );
}

function GoalCard({
  goal,
  index,
  onEdit,
  onDelete,
  onArchive,
  onRestore,
}: {
  goal: Goal;
  index: number;
  onEdit: () => void;
  onDelete: () => void;
  onArchive: () => void;
  onRestore: () => void;
}) {
  const archived = goal.metrics.derivedStatus === "archived";
  const tone =
    goal.metrics.derivedStatus === "at_risk"
      ? "warning"
      : goal.metrics.derivedStatus === "completed"
        ? "success"
        : "accent";

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, delay: Math.min(index * 0.04, 0.24), ease: [0.22, 1, 0.36, 1] }}
    >
      <Card interactive className="flex h-full flex-col">
        <div className="flex items-start justify-between gap-3 p-5 pb-4">
          <div className="flex min-w-0 items-start gap-3">
            <ProgressRing value={goal.metrics.progressRatio} size={56} stroke={5} tone={tone as "accent" | "success" | "warning"}>
              <span className="num text-[11.5px] font-semibold text-[var(--text-primary)]">
                {formatPercent(goal.metrics.progressRatio * 100, 0)}
              </span>
            </ProgressRing>
            <div className="min-w-0">
              <Link href={`/goals/${goal.id}`} className="block truncate text-[15px] font-semibold text-[var(--text-primary)] hover:text-[var(--accent)]">
                {goal.name}
              </Link>
              <p className="mt-0.5 truncate text-[12.5px] text-[var(--text-muted)]">
                {GOAL_CATEGORY_LABELS[goal.category as keyof typeof GOAL_CATEGORY_LABELS] ?? "Personalizada"}
                {goal.targetDate ? ` · ${formatDateShort(goal.targetDate)}` : ""}
              </p>
            </div>
          </div>
          <Popover
            width={200}
            trigger={({ toggle }) => (
              <IconButton label="Ações da meta" size="sm" onClick={toggle}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden><circle cx="5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" /></svg>
              </IconButton>
            )}
          >
            <PopoverLabel>Meta</PopoverLabel>
            <PopoverItem onSelect={onEdit} icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M4 20h4L20 8l-4-4L4 16v4Z" /></svg>}>
              Editar
            </PopoverItem>
            <PopoverItem onSelect={() => window.location.assign(`/goals/${goal.id}`)} icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M5 12h14m0 0-5-5m5 5-5 5" /></svg>}>
              Detalhes
            </PopoverItem>
            {archived ? (
              <PopoverItem onSelect={onRestore} icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M3 12a9 9 0 1 0 3-6.7M3 4v4h4" /></svg>}>
                Reativar
              </PopoverItem>
            ) : (
              <PopoverItem onSelect={onArchive} icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M4 8h16M6 8v11h12V8M9 4h6" /></svg>}>
                Arquivar
              </PopoverItem>
            )}
            <div className="my-1 h-px bg-[var(--border-subtle)]" />
            <PopoverItem tone="danger" onSelect={onDelete} icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M4 7h16M9 7V4h6v3m-8 0 1 13h8l1-13" /></svg>}>
              Excluir
            </PopoverItem>
          </Popover>
        </div>

        <div className="flex-1 space-y-4 px-5">
          <ProgressBar value={goal.metrics.progressRatio} tone={tone as "accent" | "success" | "warning"} />
          <div className="grid grid-cols-2 gap-3 text-[12.5px]">
            <div>
              <p className="text-[var(--text-muted)]">Acumulado</p>
              <p className="num mt-0.5 text-[14px] font-medium text-[var(--text-primary)]">
                {formatBRL(goal.metrics.balance)}
              </p>
            </div>
            <div>
              <p className="text-[var(--text-muted)]">Restante</p>
              <p className="num mt-0.5 text-[14px] font-medium text-[var(--text-primary)]">
                {formatBRL(goal.metrics.remaining)}
              </p>
            </div>
          </div>
          {goal.metrics.riskReason ? (
            <p className="rounded-[8px] border border-[color-mix(in_srgb,var(--warning)_28%,transparent)] bg-[var(--warning-soft)] px-3 py-2 text-[12px] leading-snug text-[var(--warning)]">
              {goal.metrics.riskReason}
            </p>
          ) : null}
        </div>

        <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] px-5 py-3">
          <StatusBadge status={goal.metrics.derivedStatus} />
          <div className="flex items-center gap-2 text-[12px] text-[var(--text-muted)]">
            {goal.metrics.forecast?.completionDate ? (
              <Tooltip content="Data estimada de conclusão mantendo a contribuição planejada.">
                <span className="num underline decoration-dotted">
                  {monthsLabel(goal.metrics.forecast.months)}
                </span>
              </Tooltip>
            ) : (
              <span>Sem plano ativo</span>
            )}
          </div>
        </div>
      </Card>
    </motion.div>
  );
}
