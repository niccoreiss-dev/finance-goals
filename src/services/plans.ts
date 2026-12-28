import { and, asc, desc, eq } from "drizzle-orm";

import { db } from "@/db";
import { goals, savingsPlans, savingsPlanRevisions } from "@/db/schema";
import { listGoals, type Goal } from "@/services/goals";
import {
  planAdaptive,
  planFromDeadline,
  planFromFixedContribution,
  planFromIncome,
  weeklyFromMonthly,
  dailyFromMonthly,
  type PlanResult,
} from "@/lib/finance/engine";
import type { Cents } from "@/lib/money";
import type { FinancialProfile } from "@/services/analytics";

export type PlanEngineResult = {
  mode: string;
  headline: string;
  monthly: Cents;
  weekly: Cents;
  daily: Cents;
  requiredMonthly: Cents | null;
  availability: Cents | null;
  savingsCapacity: Cents | null;
  remaining: Cents;
  months: number | null;
  completionDate: string | null;
  feasible: boolean;
  gap: Cents | null;
  requiredAllocationPct: number | null;
  advice: string;
  variance: Cents | null;
  variancePct: number | null;
  projection: { monthIndex: number; date: string; balance: Cents }[];
  detail: Record<string, string | number | null>;
};

export type PlanRequest = {
  mode: "income_based" | "fixed_contribution" | "deadline_based" | "adaptive";
  goalId: string;
  monthlyContribution?: Cents;
  allocationPct?: number;
  targetDate?: string | null;
  horizonMonths?: number;
  /** Overrides for goal values when simulating before saving. */
  targetAmount?: Cents;
  currentAmount?: Cents;
};

export function resolveGoal(
  goals: Goal[],
  goalId: string | null,
  request: { targetAmount?: Cents; currentAmount?: Cents },
): { target: Cents; current: Cents; name: string; initialAmount: Cents } | null {
  if (goalId) {
    const goal = goals.find((item) => item.id === goalId);
    if (goal) {
      return {
        target: request.targetAmount ?? goal.targetAmount,
        current: request.currentAmount ?? goal.metrics.balance,
        name: goal.name,
        initialAmount: goal.initialAmount,
      };
    }
  }
  if (request.targetAmount !== undefined && request.targetAmount > 0) {
    return {
      target: request.targetAmount,
      current: request.currentAmount ?? 0,
      name: "Simulação",
      initialAmount: 0,
    };
  }
  return null;
}

/**
 * Runs the deterministic planner. Pure function: takes the resolved inputs and
 * returns a serializable plan plus projection series.
 */
export function runPlanner(input: {
  request: PlanRequest;
  goal: { target: Cents; current: Cents; name: string; initialAmount: Cents };
  targetDate: Date | null;
  profile: FinancialProfile;
  asOf: Date;
  planStart?: Date;
  plannedMonthly?: Cents;
}): PlanResult<PlanEngineResult> {
  const { request, goal, targetDate, profile, asOf, planStart, plannedMonthly } = input;
  const horizon = Math.min(60, Math.max(6, request.horizonMonths ?? 24));

  if (request.mode === "income_based") {
    const result = planFromIncome({
      monthlyIncome: profile.monthlyIncome,
      fixedExpenses: profile.fixedExpenses,
      variableExpenses: profile.variableExpenses,
      otherObligations: profile.otherObligations,
      accumulatedCapital: goal.current,
      targetAmount: goal.target,
      targetDate,
      allocationPct: request.allocationPct ?? profile.savingsAllocationPct,
      asOf,
    });
    if (!result.ok) return result;
    const plan = result.value;
    return {
      ok: true,
      value: buildResult({
        mode: "income_based",
        headline: "Contribuição sugerida por capacidade de renda",
        monthly: plan.suggestedMonthly,
        requiredMonthly: plan.requiredMonthly,
        availability: plan.availability,
        savingsCapacity: plan.savingsCapacity,
        goal,
        forecast: plan.forecast,
        feasible: plan.feasible,
        gap: plan.gap,
        requiredAllocationPct: plan.requiredAllocationPct,
        advice: plan.advice,
        asOf,
        horizon,
        detail: {
          rendaLiquida: profile.monthlyIncome,
          despesasTotais: plan.totalExpenses,
          disponibilidade: plan.availability,
          alocacaoPercentual: plan.allocationPct,
          taxaEconomia: plan.savingsRate,
        },
      }),
    };
  }

  if (request.mode === "fixed_contribution") {
    const monthly = request.monthlyContribution ?? 0;
    const result = planFromFixedContribution({
      targetAmount: goal.target,
      currentAmount: goal.current,
      monthlyContribution: monthly,
      asOf,
    });
    if (!result.ok) return result;
    return {
      ok: true,
      value: buildResult({
        mode: "fixed_contribution",
        headline: "Contribuição fixa definida por você",
        monthly,
        requiredMonthly: null,
        availability: null,
        savingsCapacity: null,
        goal,
        forecast: result.value.forecast,
        feasible: true,
        gap: null,
        requiredAllocationPct: null,
        advice: "Aporte constante: o prazo se ajusta ao valor definido.",
        asOf,
        horizon,
        detail: {
          mesesNecessarios: result.value.months,
          equivalenteSemanal: result.value.weeklyContribution,
          equivalenteDiario: result.value.dailyContribution,
        },
      }),
    };
  }

  if (request.mode === "deadline_based") {
    if (!targetDate) return { ok: false, code: "INVALID_DEADLINE", message: "Informe o prazo final para calcular a contribuição necessária." };
    const capacity =
      profile.monthlyIncome > 0
        ? Math.max(
            0,
            profile.monthlyIncome -
              profile.fixedExpenses -
              profile.variableExpenses -
              profile.otherObligations,
          )
        : null;
    const result = planFromDeadline({
      targetAmount: goal.target,
      currentAmount: goal.current,
      deadline: targetDate,
      asOf,
      capacityLimit: capacity,
    });
    if (!result.ok) return result;
    return {
      ok: true,
      value: buildResult({
        mode: "deadline_based",
        headline: "Contribuição necessária para o prazo",
        monthly: result.value.requiredMonthly,
        requiredMonthly: result.value.requiredMonthly,
        availability: capacity,
        savingsCapacity: capacity,
        goal,
        forecast: {
          reachable: true,
          months: result.value.months,
          wholeMonths: Math.ceil(result.value.months),
          completionDate: result.value.completionDate,
          totalContributed: result.value.remaining,
          lastBalance: goal.target,
        },
        feasible: result.value.feasible,
        gap: capacity !== null && !result.value.feasible ? result.value.requiredMonthly - capacity : 0,
        requiredAllocationPct:
          capacity && capacity > 0
            ? (result.value.requiredMonthly / capacity) * 100
            : null,
        advice: result.value.feasible
          ? "A contribuição calculada cabe na disponibilidade financeira informada."
          : "A contribuição necessária excede a disponibilidade atual. Amplie o prazo ou reduza o valor da meta.",
        asOf,
        horizon,
        detail: {
          mesesRestantes: result.value.months,
          aporteParcialPrimeiroMes: result.value.partialFirstMonth,
          prazoFinal: targetDate.toISOString(),
        },
      }),
    };
  }

  // adaptive
  const planned = plannedMonthly ?? 0;
  const result = planAdaptive({
    targetAmount: goal.target,
    currentAmount: goal.current,
    plannedMonthly: planned,
    plannedStartDate: planStart ?? asOf,
    targetDate,
    asOf,
    planStartCapital: goal.initialAmount,
  });
  if (!result.ok) return result;
  const plan = result.value;
  return {
    ok: true,
    value: buildResult({
      mode: "adaptive",
      headline: "Replanejamento com base no realizado",
      monthly: plan.revisedMonthly,
      requiredMonthly: plan.remainingMonths ? plan.revisedMonthly : null,
      availability: null,
      savingsCapacity: null,
      goal,
      forecast: {
        reachable: plan.completionDate !== null,
        months: plan.completionDate ? monthsUntil(asOf, plan.completionDate) : 0,
        wholeMonths: 0,
        completionDate: plan.completionDate,
        totalContributed: plan.remaining,
        lastBalance: goal.target,
      },
      feasible: plan.onTrack,
      gap: plan.revisedMonthly - planned,
      requiredAllocationPct: null,
      advice: plan.note,
      asOf,
      horizon,
      detail: {
        mesesDecorridos: plan.executedMonths,
        planejadoAcumulado: plan.plannedToDate,
        realizadoAcumulado: plan.actualToDate,
        desvioPercentual: plan.variancePct,
        contribuicaoAnterior: plan.previousMonthly,
      },
    }),
  };
}

function monthsUntil(from: Date, to: Date): number {
  return Math.max(
    0,
    (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth()),
  );
}

function buildResult(args: {
  mode: string;
  headline: string;
  monthly: Cents;
  requiredMonthly: Cents | null;
  availability: Cents | null;
  savingsCapacity: Cents | null;
  goal: { target: Cents; current: Cents; name: string };
  forecast: {
    reachable: boolean;
    months: number;
    wholeMonths?: number;
    completionDate: Date | null;
    totalContributed: number;
    lastBalance?: number;
  };
  feasible: boolean;
  gap: Cents | null;
  requiredAllocationPct: number | null;
  advice: string;
  asOf: Date;
  horizon: number;
  detail: Record<string, string | number | null>;
}): PlanEngineResult {
  const monthly = args.monthly;
  const projection: { monthIndex: number; date: string; balance: Cents }[] = [];
  let balance = args.goal.current;
  projection.push({ monthIndex: 0, date: isoDate(args.asOf), balance });
  const months = Math.max(1, Math.min(args.horizon, 120));
  for (let i = 1; i <= months; i += 1) {
    if (balance < args.goal.target) balance += monthly;
    const date = new Date(args.asOf);
    date.setMonth(date.getMonth() + i);
    projection.push({ monthIndex: i, date: isoDate(date), balance });
  }
  return {
    mode: args.mode,
    headline: args.headline,
    monthly,
    weekly: weeklyFromMonthly(monthly),
    daily: dailyFromMonthly(monthly),
    requiredMonthly: args.requiredMonthly,
    availability: args.availability,
    savingsCapacity: args.savingsCapacity,
    remaining: args.goal.target - args.goal.current,
    months: args.forecast.months,
    completionDate: args.forecast.completionDate
      ? args.forecast.completionDate.toISOString()
      : null,
    feasible: args.feasible,
    gap: args.gap,
    requiredAllocationPct: args.requiredAllocationPct,
    advice: args.advice,
    variance: null,
    variancePct: null,
    projection,
    detail: args.detail,
  };
}

function isoDate(date: Date): string {
  return `${date.getFullYear()}-${`${date.getMonth() + 1}`.padStart(2, "0")}-${`${date.getDate()}`.padStart(2, "0")}`;
}

/* ------------------------------ persistence ------------------------------- */

export async function savePlan(input: {
  userId: string;
  goalId: string;
  planningMode: string;
  monthlyContribution: Cents;
  weeklyContribution?: Cents;
  dailyContribution?: Cents;
  allocationPct?: number;
  targetDate?: string | null;
  reason?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const ownership = await db
    .select({ id: goals.id })
    .from(goals)
    .where(and(eq(goals.id, input.goalId), eq(goals.userId, input.userId)))
    .limit(1);
  if (!ownership[0]) return { ok: false, error: "Meta não encontrada." };

  const now = new Date();
  const existing = await db
    .select()
    .from(savingsPlans)
    .where(and(eq(savingsPlans.goalId, input.goalId), eq(savingsPlans.active, 1)))
    .orderBy(desc(savingsPlans.updatedAt))
    .limit(1);

  const weekly = input.weeklyContribution ?? weeklyFromMonthly(input.monthlyContribution);
  const daily = input.dailyContribution ?? dailyFromMonthly(input.monthlyContribution);
  const targetDate = input.targetDate ? new Date(`${input.targetDate}T12:00:00.000Z`) : null;

  if (existing[0]) {
    await db
      .update(savingsPlans)
      .set({
        planningMode: input.planningMode,
        monthlyContribution: input.monthlyContribution,
        weeklyContribution: weekly,
        dailyContribution: daily,
        allocationPct: input.allocationPct ?? existing[0].allocationPct,
        targetDate,
        updatedAt: now,
      })
      .where(eq(savingsPlans.id, existing[0].id));
    await db.insert(savingsPlanRevisions).values({
      planId: existing[0].id,
      monthlyContribution: input.monthlyContribution,
      targetDate,
      reason: input.reason ?? "Revisão manual do plano",
    });
    return { ok: true };
  }

  const inserted = await db
    .insert(savingsPlans)
    .values({
      userId: input.userId,
      goalId: input.goalId,
      planningMode: input.planningMode,
      monthlyContribution: input.monthlyContribution,
      weeklyContribution: weekly,
      dailyContribution: daily,
      allocationPct: input.allocationPct ?? 0,
      targetDate,
      active: 1,
    })
    .returning();

  await db.insert(savingsPlanRevisions).values({
    planId: inserted[0].id,
    monthlyContribution: input.monthlyContribution,
    targetDate,
    reason: input.reason ?? "Criação do plano",
  });
  return { ok: true };
}

export async function listRevisions(userId: string) {
  return db
    .select({
      id: savingsPlanRevisions.id,
      planId: savingsPlanRevisions.planId,
      monthlyContribution: savingsPlanRevisions.monthlyContribution,
      targetDate: savingsPlanRevisions.targetDate,
      reason: savingsPlanRevisions.reason,
      createdAt: savingsPlanRevisions.createdAt,
      goalName: goals.name,
    })
    .from(savingsPlanRevisions)
    .innerJoin(savingsPlans, eq(savingsPlans.id, savingsPlanRevisions.planId))
    .innerJoin(goals, eq(goals.id, savingsPlans.goalId))
    .where(eq(savingsPlans.userId, userId))
    .orderBy(asc(savingsPlanRevisions.createdAt));
}
