import { and, asc, desc, eq, sql } from "drizzle-orm";

import { db } from "@/db";
import { financialProfiles, goals, savingsPlans, transactions } from "@/db/schema";
import { listGoals, type Goal } from "@/services/goals";
import { savingsRate } from "@/lib/finance/engine";
import type { Cents } from "@/lib/money";

export type PeriodPreset = "month" | "quarter" | "year" | "all";

export type FinancialProfile = {
  monthlyIncome: Cents;
  fixedExpenses: Cents;
  variableExpenses: Cents;
  otherObligations: Cents;
  savingsAllocationPct: number;
  monthlySavings: Cents;
  updatedAt: string;
};

export const EMPTY_FINANCIAL_PROFILE: FinancialProfile = {
  monthlyIncome: 0,
  fixedExpenses: 0,
  variableExpenses: 0,
  otherObligations: 0,
  savingsAllocationPct: 30,
  monthlySavings: 0,
  updatedAt: new Date().toISOString(),
};

export async function getFinancialProfile(
  userId: string,
): Promise<FinancialProfile> {
  const rows = await db
    .select()
    .from(financialProfiles)
    .where(eq(financialProfiles.userId, userId))
    .limit(1);
  const row = rows[0];
  if (!row) return EMPTY_FINANCIAL_PROFILE;
  return {
    monthlyIncome: Number(row.monthlyIncome),
    fixedExpenses: Number(row.fixedExpenses),
    variableExpenses: Number(row.variableExpenses),
    otherObligations: Number(row.otherObligations),
    savingsAllocationPct: Number(row.savingsAllocationPct),
    monthlySavings: Number(row.monthlySavings),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function upsertFinancialProfile(
  userId: string,
  values: Omit<FinancialProfile, "updatedAt">,
): Promise<FinancialProfile> {
  const now = new Date();
  await db
    .insert(financialProfiles)
    .values({ userId, ...values, updatedAt: now })
    .onConflictDoUpdate({
      target: financialProfiles.userId,
      set: { ...values, updatedAt: now },
    });
  return { ...values, updatedAt: now.toISOString() };
}

/* --------------------------------- helpers -------------------------------- */

function periodRange(period: PeriodPreset, now = new Date()) {
  const start = new Date(now);
  const end = new Date(now);
  switch (period) {
    case "month":
      start.setDate(1);
      break;
    case "quarter": {
      start.setMonth(Math.floor(start.getMonth() / 3) * 3, 1);
      break;
    }
    case "year":
      start.setMonth(0, 1);
      break;
    case "all":
      start.setFullYear(now.getFullYear() - 5, 0, 1);
      break;
  }
  start.setHours(0, 0, 0, 0);
  end.setHours(23, 59, 59, 999);
  return { start, end };
}

function previousRange(period: PeriodPreset, now = new Date()) {
  const { start, end } = periodRange(period, now);
  const span = end.getTime() - start.getTime();
  return {
    start: new Date(start.getTime() - span - 1),
    end: new Date(start.getTime() - 1),
  };
}

function monthKey(date: Date): string {
  return `${date.getFullYear()}-${`${date.getMonth() + 1}`.padStart(2, "0")}`;
}

type LedgerEntry = {
  date: Date;
  amount: number;
  initial: number;
  goalId: string;
  goalCreatedAt: Date;
};

async function loadLedger(userId: string): Promise<LedgerEntry[]> {
  const rows = await db
    .select({
      goalId: transactions.goalId,
      date: transactions.transactionDate,
      amount: transactions.amount,
      initial: goals.initialAmount,
      goalCreatedAt: goals.createdAt,
    })
    .from(transactions)
    .innerJoin(goals, eq(goals.id, transactions.goalId))
    .where(eq(transactions.userId, userId))
    .orderBy(asc(transactions.transactionDate));

  // goals with an initial amount but no transactions still contribute capital
  const seedGoals = await db
    .select({
      id: goals.id,
      initial: goals.initialAmount,
      createdAt: goals.createdAt,
    })
    .from(goals)
    .where(and(eq(goals.userId, userId), sql`${goals.initialAmount} > 0`));

  const entries: LedgerEntry[] = rows.map((row) => ({
    goalId: row.goalId,
    date: row.date,
    amount: Number(row.amount),
    initial: 0,
    goalCreatedAt: row.goalCreatedAt,
  }));
  const seenGoals = new Set(rows.map((row) => row.goalId));
  for (const goal of seedGoals) {
    if (seenGoals.has(goal.id)) continue;
    entries.push({
      date: goal.createdAt,
      amount: Number(goal.initial),
      initial: Number(goal.initial),
      goalId: goal.id,
      goalCreatedAt: goal.createdAt,
    });
  }
  return entries.sort((a, b) => a.date.getTime() - b.date.getTime());
}

function netBetween(entries: LedgerEntry[], from: Date, to: Date): Cents {
  let total = 0;
  for (const entry of entries) {
    if (entry.date >= from && entry.date <= to) total += entry.amount;
  }
  return total;
}

/* -------------------------------- overview -------------------------------- */

export type EvolutionPoint = {
  month: string;
  label: string;
  balance: Cents;
  contributed: Cents;
};

export type OverviewMetricDelta = { pct: number; direction: "up" | "down" | "flat" } | null;

export type Overview = {
  period: PeriodPreset;
  metrics: {
    totalSaved: Cents;
    totalSavedDelta: OverviewMetricDelta;
    activeGoals: number;
    activeGoalsDelta: OverviewMetricDelta;
    monthlySavings: Cents;
    monthlySavingsDelta: OverviewMetricDelta;
    averageSavingsRate: number | null;
    averageSavingsRateDelta: OverviewMetricDelta;
    deposits: Cents;
    withdrawals: Cents;
    transactionsInPeriod: number;
    plannedMonthly: Cents;
  };
  mainGoal: {
    id: string;
    name: string;
    category: string;
    targetAmount: Cents;
    balance: Cents;
    remaining: Cents;
    progressRatio: number;
    targetDate: string | null;
    completionDate: string | null;
    requiredMonthly: Cents | null;
    plannedMonthly: Cents;
  } | null;
  evolution: EvolutionPoint[];
  recent: {
    id: string;
    goalId: string;
    goalName: string;
    type: string;
    amount: Cents;
    description: string;
    transactionDate: string;
  }[];
  goals: Goal[];
  financialProfile: FinancialProfile;
};

const MONTH_LABELS = [
  "jan", "fev", "mar", "abr", "mai", "jun",
  "jul", "ago", "set", "out", "nov", "dez",
];

export async function getOverview(
  userId: string,
  period: PeriodPreset = "month",
): Promise<Overview> {
  const now = new Date();
  const { start, end } = periodRange(period, now);
  const prev = previousRange(period, now);

  const [goalList, profile, ledger, recentRows] = await Promise.all([
    listGoals(userId),
    getFinancialProfile(userId),
    loadLedger(userId),
    db
      .select({
        id: transactions.id,
        goalId: transactions.goalId,
        goalName: goals.name,
        type: transactions.type,
        amount: transactions.amount,
        description: transactions.description,
        transactionDate: transactions.transactionDate,
      })
      .from(transactions)
      .innerJoin(goals, eq(goals.id, transactions.goalId))
      .where(eq(transactions.userId, userId))
      .orderBy(desc(transactions.transactionDate), desc(transactions.createdAt))
      .limit(6),
  ]);

  const active = goalList.filter(
    (goal) => goal.metrics.derivedStatus !== "archived" && goal.metrics.derivedStatus !== "completed",
  );
  const totalSaved = goalList
    .filter((goal) => goal.metrics.derivedStatus !== "archived")
    .reduce((acc, goal) => acc + goal.metrics.balance, 0);

  const currentNet = netBetween(ledger, start, end);
  const previousNet = netBetween(ledger, prev.start, prev.end);

  // Monthly buckets for the evolution chart
  const evolution: EvolutionPoint[] = [];
  const monthsBack = period === "month" ? 6 : period === "quarter" ? 9 : period === "year" ? 12 : 24;
  const firstMonth = new Date(now.getFullYear(), now.getMonth() - (monthsBack - 1), 1);
  let cumulative = 0;
  for (let i = 0; i < monthsBack; i += 1) {
    const monthStart = new Date(firstMonth.getFullYear(), firstMonth.getMonth() + i, 1);
    const monthEnd = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0, 23, 59, 59);
    const contributed = netBetween(ledger, monthStart, monthEnd);
    cumulative += contributed;
    const balanceAtMonth = ledger
      .filter((entry) => entry.date <= monthEnd)
      .reduce((acc, entry) => acc + entry.amount, 0);
    evolution.push({
      month: monthKey(monthStart),
      label: `${MONTH_LABELS[monthStart.getMonth()]}/${`${monthStart.getFullYear()}`.slice(2)}`,
      balance: balanceAtMonth,
      contributed: cumulative,
    });
  }

  // Average savings rate over months that actually have activity
  const activeMonths = evolution.filter((point) => point.contributed !== 0);
  const rate =
    profile.monthlyIncome > 0 && activeMonths.length > 0
      ? savingsRate(profile.monthlyIncome, currentNet)
      : null;

  const mainGoal =
    active.slice().sort((a, b) => {
      if (a.priority !== b.priority) return a.priority - b.priority;
      return b.metrics.progressRatio - a.metrics.progressRatio;
    })[0] ?? null;

  const delta = (current: number, previous: number, hasHistory: boolean): OverviewMetricDelta => {
    if (!hasHistory) return null;
    if (previous === 0 && current === 0) return { pct: 0, direction: "flat" };
    if (previous === 0) return { pct: 100, direction: "up" };
    const pct = ((current - previous) / Math.abs(previous)) * 100;
    if (!Number.isFinite(pct)) return null;
    return {
      pct,
      direction: pct > 0.5 ? "up" : pct < -0.5 ? "down" : "flat",
    };
  };

  const hasPreviousHistory = ledger.some((entry) => entry.date >= prev.start && entry.date <= prev.end);

  return {
    period,
    metrics: {
      totalSaved,
      totalSavedDelta: delta(totalSaved, totalSaved - currentNet, hasPreviousHistory),
      activeGoals: active.length,
      activeGoalsDelta: null,
      monthlySavings: currentNet,
      monthlySavingsDelta: delta(currentNet, previousNet, hasPreviousHistory),
      averageSavingsRate: rate,
      averageSavingsRateDelta: null,
      deposits: ledger
        .filter((e) => e.date >= start && e.date <= end && e.amount > 0)
        .reduce((acc, e) => acc + e.amount, 0),
      withdrawals: ledger
        .filter((e) => e.date >= start && e.date <= end && e.amount < 0)
        .reduce((acc, e) => acc + Math.abs(e.amount), 0),
      transactionsInPeriod: ledger.filter((e) => e.date >= start && e.date <= end).length,
      plannedMonthly: goalList.reduce(
        (acc, goal) => acc + (goal.plan?.monthlyContribution ?? 0),
        0,
      ),
    },
    mainGoal: mainGoal
      ? {
          id: mainGoal.id,
          name: mainGoal.name,
          category: mainGoal.category,
          targetAmount: mainGoal.targetAmount,
          balance: mainGoal.metrics.balance,
          remaining: mainGoal.metrics.remaining,
          progressRatio: mainGoal.metrics.progressRatio,
          targetDate: mainGoal.targetDate,
          completionDate: mainGoal.metrics.forecast?.completionDate ?? null,
          requiredMonthly: mainGoal.metrics.requiredMonthly,
          plannedMonthly: mainGoal.metrics.plannedMonthly,
        }
      : null,
    evolution,
    recent: recentRows.map((row) => ({
      id: row.id,
      goalId: row.goalId,
      goalName: row.goalName,
      type: row.type,
      amount: Number(row.amount),
      description: row.description,
      transactionDate: row.transactionDate.toISOString(),
    })),
    goals: goalList,
    financialProfile: profile,
  };
}

/* --------------------------------- reports -------------------------------- */

export type Reports = {
  monthly: {
    month: string;
    label: string;
    contributed: Cents;
    balance: Cents;
    deposits: Cents;
    withdrawals: Cents;
  }[];
  totals: {
    totalDeposits: Cents;
    totalWithdrawals: Cents;
    totalNet: Cents;
    totalSaved: Cents;
    completedGoals: number;
    activeGoals: number;
    atRiskGoals: number;
    averageMonthlyContribution: Cents | null;
    savingsRate: number | null;
  };
  planComparison: {
    goalId: string;
    goalName: string;
    plannedMonthly: Cents;
    realizedMonthly: Cents;
    plannedTotal: Cents;
    realizedTotal: Cents;
    adherence: number | null;
  }[];
  categoryBreakdown: { category: string; count: number; balance: Cents; target: Cents }[];
  goalProgress: {
    goalId: string;
    name: string;
    progressRatio: number;
    balance: Cents;
    targetAmount: Cents;
    category: string;
    derivedStatus: string;
  }[];
};

export async function getReports(userId: string): Promise<Reports> {
  const now = new Date();
  const [goalList, profile, ledger] = await Promise.all([
    listGoals(userId),
    getFinancialProfile(userId),
    loadLedger(userId),
  ]);

  const monthsBack = 12;
  const firstMonth = new Date(now.getFullYear(), now.getMonth() - (monthsBack - 1), 1);
  const monthly: Reports["monthly"] = [];
  for (let i = 0; i < monthsBack; i += 1) {
    const monthStart = new Date(firstMonth.getFullYear(), firstMonth.getMonth() + i, 1);
    const monthEnd = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0, 23, 59, 59);
    const inMonth = ledger.filter((e) => e.date >= monthStart && e.date <= monthEnd);
    const balance = ledger
      .filter((e) => e.date <= monthEnd)
      .reduce((acc, e) => acc + e.amount, 0);
    monthly.push({
      month: monthKey(monthStart),
      label: `${MONTH_LABELS[monthStart.getMonth()]}/${`${monthStart.getFullYear()}`.slice(2)}`,
      contributed: inMonth.reduce((acc, e) => acc + e.amount, 0),
      balance,
      deposits: inMonth.filter((e) => e.amount > 0).reduce((acc, e) => acc + e.amount, 0),
      withdrawals: inMonth.filter((e) => e.amount < 0).reduce((acc, e) => acc + Math.abs(e.amount), 0),
    });
  }

  const monthsWithActivity = monthly.filter((m) => m.contributed > 0).length;
  const totalNet = ledger.reduce((acc, e) => acc + e.amount, 0);
  const totalDeposits = ledger.filter((e) => e.amount > 0).reduce((acc, e) => acc + e.amount, 0);
  const totalWithdrawals = ledger
    .filter((e) => e.amount < 0)
    .reduce((acc, e) => acc + Math.abs(e.amount), 0);

  const planComparison = goalList
    .filter((goal) => goal.plan)
    .map((goal) => {
      const realizedTotal = ledger
        .filter((e) => e.goalId === goal.id)
        .reduce((acc, e) => acc + e.amount, 0);
      const plannedMonthly = goal.plan?.monthlyContribution ?? 0;
      const elapsed = Math.max(
        1,
        monthsBetween(new Date(goal.plan!.createdAt), now),
      );
      const realizedMonthly = Math.round(realizedTotal / elapsed);
      const plannedTotal = Math.round(plannedMonthly * elapsed);
      return {
        goalId: goal.id,
        goalName: goal.name,
        plannedMonthly,
        realizedMonthly,
        plannedTotal,
        realizedTotal,
        adherence:
          plannedTotal > 0 && realizedTotal > 0
            ? Math.min(200, (realizedTotal / plannedTotal) * 100)
            : null,
      };
    });

  const categories = new Map<string, { count: number; balance: Cents; target: Cents }>();
  for (const goal of goalList) {
    const entry = categories.get(goal.category) ?? { count: 0, balance: 0, target: 0 };
    entry.count += 1;
    entry.balance += goal.metrics.balance;
    entry.target += goal.targetAmount;
    categories.set(goal.category, entry);
  }

  const totalSaved = goalList
    .filter((goal) => goal.metrics.derivedStatus !== "archived")
    .reduce((acc, goal) => acc + goal.metrics.balance, 0);

  return {
    monthly,
    totals: {
      totalDeposits,
      totalWithdrawals,
      totalNet,
      totalSaved,
      completedGoals: goalList.filter((g) => g.metrics.derivedStatus === "completed").length,
      activeGoals: goalList.filter((g) => ["in_progress", "at_risk", "not_started"].includes(g.metrics.derivedStatus)).length,
      atRiskGoals: goalList.filter((g) => g.metrics.derivedStatus === "at_risk").length,
      averageMonthlyContribution:
        monthsWithActivity > 0 ? Math.round(totalNet / monthsWithActivity) : null,
      savingsRate:
        profile.monthlyIncome > 0 && monthsWithActivity > 0
          ? savingsRate(profile.monthlyIncome, totalNet / monthsWithActivity)
          : null,
    },
    planComparison,
    categoryBreakdown: [...categories.entries()].map(([category, value]) => ({
      category,
      ...value,
    })),
    goalProgress: goalList.map((goal) => ({
      goalId: goal.id,
      name: goal.name,
      progressRatio: goal.metrics.progressRatio,
      balance: goal.metrics.balance,
      targetAmount: goal.targetAmount,
      category: goal.category,
      derivedStatus: goal.metrics.derivedStatus,
    })),
  };
}

function monthsBetween(from: Date, to: Date): number {
  return Math.max(
    0,
    (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth()),
  );
}

export type PlanRecord = {
  id: string;
  goalId: string;
  goalName: string;
  planningMode: string;
  monthlyContribution: Cents;
  weeklyContribution: Cents;
  dailyContribution: Cents;
  allocationPct: number;
  targetDate: string | null;
  createdAt: string;
};

export async function listPlans(userId: string): Promise<PlanRecord[]> {
  const rows = await db
    .select({
      id: savingsPlans.id,
      goalId: savingsPlans.goalId,
      goalName: goals.name,
      planningMode: savingsPlans.planningMode,
      monthlyContribution: savingsPlans.monthlyContribution,
      weeklyContribution: savingsPlans.weeklyContribution,
      dailyContribution: savingsPlans.dailyContribution,
      allocationPct: savingsPlans.allocationPct,
      targetDate: savingsPlans.targetDate,
      createdAt: savingsPlans.createdAt,
    })
    .from(savingsPlans)
    .innerJoin(goals, eq(goals.id, savingsPlans.goalId))
    .where(and(eq(savingsPlans.userId, userId), eq(savingsPlans.active, 1)))
    .orderBy(desc(savingsPlans.updatedAt));

  return rows.map((row) => ({
    ...row,
    monthlyContribution: Number(row.monthlyContribution),
    weeklyContribution: Number(row.weeklyContribution),
    dailyContribution: Number(row.dailyContribution),
    allocationPct: Number(row.allocationPct),
    targetDate: row.targetDate ? row.targetDate.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  }));
}
