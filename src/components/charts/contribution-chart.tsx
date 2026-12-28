"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { ChartTooltip } from "@/components/charts/chart-tooltip";
import { EmptyState } from "@/components/ui/feedback";
import { formatBRL, formatBRLCompact } from "@/lib/money";

export function ContributionChart({
  data,
  height = 240,
  stacked = false,
}: {
  data: { label: string; deposits: number; withdrawals: number; net?: number }[];
  height?: number;
  stacked?: boolean;
}) {
  if (!data.some((point) => point.deposits !== 0 || point.withdrawals !== 0)) {
    return (
      <EmptyState
        className="py-16"
        title="Nenhuma movimentação registrada"
        description="Os aportes mensais aparecem aqui assim que você registrar depósitos ou retiradas."
      />
    );
  }

  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barGap={2}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={20} />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={56}
            tickFormatter={(value: number) => formatBRLCompact(value)}
          />
          <Tooltip cursor={{ fill: "var(--grid-line)" }} content={<ChartTooltip />} />
          <Legend
            verticalAlign="top"
            align="left"
            height={28}
            iconType="circle"
            iconSize={7}
            wrapperStyle={{ fontSize: 12, color: "var(--text-secondary)" }}
          />
          <Bar
            dataKey="deposits"
            name="Depósitos"
            fill="var(--chart-1)"
            radius={[3, 3, 0, 0]}
            maxBarSize={22}
            animationDuration={700}
            stackId={stacked ? "flow" : undefined}
          />
          <Bar
            dataKey="withdrawals"
            name="Retiradas"
            fill="var(--chart-4)"
            radius={[3, 3, 0, 0]}
            maxBarSize={22}
            animationDuration={700}
            stackId={stacked ? "flow" : undefined}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function PlanComparisonChart({
  data,
  height = 260,
}: {
  data: { goalName: string; plannedTotal: number; realizedTotal: number }[];
  height?: number;
}) {
  if (data.length === 0) {
    return (
      <EmptyState
        className="py-16"
        title="Sem planos para comparar"
        description="Crie um plano de economia para acompanhar o planejado versus o realizado."
      />
    );
  }

  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
          <CartesianGrid horizontal={false} />
          <XAxis
            type="number"
            tickLine={false}
            axisLine={false}
            tickFormatter={(value: number) => formatBRLCompact(value)}
          />
          <YAxis
            type="category"
            dataKey="goalName"
            tickLine={false}
            axisLine={false}
            width={132}
            tick={{ fontSize: 12 }}
          />
          <Tooltip cursor={{ fill: "var(--grid-line)" }} content={<ChartTooltip />} />
          <Legend
            verticalAlign="top"
            align="left"
            height={28}
            iconType="circle"
            iconSize={7}
            wrapperStyle={{ fontSize: 12, color: "var(--text-secondary)" }}
          />
          <Bar dataKey="plannedTotal" name="Planejado" fill="var(--chart-2)" radius={[0, 3, 3, 0]} maxBarSize={14} />
          <Bar dataKey="realizedTotal" name="Realizado" fill="var(--chart-1)" radius={[0, 3, 3, 0]} maxBarSize={14} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function formatChartValue(value: number) {
  return formatBRL(value);
}
