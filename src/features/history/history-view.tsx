"use client";

import { useState } from "react";

import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState, Skeleton } from "@/components/ui/feedback";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { WealthEvolutionChart } from "@/components/charts/wealth-chart";
import { useReports, useTransactions } from "@/hooks/use-finance";
import { formatBRL } from "@/lib/money";
import { formatDateMedium } from "@/lib/utils";
import { formatDateShort } from "@/lib/utils";
import { TRANSACTION_TYPE_LABELS } from "@/lib/validation";
import type { TransactionDTO } from "@/services/transactions";

type Row = TransactionDTO & { id: string };

export function HistoryView() {
  const [page, setPage] = useState(1);
  const { data: reports, isLoading: reportsLoading } = useReports();
  const { data: transactions, isLoading } = useTransactions({ page, pageSize: 15 });

  const columns: Column<Row>[] = [
    {
      key: "date",
      header: "Data",
      width: "130px",
      render: (row) => (
        <div>
          <p className="num text-[13px] text-[var(--text-primary)]">{formatDateShort(row.transactionDate)}</p>
          <p className="text-[11.5px] text-[var(--text-muted)] capitalize">
            {formatDateMedium(row.transactionDate)}
          </p>
        </div>
      ),
    },
    {
      key: "type",
      header: "Tipo",
      width: "110px",
      render: (row) => (
        <span className={row.amount > 0 ? "text-[var(--success)]" : "text-[var(--danger)]"}>
          {TRANSACTION_TYPE_LABELS[row.type]}
        </span>
      ),
    },
    { key: "description", header: "Descrição", render: (row) => <span className="text-[var(--text-primary)]">{row.description}</span> },
    { key: "goal", header: "Meta", hideOnMobile: true, render: (row) => <span className="truncate">{row.goalName}</span> },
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
  ];

  const totalPages = Math.max(1, Math.ceil((transactions?.total ?? 0) / (transactions?.pageSize ?? 15)));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.02em] md:text-[30px]">
          Histórico financeiro
        </h1>
        <p className="mt-1.5 max-w-3xl text-[14px] text-[var(--text-secondary)]">
          Trajetória patrimonial e todas as movimentações registradas em ordem cronológica.
        </p>
      </div>

      <Card>
        <CardHeader
          title="Evolução patrimonial"
          description="Acumulação consolidada mês a mês, sem considerar rendimentos."
        />
        <CardBody className="pt-2">
          {reportsLoading ? (
            <Skeleton className="h-56 w-full" />
          ) : (
            <WealthEvolutionChart
              data={(reports?.monthly ?? []).map((point) => ({
                label: point.label,
                balance: point.balance,
                contributed: point.contributed,
              }))}
              height={280}
            />
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Movimentações registradas"
          description="Registro completo, do mais recente ao mais antigo."
        />
        {isLoading ? (
          <CardBody className="space-y-3">
            {[0, 1, 2, 3].map((index) => (
              <Skeleton key={index} className="h-11 w-full" />
            ))}
          </CardBody>
        ) : (transactions?.items.length ?? 0) === 0 ? (
          <EmptyState
            className="py-16"
            title="Nenhuma movimentação registrada"
            description="Seu histórico aparecerá aqui conforme você registrar depósitos, retiradas e ajustes."
          />
        ) : (
          <>
            <DataTable columns={columns} rows={transactions?.items ?? []} />
            <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] px-5 py-3">
              <p className="num text-[12.5px] text-[var(--text-muted)]">
                Página {transactions?.page} de {totalPages} · {transactions?.total} registros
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
    </div>
  );
}
