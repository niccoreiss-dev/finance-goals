"use client";

import Link from "next/link";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/data-table";
import { EmptyState, Skeleton } from "@/components/ui/feedback";
import { DatePicker, Field, SearchInput, Select } from "@/components/ui/input";
import { ConfirmationDialog, Tooltip } from "@/components/ui/overlay";
import { useToast } from "@/components/ui/toast";
import { TransactionFormModal } from "@/features/transactions/transaction-form-modal";
import { useDeleteTransaction, useGoals, useTransactions } from "@/hooks/use-finance";
import { formatBRL } from "@/lib/money";
import { formatDateShort, toInputDate } from "@/lib/utils";
import { GOAL_CATEGORIES, GOAL_CATEGORY_LABELS, TRANSACTION_TYPE_LABELS } from "@/lib/validation";

type Row = {
  id: string;
  description: string;
  goalName: string;
  type: string;
  amount: number;
  transactionDate: string;
};

export function TransactionsView() {
  const [page, setPage] = useState(1);
  const [goalId, setGoalId] = useState("all");
  const [category, setCategory] = useState("all");
  const [type, setType] = useState("all");
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Row | null>(null);

  const { data: goals } = useGoals();
  const filters = { page, goalId, category, type, search, from, to, pageSize: 12 };
  const { data, isLoading, isFetching } = useTransactions(filters);
  const remove = useDeleteTransaction();
  const { toast } = useToast();

  const columns: Column<Row>[] = [
    {
      key: "date",
      header: "Data",
      width: "110px",
      render: (row) => <span className="num text-[var(--text-secondary)]">{formatDateShort(row.transactionDate)}</span>,
    },
    {
      key: "type",
      header: "Tipo",
      width: "120px",
      render: (row) => (
        <Badge tone={row.type === "deposit" ? "success" : row.type === "withdrawal" ? "danger" : "info"}>
          {TRANSACTION_TYPE_LABELS[row.type] ?? row.type}
        </Badge>
      ),
    },
    {
      key: "description",
      header: "Descrição",
      render: (row) => <span className="text-[var(--text-primary)]">{row.description}</span>,
    },
    {
      key: "goal",
      header: "Meta",
      hideOnMobile: true,
      render: (row) => <span className="truncate">{row.goalName}</span>,
    },
    {
      key: "amount",
      header: "Valor",
      align: "right",
      width: "130px",
      render: (row) => (
        <span className={row.amount > 0 ? "num font-medium text-[var(--success)]" : "num font-medium text-[var(--danger)]"}>
          {row.amount > 0 ? "+" : "-"}
          {formatBRL(Math.abs(row.amount))}
        </span>
      ),
    },
    {
      key: "actions",
      header: "",
      align: "right",
      width: "56px",
      render: (row) => (
        <Tooltip content="Excluir movimentação">
          <button
            type="button"
            aria-label={`Excluir ${row.description}`}
            onClick={(event) => {
              event.stopPropagation();
              setPendingDelete(row);
            }}
            className="rounded-[8px] p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><path d="M4 7h16M9 7V4h6v3m-8 0 1 13h8l1-13" /></svg>
          </button>
        </Tooltip>
      ),
    },
  ];

  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / (data?.pageSize ?? 12)));

  async function confirmDelete() {
    if (!pendingDelete) return;
    try {
      await remove.mutateAsync(pendingDelete.id);
      toast({
        title: "Movimentação excluída",
        description: "O saldo da meta foi recalculado com base no histórico remanescente.",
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

  function resetFilters() {
    setGoalId("all");
    setCategory("all");
    setType("all");
    setSearch("");
    setFrom("");
    setTo("");
    setPage(1);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.02em] md:text-[30px]">
            Movimentações
          </h1>
          <p className="mt-1.5 max-w-2xl text-[14px] text-[var(--text-secondary)]">
            Depósitos, retiradas e ajustes que compõem o saldo real das suas metas.
          </p>
        </div>
        <Button onClick={() => setFormOpen(true)}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M12 5v14M5 12h14" /></svg>
          Registrar movimentação
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Summary label="Depósitos no filtro" value={formatBRL(data?.summary.deposits ?? 0)} tone="success" />
        <Summary label="Retiradas no filtro" value={formatBRL(data?.summary.withdrawals ?? 0)} tone="danger" />
        <Summary label="Resultado líquido" value={formatBRL(data?.summary.net ?? 0)} tone="accent" />
        <Summary label="Movimentações" value={String(data?.summary.count ?? 0)} tone="neutral" />
      </div>

      <Card>
        <CardHeader title="Filtros" description="Refine por período, meta, categoria, tipo ou descrição." />
        <CardBody className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
          <Field label="Buscar">
            <SearchInput value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder="Descrição" />
          </Field>
          <Field label="Meta">
            <Select value={goalId} onChange={(event) => { setGoalId(event.target.value); setPage(1); }}>
              <option value="all">Todas</option>
              {(goals ?? []).map((goal) => (
                <option key={goal.id} value={goal.id}>{goal.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="Categoria">
            <Select value={category} onChange={(event) => { setCategory(event.target.value); setPage(1); }}>
              <option value="all">Todas</option>
              {GOAL_CATEGORIES.map((option) => (
                <option key={option} value={option}>{GOAL_CATEGORY_LABELS[option]}</option>
              ))}
            </Select>
          </Field>
          <Field label="Tipo">
            <Select value={type} onChange={(event) => { setType(event.target.value); setPage(1); }}>
              <option value="all">Todos</option>
              <option value="deposit">Depósito</option>
              <option value="withdrawal">Retirada</option>
              <option value="adjustment">Ajuste</option>
            </Select>
          </Field>
          <Field label="De">
            <DatePicker value={from} max={to || undefined} onChange={(event) => { setFrom(event.target.value); setPage(1); }} />
          </Field>
          <Field label="Até">
            <DatePicker value={to} min={from || undefined} onChange={(event) => { setTo(event.target.value); setPage(1); }} />
          </Field>
        </CardBody>
        <div className="flex items-center justify-between gap-3 border-t border-[var(--border-subtle)] px-5 py-3">
          <p className="text-[12.5px] text-[var(--text-muted)]">
            {data ? `${data.total} resultado${data.total === 1 ? "" : "s"}` : "Carregando…"}
            {isFetching ? " · atualizando" : ""}
          </p>
          <Button variant="ghost" size="sm" onClick={resetFilters}>
            Limpar filtros
          </Button>
        </div>
      </Card>

      <Card>
        {isLoading ? (
          <CardBody className="space-y-3">
            {[0, 1, 2, 3].map((index) => (
              <Skeleton key={index} className="h-11 w-full" />
            ))}
          </CardBody>
        ) : (data?.items.length ?? 0) === 0 ? (
          <EmptyState
            className="py-16"
            title="Nenhuma movimentação encontrada"
            description="Registre depósitos e retiradas ou ajuste os filtros aplicados."
            action={
              <Link href="/goals">
                <Button variant="secondary" size="sm">Ver metas</Button>
              </Link>
            }
          />
        ) : (
          <>
            <DataTable columns={columns} rows={data?.items ?? []} />
            <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] px-5 py-3">
              <p className="num text-[12.5px] text-[var(--text-muted)]">
                Página {data?.page} de {totalPages}
              </p>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>
                  Anterior
                </Button>
                <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => setPage((value) => value + 1)}>
                  Próxima
                </Button>
              </div>
            </footer>
          </>
        )}
      </Card>

      <TransactionFormModal open={formOpen} onClose={() => setFormOpen(false)} />

      <ConfirmationDialog
        open={Boolean(pendingDelete)}
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
        loading={remove.isPending}
        danger
        confirmLabel="Excluir"
        title="Excluir movimentação?"
        description={`"${pendingDelete?.description}" (${formatBRL(Math.abs(pendingDelete?.amount ?? 0))}) será removida e o saldo da meta será recalculado.`}
      />
    </div>
  );
}

function Summary({ label, value, tone }: { label: string; value: string; tone: "success" | "danger" | "accent" | "neutral" }) {
  const colors: Record<string, string> = {
    success: "var(--success)",
    danger: "var(--danger)",
    accent: "var(--accent)",
    neutral: "var(--text-primary)",
  };
  return (
    <Card>
      <CardBody>
        <p className="text-[12.5px] text-[var(--text-secondary)]">{label}</p>
        <p className="num mt-1.5 text-[20px] font-semibold tracking-[-0.01em]" style={{ color: colors[tone] }}>
          {value}
        </p>
      </CardBody>
    </Card>
  );
}

export { toInputDate };
