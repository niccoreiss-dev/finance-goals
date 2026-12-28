"use client";

import { formatBRL } from "@/lib/money";

export function ChartTooltip({
  active,
  payload,
  label,
  labelFormatter,
  valueFormatter = formatBRL,
}: {
  active?: boolean;
  payload?: { name?: string; value?: number | string; dataKey?: string | number; color?: string }[];
  label?: string | number;
  labelFormatter?: (label: string) => string;
  valueFormatter?: (value: number) => string;
}) {
  if (!active || !payload?.length) return null;

  return (
    <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 py-2 shadow-[var(--shadow-elevated)]">
      {label !== undefined ? (
        <p className="mb-1 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
          {labelFormatter ? labelFormatter(String(label)) : label}
        </p>
      ) : null}
      <ul className="flex flex-col gap-1">
        {payload.map((item, index) => (
          <li key={`${item.dataKey}-${index}`} className="flex items-center justify-between gap-4 text-[12.5px]">
            <span className="flex items-center gap-2 text-[var(--text-secondary)]">
              <span
                className="h-2 w-2 rounded-[2px]"
                style={{ backgroundColor: item.color ?? "var(--chart-1)" }}
                aria-hidden
              />
              {item.name ?? ""}
            </span>
            <span className="num font-medium text-[var(--text-primary)]">
              {valueFormatter(Number(item.value ?? 0))}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
