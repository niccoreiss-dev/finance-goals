"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { motion } from "framer-motion";

import { ChartTooltip } from "@/components/charts/chart-tooltip";
import { EmptyState } from "@/components/ui/feedback";
import { formatBRL, formatBRLCompact } from "@/lib/money";

export type WealthPoint = { label: string; balance: number; contributed?: number };

export function WealthEvolutionChart({
  data,
  height = 264,
  showContributed = false,
}: {
  data: WealthPoint[];
  height?: number;
  showContributed?: boolean;
}) {
  const hasData = data.some((point) => point.balance !== 0 || (point.contributed ?? 0) !== 0);

  if (!hasData) {
    return (
      <EmptyState
        className="py-16"
        title="Sem histórico patrimonial"
        description="Registre depósitos em suas metas para visualizar a curva de acumulação de capital."
      />
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4 }}
      style={{ height }}
    >
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="wealthFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.26} />
              <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            interval="preserveStartEnd"
            minTickGap={28}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={56}
            tickFormatter={(value: number) => formatBRLCompact(value)}
          />
          <Tooltip
            cursor={{ stroke: "var(--grid-line)" }}
            content={<ChartTooltip />}
          />
          <Area
            type="monotone"
            dataKey="balance"
            name="Patrimônio acumulado"
            stroke="var(--chart-1)"
            strokeWidth={1.8}
            fill="url(#wealthFill)"
            animationDuration={900}
            animationEasing="ease-out"
          />
          {showContributed ? (
            <Line
              type="monotone"
              dataKey="contributed"
              name="Total aportado"
              stroke="var(--chart-2)"
              strokeWidth={1.4}
              strokeDasharray="3 3"
              dot={false}
              animationDuration={900}
            />
          ) : null}
        </AreaChart>
      </ResponsiveContainer>
    </motion.div>
  );
}

export function ProjectionChart({
  data,
  target,
  height = 220,
}: {
  data: { date: string; balance: number }[];
  target?: number;
  height?: number;
}) {
  const chartData = data.map((point) => ({
    ...point,
    label: new Date(point.date).toLocaleDateString("pt-BR", {
      month: "short",
      year: "2-digit",
    }),
  }));

  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="projectionFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--chart-2)" stopOpacity={0.22} />
              <stop offset="100%" stopColor="var(--chart-2)" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={32} />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={56}
            tickFormatter={(value: number) => formatBRLCompact(value)}
          />
          <Tooltip content={<ChartTooltip />} />
          <Area
            type="monotone"
            dataKey="balance"
            name="Patrimônio projetado"
            stroke="var(--chart-2)"
            strokeWidth={1.8}
            fill="url(#projectionFill)"
            animationDuration={600}
          />
          {target ? (
            <Line
              type="monotone"
              dataKey={() => target}
              name="Valor da meta"
              stroke="var(--chart-3)"
              strokeWidth={1}
              strokeDasharray="4 4"
              dot={false}
              isAnimationActive={false}
            />
          ) : null}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
