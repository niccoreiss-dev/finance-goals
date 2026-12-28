import { and, asc, eq, sql } from "drizzle-orm";

import { db } from "@/db";
import {
  goals,
  savingsPlans,
  savingsPlanRevisions,
  transactions,
  type GoalRow,
} from "@/db/schema";
import {
  evaluateGoal,
  forecastCompletion,
  monthsBetween,
  type CompletionForecast,
  type GoalStatus,
  type PlanningMode,
} from "@/lib/finance/engine";
import type { Cents } from "@/lib/money";

export type GoalMetrics = {
  balance: Cents;
  netTransactions: Cents;
  remaining: Cents;
  progressRatio: number;
  derivedStatus: GoalStatus;
  requiredMonthly: Cents | null;
  remainingMonths: number | null;
  atRisk: boolean;
  riskReason: string | null;
  forecast: {
    reachable: boolean;
    months: number;
    completionDate: string | null;
  } | null;
  plannedMonthly: Cents;
  transactionCount: number;
};

export type GoalPlan = {
  id: string;
  planningMode: PlanningMode;
  monthlyContribution: Cents;
  weeklyContribution: Cents;
  dailyContribution: Cents;
  allocationPct: number;
  targetDate: string | null;
  createdAt: string;
  revisions: { id: string; monthlyContribution: Cents; targetDate: string | null; reason: string; createdAt: string }[];
};

export type Goal = Omit<GoalRow, "createdAt" | "updatedAt" | "targetDate"> & {
  createdAt: string;
  updatedAt: string;
  targetDate: string | null;
  metrics: GoalMetrics;
  plan: GoalPlan | null;
};

export type GoalFilters = {
  status?: GoalStatus | "all";
  category?: string | "all";
  search?: string;
};

function toPlan(row: {
  id: string;
  planningMode: string;
  monthlyContribution: number;
  weeklyContribution: number;
  dailyContribution: number;
  allocationPct: number;
  targetDate: Date | null;
  createdAt: Date;
}): GoalPlan {
  return {
    id: row.id,
    planningMode: row.planningMode as PlanningMode,
    monthlyContribution: Number(row.monthlyContribution),
    weeklyContribution: Number(row.weeklyContribution),
    dailyContribution: Number(row.dailyContribution),
    allocationPct: Number(row.allocationPct),
    targetDate: row.targetDate ? row.targetDate.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    revisions: [],
  };
}

export async function listGoals(
  userId: string,
  filters: GoalFilters = {},
): Promise<Goal[]> {
  const now = new Date();

  const rows = await db
    .select()
    .from(goals)
    .where(eq(goals.userId, userId))
    .orderBy(asc(goals.priority), asc(goals.createdAt));

  const aggregates = await db
    .select({
      goalId: transactions.goalId,
      net: sql<string>`coalesce(sum(${transactions.amount}), 0)`,
      count: sql<string>`count(*)`,
    })
    .from(transactions)
    .where(eq(transactions.userId, userId))
    .groupBy(transactions.goalId);

  const plans = await db
    .select()
    .from(savingsPlans)
    .where(and(eq(savingsPlans.userId, userId), eq(savingsPlans.active, 1)));

  const revisions = await db
    .select()
    .from(savingsPlanRevisions)
    .orderBy(asc(savingsPlanRevisions.createdAt));

  const netByGoal = new Map<string, { net: Cents; count: number }>();
  for (const row of aggregates) {
    netByGoal.set(row.goalId, { net: Number(row.net), count: Number(row.count) });
  }
  const planByGoal = new Map<string, typeof plans[number]>();
  for (const plan of plans) {
    const existing = planByGoal.get(plan.goalId);
    if (!existing || new Date(plan.updatedAt) > new Date(existing.updatedAt)) {
      planByGoal.set(plan.goalId, plan);
    }
  }
  const revisionsByPlan = new Map<string, typeof revisions>();
  for (const revision of revisions) {
    const list = revisionsByPlan.get(revision.planId) ?? [];
    list.push(revision);
    revisionsByPlan.set(revision.planId, list);
  }

  const mapped: Goal[] = rows.map((row) => {
    const aggregate = netByGoal.get(row.id) ?? { net: 0, count: 0 };
    const plan = planByGoal.get(row.id);
    const plannedMonthly = Number(plan?.monthlyContribution ?? 0);
    const evaluation = evaluateGoal({
      targetAmount: Number(row.targetAmount),
      initialAmount: Number(row.initialAmount),
      netTransactions: aggregate.net,
      targetDate: row.targetDate ?? null,
      plannedMonthly,
      status: row.status,
      asOf: now,
    });

    const remainingMonths =
      row.targetDate && row.targetDate > now ? monthsBetween(now, row.targetDate) : null;

    return {
      ...row,
      targetAmount: Number(row.targetAmount),
      initialAmount: Number(row.initialAmount),
      priority: Number(row.priority),
      targetDate: row.targetDate ? row.targetDate.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      metrics: {
        balance: evaluation.balance,
        netTransactions: evaluation.balance - Number(row.initialAmount),
        remaining: evaluation.remaining,
        progressRatio: evaluation.progressRatio,
        derivedStatus: evaluation.status,
        requiredMonthly: evaluation.requiredMonthly,
        remainingMonths,
        atRisk: evaluation.atRisk,
        riskReason: evaluation.riskReason,
        forecast: evaluation.forecast
          ? {
              reachable: evaluation.forecast.reachable,
              months: evaluation.forecast.months,
              completionDate: evaluation.forecast.completionDate?.toISOString() ?? null,
            }
          : null,
        plannedMonthly,
        transactionCount: aggregate.count,
      },
      plan: plan
        ? {
            ...toPlan(plan),
            revisions: (revisionsByPlan.get(plan.id) ?? []).map((revision) => ({
              id: revision.id,
              monthlyContribution: Number(revision.monthlyContribution),
              targetDate: revision.targetDate ? revision.targetDate.toISOString() : null,
              reason: revision.reason,
              createdAt: revision.createdAt.toISOString(),
            })),
          }
        : null,
    };
  });

  return mapped.filter((goal) => {
    if (filters.status && filters.status !== "all" && goal.metrics.derivedStatus !== filters.status) {
      return false;
    }
    if (
      filters.category &&
      filters.category !== "all" &&
      goal.category !== filters.category
    ) {
      return false;
    }
    if (filters.search) {
      const term = filters.search.toLowerCase();
      if (
        !goal.name.toLowerCase().includes(term) &&
        !(goal.description ?? "").toLowerCase().includes(term)
      ) {
        return false;
      }
    }
    return true;
  });
}

export async function getGoal(userId: string, goalId: string): Promise<Goal | null> {
  const all = await listGoals(userId);
  return all.find((goal) => goal.id === goalId) ?? null;
}

export async function assertGoalOwnership(userId: string, goalId: string) {
  const rows = await db
    .select({ id: goals.id })
    .from(goals)
    .where(and(eq(goals.id, goalId), eq(goals.userId, userId)))
    .limit(1);
  return rows.length > 0;
}

/** Persists the derived status so lists and reports stay consistent. */
export async function syncGoalStatus(goalId: string): Promise<void> {
  const rows = await db
    .select()
    .from(goals)
    .where(eq(goals.id, goalId))
    .limit(1);
  const goal = rows[0];
  if (!goal) return;

  const aggregate = await db
    .select({ net: sql<string>`coalesce(sum(${transactions.amount}), 0)` })
    .from(transactions)
    .where(eq(transactions.goalId, goalId));

  const evaluation = evaluateGoal({
    targetAmount: Number(goal.targetAmount),
    initialAmount: Number(goal.initialAmount),
    netTransactions: Number(aggregate[0]?.net ?? 0),
    targetDate: goal.targetDate ?? null,
    plannedMonthly: 0,
    status: goal.status,
    asOf: new Date(),
  });

  if (evaluation.status !== goal.status) {
    await db
      .update(goals)
      .set({ status: evaluation.status, updatedAt: new Date() })
      .where(eq(goals.id, goalId));
  }
}

export function forecastFor(
  targetAmount: Cents,
  balance: Cents,
  monthlyContribution: Cents,
): CompletionForecast {
  return forecastCompletion(targetAmount, balance, monthlyContribution, new Date());
}
