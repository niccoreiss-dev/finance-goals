import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { savingsTargets } from "@/lib/finance/engine";
import { formatBRL } from "@/lib/money";

export function SavingsBreakdown({ remaining, deadline }: { remaining: number; deadline: string }) {
  const t = savingsTargets(remaining, new Date(), new Date(deadline.length === 10 ? `${deadline}T00:00:00` : deadline));
  if (!t) return null;
  return (
    <Card>
      <CardHeader title="Quanto guardar" description={`Para concluir em ${t.days} dias`} />
      <CardBody>
        <dl className="grid gap-4 sm:grid-cols-[2fr_1fr_1fr] sm:items-end">
          {([["Por mês", t.monthly], ["Por semana", t.weekly], ["Por dia", t.daily]] as const).map(([label, value], i) => (
            <div key={label}>
              <dt className="text-[13px] text-[var(--text-secondary)]">{label}</dt>
              <dd className={`num font-semibold ${i ? "text-[20px]" : "text-[36px] text-[var(--accent)]"}`}>{formatBRL(value)}</dd>
            </div>
          ))}
        </dl>
      </CardBody>
    </Card>
  );
}
