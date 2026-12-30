import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import { currentUserId, readRemote, writeRemote } from "@/lib/supabase";
import { z } from "zod";

import {
  evaluateGoal,
  planAdaptive,
  planFromDeadline,
  planFromFixedContribution,
  planFromIncome,
  weeklyFromMonthly,
  dailyFromMonthly,
  type PlanningMode,
  type GoalStatus,
} from "@/lib/finance/engine";

export type PeriodPreset = "month" | "quarter" | "year" | "all";
export type ThemeMode = "dark" | "light";

export type LocalProfile = {
  fullName: string;
  email: string;
  avatarUrl: string | null;
  preferredCurrency: "BRL" | "USD" | "EUR";
  theme: ThemeMode;
  createdAt: string;
  updatedAt: string;
};

export type FinancialProfile = {
  monthlyIncome: number;
  fixedExpenses: number;
  variableExpenses: number;
  otherObligations: number;
  savingsAllocationPct: number;
  monthlySavings: number;
  updatedAt: string;
};

export type GoalRecord = {
  id: string;
  name: string;
  description: string | null;
  targetAmount: number;
  initialAmount: number;
  category: string;
  priority: number;
  targetDate: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
};

export type TransactionRecord = {
  id: string;
  goalId: string;
  type: "deposit" | "withdrawal" | "adjustment";
  amount: number; // signed cents
  description: string;
  transactionDate: string;
  createdAt: string;
  idempotencyKey: string | null;
};

export type PlanRecordRaw = {
  id: string;
  goalId: string;
  planningMode: PlanningMode;
  monthlyContribution: number;
  weeklyContribution: number;
  dailyContribution: number;
  allocationPct: number;
  targetDate: string | null;
  active: number;
  createdAt: string;
  updatedAt: string;
};

export type PlanRevisionRecordRaw = {
  id: string;
  planId: string;
  monthlyContribution: number;
  targetDate: string | null;
  reason: string;
  createdAt: string;
};

export type LocalSnapshot = {
  version: 1;
  createdAt: string;
  updatedAt: string;
  profile: LocalProfile;
  financialProfile: FinancialProfile;
  goals: GoalRecord[];
  transactions: TransactionRecord[];
  plans: PlanRecordRaw[];
  planRevisions: PlanRevisionRecordRaw[];
};

export type GoalMetrics = {
  balance: number;
  netTransactions: number;
  remaining: number;
  progressRatio: number;
  derivedStatus: GoalStatus;
  requiredMonthly: number | null;
  remainingMonths: number | null;
  atRisk: boolean;
  riskReason: string | null;
  forecast: {
    reachable: boolean;
    months: number;
    completionDate: string | null;
  } | null;
  plannedMonthly: number;
  transactionCount: number;
};

export type GoalPlan = {
  id: string;
  planningMode: PlanningMode;
  monthlyContribution: number;
  weeklyContribution: number;
  dailyContribution: number;
  allocationPct: number;
  targetDate: string | null;
  createdAt: string;
  revisions: {
    id: string;
    monthlyContribution: number;
    targetDate: string | null;
    reason: string;
    createdAt: string;
  }[];
};

export type Goal = Omit<GoalRecord, never> & {
  metrics: GoalMetrics;
  plan: GoalPlan | null;
};

export type TransactionDTO = {
  id: string;
  goalId: string;
  goalName: string;
  goalCategory: string;
  type: "deposit" | "withdrawal" | "adjustment";
  amount: number;
  description: string;
  transactionDate: string;
  createdAt: string;
};

export type TransactionListResult = {
  items: TransactionDTO[];
  total: number;
  page: number;
  pageSize: number;
  summary: { deposits: number; withdrawals: number; net: number; count: number };
};

export type OverviewMetricDelta = {
  pct: number;
  direction: "up" | "down" | "flat";
} | null;

export type Overview = {
  period: PeriodPreset;
  metrics: {
    totalSaved: number;
    totalSavedDelta: OverviewMetricDelta;
    activeGoals: number;
    activeGoalsDelta: OverviewMetricDelta;
    monthlySavings: number;
    monthlySavingsDelta: OverviewMetricDelta;
    averageSavingsRate: number | null;
    averageSavingsRateDelta: OverviewMetricDelta;
    deposits: number;
    withdrawals: number;
    transactionsInPeriod: number;
    plannedMonthly: number;
  };
  mainGoal: {
    id: string;
    name: string;
    category: string;
    targetAmount: number;
    balance: number;
    remaining: number;
    progressRatio: number;
    targetDate: string | null;
    completionDate: string | null;
    requiredMonthly: number | null;
    plannedMonthly: number;
  } | null;
  evolution: {
    month: string;
    label: string;
    balance: number;
    contributed: number;
  }[];
  recent: {
    id: string;
    goalId: string;
    goalName: string;
    type: string;
    amount: number;
    description: string;
    transactionDate: string;
  }[];
  goals: Goal[];
  financialProfile: FinancialProfile;
};

export type Reports = {
  monthly: {
    month: string;
    label: string;
    contributed: number;
    balance: number;
    deposits: number;
    withdrawals: number;
  }[];
  totals: {
    totalDeposits: number;
    totalWithdrawals: number;
    totalNet: number;
    totalSaved: number;
    completedGoals: number;
    activeGoals: number;
    atRiskGoals: number;
    averageMonthlyContribution: number | null;
    savingsRate: number | null;
  };
  planComparison: {
    goalId: string;
    goalName: string;
    plannedMonthly: number;
    realizedMonthly: number;
    plannedTotal: number;
    realizedTotal: number;
    adherence: number | null;
  }[];
  categoryBreakdown: { category: string; count: number; balance: number; target: number }[];
  goalProgress: {
    goalId: string;
    name: string;
    progressRatio: number;
    balance: number;
    targetAmount: number;
    category: string;
    derivedStatus: string;
  }[];
};

export type PlanRecord = {
  id: string;
  goalId: string;
  goalName: string;
  planningMode: string;
  monthlyContribution: number;
  weeklyContribution: number;
  dailyContribution: number;
  allocationPct: number;
  targetDate: string | null;
  createdAt: string;
};

export type PlanEngineResult = {
  mode: string;
  headline: string;
  monthly: number;
  weekly: number;
  daily: number;
  requiredMonthly: number | null;
  availability: number | null;
  savingsCapacity: number | null;
  remaining: number;
  months: number | null;
  completionDate: string | null;
  feasible: boolean;
  gap: number | null;
  requiredAllocationPct: number | null;
  advice: string;
  variance: number | null;
  variancePct: number | null;
  projection: { monthIndex: number; date: string; balance: number }[];
  detail: Record<string, string | number | null>;
};

export type GoalPayload = {
  name: string;
  description?: string | null;
  targetAmount: number;
  initialAmount: number;
  category: string;
  priority: number;
  targetDate?: string | null;
};

export type GoalUpdatePayload = Partial<GoalPayload> & {
  id: string;
  status?: string;
};

export type TransactionPayload = {
  goalId: string;
  type: "deposit" | "withdrawal" | "adjustment";
  amount: number;
  description: string;
  transactionDate: string;
  idempotencyKey?: string;
};

export type PlanPayload = {
  goalId: string;
  planningMode: PlanningMode;
  monthlyContribution?: number;
  allocationPct?: number;
  targetDate?: string | null;
  reason?: string;
  targetAmount?: number;
  currentAmount?: number;
  horizon?: number;
};

interface FinanceGoalsDb extends DBSchema {
  state: {
    key: string;
    value: { id: string; snapshot: LocalSnapshot };
  };
}

const DB_NAME = "finance-goals-local-db";
const STORE = "state";
const RECORD_ID = "finance-goals";
const FALLBACK_KEY = "finance-goals-local-fallback";
const MONTH_LABELS = [
  "jan", "fev", "mar", "abr", "mai", "jun",
  "jul", "ago", "set", "out", "nov", "dez",
];

function nowIso() {
  return new Date().toISOString();
}

function uid() {
  return typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function defaultProfile(): LocalProfile {
  const now = nowIso();
  return {
    fullName: "Perfil local",
    email: "dados armazenados neste dispositivo",
    avatarUrl: null,
    preferredCurrency: "BRL",
    theme: "dark",
    createdAt: now,
    updatedAt: now,
  };
}

function defaultFinancialProfile(): FinancialProfile {
  return {
    monthlyIncome: 0,
    fixedExpenses: 0,
    variableExpenses: 0,
    otherObligations: 0,
    savingsAllocationPct: 30,
    monthlySavings: 0,
    updatedAt: nowIso(),
  };
}

function defaultSnapshot(): LocalSnapshot {
  const now = nowIso();
  return {
    version: 1,
    createdAt: now,
    updatedAt: now,
    profile: defaultProfile(),
    financialProfile: defaultFinancialProfile(),
    goals: [],
    transactions: [],
    plans: [],
    planRevisions: [],
  };
}

function normalizeSnapshot(input: Partial<LocalSnapshot> | null | undefined): LocalSnapshot {
  const base = defaultSnapshot();
  if (!input) return base;
  return {
    version: 1,
    createdAt: input.createdAt ?? base.createdAt,
    updatedAt: input.updatedAt ?? base.updatedAt,
    profile: { ...base.profile, ...(input.profile ?? {}) },
    financialProfile: { ...base.financialProfile, ...(input.financialProfile ?? {}) },
    goals: Array.isArray(input.goals) ? input.goals : [],
    transactions: Array.isArray(input.transactions) ? input.transactions : [],
    plans: Array.isArray(input.plans) ? input.plans : [],
    planRevisions: Array.isArray(input.planRevisions) ? input.planRevisions : [],
  };
}

function canUseIndexedDb() {
  return typeof window !== "undefined" && typeof indexedDB !== "undefined";
}

let dbPromise: Promise<IDBPDatabase<FinanceGoalsDb>> | null = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB<FinanceGoalsDb>(DB_NAME, 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE, { keyPath: "id" });
        }
      },
    });
  }
  return dbPromise;
}

function readFallback(): LocalSnapshot {
  if (typeof window === "undefined") return defaultSnapshot();
  try {
    const raw = window.localStorage.getItem(FALLBACK_KEY);
    return normalizeSnapshot(raw ? JSON.parse(raw) : null);
  } catch {
    return defaultSnapshot();
  }
}

function writeFallback(snapshot: LocalSnapshot) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(FALLBACK_KEY, JSON.stringify(snapshot));
}

export async function getStorageMode(): Promise<"indexeddb" | "localstorage"> {
  return canUseIndexedDb() ? "indexeddb" : "localstorage";
}

async function loadLocal(): Promise<LocalSnapshot> {
  if (!canUseIndexedDb()) return readFallback();
  try {
    const db = await getDb();
    const row = await db.get(STORE, RECORD_ID);
    if (!row) {
      const snapshot = defaultSnapshot();
      await db.put(STORE, { id: RECORD_ID, snapshot });
      return snapshot;
    }
    return normalizeSnapshot(row.snapshot);
  } catch {
    return readFallback();
  }
}

// Serializa escritas (inclusive entre abas) para uma não sobrescrever a outra.
let queue: Promise<unknown> = Promise.resolve();
function locked<A extends unknown[], R>(fn: (...args: A) => Promise<R>) {
  return (...args: A): Promise<R> => {
    if (typeof navigator !== "undefined" && navigator.locks) {
      return navigator.locks.request("fg-write", () => fn(...args)) as Promise<R>;
    }
    const next = queue.then(() => fn(...args));
    queue = next.catch(() => {});
    return next;
  };
}

const id = z.string().min(1);
const cents = z.number().int();
const backupSchema = z
  .looseObject({
    version: z.literal(1),
    profile: z.looseObject({}),
    financialProfile: z.looseObject({ monthlyIncome: z.number() }),
    goals: z.array(z.looseObject({ id, name: z.string(), targetAmount: cents.positive(), initialAmount: cents, category: z.string(), status: z.string(), createdAt: z.string() })),
    transactions: z.array(z.looseObject({ id, goalId: id, type: z.enum(["deposit", "withdrawal", "adjustment"]), amount: cents, transactionDate: z.string() })),
    plans: z.array(z.looseObject({ id, goalId: id, monthlyContribution: cents })),
    planRevisions: z.array(z.looseObject({ id, planId: id })),
  })
  .refine((data) => data.transactions.every((t) => data.goals.some((g) => g.id === t.goalId)));

async function saveLocal(snapshot: LocalSnapshot): Promise<void> {
  const normalized = normalizeSnapshot({ ...snapshot, updatedAt: nowIso() });
  if (!canUseIndexedDb()) {
    writeFallback(normalized);
    return;
  }
  try {
    const db = await getDb();
    await db.put(STORE, { id: RECORD_ID, snapshot: normalized });
  } catch {
    writeFallback(normalized);
  }
}

export async function loadSnapshot(): Promise<LocalSnapshot> {
  const userId = await currentUserId();
  if (!userId) return loadLocal();
  const remote = await readRemote(userId);
  if (remote) return normalizeSnapshot(remote as Partial<LocalSnapshot>);
  // Conta sem dados: só copia o que está no aparelho se a pessoa confirmar (uma única vez),
  // para que as metas de um usuário não parem na conta de outro.
  await navigator.locks.request("fg-seed", async () => {
    if (window.localStorage.getItem("fg-migrado") || (await readRemote(userId))) return;
    const local = await loadLocal();
    if (!local.goals.length) return;
    if (window.confirm("Há metas salvas neste aparelho. Copiar para a sua conta?")) await writeRemote(userId, local);
    window.localStorage.setItem("fg-migrado", "1");
  });
  return normalizeSnapshot((await readRemote(userId)) as Partial<LocalSnapshot> | null);
}

export async function saveSnapshot(snapshot: LocalSnapshot): Promise<void> {
  const userId = await currentUserId();
  if (!userId) return saveLocal(snapshot);
  await writeRemote(userId, normalizeSnapshot({ ...snapshot, updatedAt: nowIso() }));
}

export async function mutateSnapshot<T>(
  updater: (snapshot: LocalSnapshot) => T | Promise<T>,
): Promise<T> {
  const snapshot = await loadSnapshot();
  const result = await updater(structuredClone(snapshot));
  return result;
}

function startOfDay(date: Date) {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function monthsBetweenDates(from: Date, to: Date) {
  const ms = startOfDay(to).getTime() - startOfDay(from).getTime();
  return ms / (86_400_000 * 30.4375);
}

/** Meses do período em que já há histórico (mínimo 1). */
function monthsCovered(entries: { date: Date }[], start: Date, now: Date) {
  const first = Math.min(now.getTime(), ...entries.map((e) => e.date.getTime()));
  const from = new Date(Math.max(first, start.getTime()));
  return Math.max(1, (now.getFullYear() - from.getFullYear()) * 12 + now.getMonth() - from.getMonth() + 1);
}

function periodRange(period: PeriodPreset, now = new Date()) {
  const start = new Date(now);
  const end = new Date(now);
  switch (period) {
    case "month":
      start.setDate(1);
      break;
    case "quarter":
      start.setMonth(Math.floor(start.getMonth() / 3) * 3, 1);
      break;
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

function monthKey(date: Date) {
  return `${date.getFullYear()}-${`${date.getMonth() + 1}`.padStart(2, "0")}`;
}

function mapPlan(plan: PlanRecordRaw, revisions: PlanRevisionRecordRaw[]): GoalPlan {
  return {
    id: plan.id,
    planningMode: plan.planningMode,
    monthlyContribution: plan.monthlyContribution,
    weeklyContribution: plan.weeklyContribution,
    dailyContribution: plan.dailyContribution,
    allocationPct: plan.allocationPct,
    targetDate: plan.targetDate,
    createdAt: plan.createdAt,
    revisions: revisions.map((revision) => ({
      id: revision.id,
      monthlyContribution: revision.monthlyContribution,
      targetDate: revision.targetDate,
      reason: revision.reason,
      createdAt: revision.createdAt,
    })),
  };
}

export function deriveGoals(snapshot: LocalSnapshot): Goal[] {
  const now = new Date();
  const netByGoal = new Map<string, { net: number; count: number }>();
  for (const transaction of snapshot.transactions) {
    const entry = netByGoal.get(transaction.goalId) ?? { net: 0, count: 0 };
    entry.net += transaction.amount;
    entry.count += 1;
    netByGoal.set(transaction.goalId, entry);
  }

  const activePlanByGoal = new Map<string, PlanRecordRaw>();
  for (const plan of snapshot.plans.filter((item) => item.active === 1)) {
    const existing = activePlanByGoal.get(plan.goalId);
    if (!existing || new Date(plan.updatedAt) > new Date(existing.updatedAt)) {
      activePlanByGoal.set(plan.goalId, plan);
    }
  }

  const revisionsByPlan = new Map<string, PlanRevisionRecordRaw[]>();
  for (const revision of snapshot.planRevisions) {
    const list = revisionsByPlan.get(revision.planId) ?? [];
    list.push(revision);
    revisionsByPlan.set(revision.planId, list);
  }

  return snapshot.goals
    .map((goal) => {
      const aggregate = netByGoal.get(goal.id) ?? { net: 0, count: 0 };
      const plan = activePlanByGoal.get(goal.id);
      const plannedMonthly = plan?.monthlyContribution ?? 0;
      const targetDate = goal.targetDate ? new Date(goal.targetDate) : null;
      const evaluation = evaluateGoal({
        targetAmount: goal.targetAmount,
        initialAmount: goal.initialAmount,
        netTransactions: aggregate.net,
        targetDate,
        plannedMonthly,
        status: goal.status,
        asOf: now,
      });
      const remainingMonths =
        targetDate && targetDate > now ? monthsBetweenDates(now, targetDate) : null;
      return {
        ...goal,
        metrics: {
          balance: evaluation.balance,
          netTransactions: aggregate.net,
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
        plan: plan ? mapPlan(plan, revisionsByPlan.get(plan.id) ?? []) : null,
      } satisfies Goal;
    })
    .sort((a, b) => a.priority - b.priority || new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
}

export async function listGoals(filters?: {
  status?: GoalStatus | "all";
  category?: string | "all";
  search?: string;
}): Promise<Goal[]> {
  const snapshot = await loadSnapshot();
  const goals = deriveGoals(snapshot);
  return goals.filter((goal) => {
    if (filters?.status && filters.status !== "all" && goal.metrics.derivedStatus !== filters.status) {
      return false;
    }
    if (filters?.category && filters.category !== "all" && goal.category !== filters.category) {
      return false;
    }
    if (filters?.search) {
      const term = filters.search.toLowerCase();
      if (!goal.name.toLowerCase().includes(term) && !(goal.description ?? "").toLowerCase().includes(term)) {
        return false;
      }
    }
    return true;
  });
}

export async function getGoal(id: string): Promise<Goal | null> {
  const goals = await listGoals();
  return goals.find((goal) => goal.id === id) ?? null;
}

export const createGoal = locked(async function createGoal(input: GoalPayload): Promise<Goal> {
  const snapshot = await loadSnapshot();
  const now = nowIso();
  const record: GoalRecord = {
    id: uid(),
    name: input.name,
    description: input.description ?? null,
    targetAmount: input.targetAmount,
    initialAmount: input.initialAmount,
    category: input.category,
    priority: input.priority,
    targetDate: input.targetDate ?? null,
    status: input.initialAmount >= input.targetAmount ? "completed" : "in_progress",
    createdAt: now,
    updatedAt: now,
  };
  snapshot.goals.push(record);
  snapshot.updatedAt = now;
  await saveSnapshot(snapshot);
  return (await getGoal(record.id)) as Goal;
});

export const updateGoal = locked(async function updateGoal(input: GoalUpdatePayload): Promise<Goal | null> {
  const snapshot = await loadSnapshot();
  const goal = snapshot.goals.find((item) => item.id === input.id);
  if (!goal) return null;
  goal.name = input.name ?? goal.name;
  goal.description = input.description !== undefined ? input.description ?? null : goal.description;
  goal.targetAmount = input.targetAmount ?? goal.targetAmount;
  goal.initialAmount = input.initialAmount ?? goal.initialAmount;
  goal.category = input.category ?? goal.category;
  goal.priority = input.priority ?? goal.priority;
  goal.targetDate = input.targetDate !== undefined ? input.targetDate ?? null : goal.targetDate;
  goal.status = input.status ?? goal.status;
  goal.updatedAt = nowIso();
  snapshot.updatedAt = goal.updatedAt;
  await saveSnapshot(snapshot);
  return getGoal(goal.id);
});

export const deleteGoal = locked(async function deleteGoal(goalId: string): Promise<boolean> {
  const snapshot = await loadSnapshot();
  const before = snapshot.goals.length;
  snapshot.goals = snapshot.goals.filter((goal) => goal.id !== goalId);
  snapshot.transactions = snapshot.transactions.filter((transaction) => transaction.goalId !== goalId);
  const planIds = snapshot.plans.filter((plan) => plan.goalId === goalId).map((plan) => plan.id);
  snapshot.plans = snapshot.plans.filter((plan) => plan.goalId !== goalId);
  snapshot.planRevisions = snapshot.planRevisions.filter((revision) => !planIds.includes(revision.planId));
  if (snapshot.goals.length === before) return false;
  snapshot.updatedAt = nowIso();
  await saveSnapshot(snapshot);
  return true;
});

export async function listTransactions(filters: {
  goalId?: string;
  category?: string;
  type?: string;
  search?: string;
  from?: Date;
  to?: Date;
  page?: number;
  pageSize?: number;
} = {}): Promise<TransactionListResult> {
  const snapshot = await loadSnapshot();
  const goals = deriveGoals(snapshot);
  const goalsById = new Map(goals.map((goal) => [goal.id, goal]));
  let rows: TransactionDTO[] = snapshot.transactions
    .map((transaction) => {
      const goal = goalsById.get(transaction.goalId);
      if (!goal) return null;
      return {
        id: transaction.id,
        goalId: transaction.goalId,
        goalName: goal.name,
        goalCategory: goal.category,
        type: transaction.type,
        amount: transaction.amount,
        description: transaction.description,
        transactionDate: transaction.transactionDate,
        createdAt: transaction.createdAt,
      } satisfies TransactionDTO;
    })
    .filter((item): item is TransactionDTO => Boolean(item));

  if (filters.goalId && filters.goalId !== "all") {
    rows = rows.filter((row) => row.goalId === filters.goalId);
  }
  if (filters.category && filters.category !== "all") {
    rows = rows.filter((row) => row.goalCategory === filters.category);
  }
  if (filters.type && filters.type !== "all") {
    rows = rows.filter((row) => row.type === filters.type);
  }
  if (filters.search) {
    const term = filters.search.toLowerCase();
    rows = rows.filter((row) => row.description.toLowerCase().includes(term));
  }
  if (filters.from) {
    rows = rows.filter((row) => new Date(row.transactionDate) >= filters.from!);
  }
  if (filters.to) {
    const end = new Date(filters.to);
    end.setHours(23, 59, 59, 999);
    rows = rows.filter((row) => new Date(row.transactionDate) <= end);
  }

  rows = rows.sort(
    (a, b) =>
      new Date(b.transactionDate).getTime() - new Date(a.transactionDate).getTime() ||
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );

  const total = rows.length;
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(100, Math.max(5, filters.pageSize ?? 10));

  return {
    items: rows.slice((page - 1) * pageSize, page * pageSize),
    total,
    page,
    pageSize,
    summary: {
      deposits: rows.filter((row) => row.type === "deposit").reduce((acc, row) => acc + row.amount, 0),
      withdrawals: rows.filter((row) => row.type === "withdrawal").reduce((acc, row) => acc + Math.abs(row.amount), 0),
      net: rows.reduce((acc, row) => acc + row.amount, 0),
      count: total,
    },
  };
}

export const createTransaction = locked(async function createTransaction(input: TransactionPayload): Promise<{
  transaction: TransactionDTO;
  duplicate: boolean;
}> {
  const snapshot = await loadSnapshot();
  const goal = snapshot.goals.find((item) => item.id === input.goalId);
  if (!goal) throw new Error("Meta não encontrada.");

  if (input.idempotencyKey) {
    const existing = snapshot.transactions.find(
      (item) => item.idempotencyKey && item.idempotencyKey === input.idempotencyKey,
    );
    if (existing) {
      const current = await listTransactions({ goalId: input.goalId });
      const dto = current.items.find((item) => item.id === existing.id);
      if (dto) return { transaction: dto, duplicate: true };
    }
  }

  const goals = deriveGoals(snapshot);
  const goalDto = goals.find((item) => item.id === input.goalId);
  if (!goalDto) throw new Error("Meta não encontrada.");
  if (input.type === "withdrawal" && input.amount > goalDto.metrics.balance) {
    throw new Error("Saldo insuficiente para esta retirada.");
  }

  const signedAmount =
    input.type === "deposit"
      ? Math.abs(input.amount)
      : input.type === "withdrawal"
        ? -Math.abs(input.amount)
        : input.amount;

  const record: TransactionRecord = {
    id: uid(),
    goalId: input.goalId,
    type: input.type,
    amount: signedAmount,
    description: input.description,
    transactionDate: new Date(`${input.transactionDate}T12:00:00.000Z`).toISOString(),
    createdAt: nowIso(),
    idempotencyKey: input.idempotencyKey ?? null,
  };
  snapshot.transactions.push(record);
  snapshot.updatedAt = nowIso();
  await saveSnapshot(snapshot);
  const current = await listTransactions({ goalId: input.goalId });
  return {
    transaction: current.items.find((item) => item.id === record.id) as TransactionDTO,
    duplicate: false,
  };
});

export const deleteTransaction = locked(async function deleteTransaction(transactionId: string): Promise<boolean> {
  const snapshot = await loadSnapshot();
  const before = snapshot.transactions.length;
  snapshot.transactions = snapshot.transactions.filter((item) => item.id !== transactionId);
  if (snapshot.transactions.length === before) return false;
  snapshot.updatedAt = nowIso();
  await saveSnapshot(snapshot);
  return true;
});

export async function listPlans(): Promise<PlanRecord[]> {
  const snapshot = await loadSnapshot();
  const goals = deriveGoals(snapshot);
  const goalById = new Map(goals.map((goal) => [goal.id, goal]));
  return snapshot.plans
    .filter((plan) => plan.active === 1)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .map((plan) => ({
      id: plan.id,
      goalId: plan.goalId,
      goalName: goalById.get(plan.goalId)?.name ?? "Meta removida",
      planningMode: plan.planningMode,
      monthlyContribution: plan.monthlyContribution,
      weeklyContribution: plan.weeklyContribution,
      dailyContribution: plan.dailyContribution,
      allocationPct: plan.allocationPct,
      targetDate: plan.targetDate,
      createdAt: plan.createdAt,
    }));
}

export const upsertFinancialProfile = locked(async function upsertFinancialProfile(values: Omit<FinancialProfile, "updatedAt">): Promise<FinancialProfile> {
  const snapshot = await loadSnapshot();
  snapshot.financialProfile = { ...values, updatedAt: nowIso() };
  snapshot.updatedAt = snapshot.financialProfile.updatedAt;
  await saveSnapshot(snapshot);
  return snapshot.financialProfile;
});

export async function getFinancialProfile(): Promise<FinancialProfile> {
  return (await loadSnapshot()).financialProfile;
}

export async function getLocalProfile(): Promise<LocalProfile> {
  return (await loadSnapshot()).profile;
}

export const updateLocalProfile = locked(async function updateLocalProfile(values: Partial<LocalProfile>): Promise<LocalProfile> {
  const snapshot = await loadSnapshot();
  snapshot.profile = {
    ...snapshot.profile,
    ...values,
    updatedAt: nowIso(),
  };
  snapshot.updatedAt = snapshot.profile.updatedAt;
  await saveSnapshot(snapshot);
  return snapshot.profile;
});

type LedgerEntry = { date: Date; amount: number; goalId: string };

function ledgerEntries(snapshot: LocalSnapshot): LedgerEntry[] {
  const list: LedgerEntry[] = [];
  for (const goal of snapshot.goals) {
    if (goal.initialAmount > 0) {
      list.push({ date: new Date(goal.createdAt), amount: goal.initialAmount, goalId: goal.id });
    }
  }
  for (const transaction of snapshot.transactions) {
    list.push({ date: new Date(transaction.transactionDate), amount: transaction.amount, goalId: transaction.goalId });
  }
  return list.sort((a, b) => a.date.getTime() - b.date.getTime());
}

function netBetween(entries: LedgerEntry[], from: Date, to: Date) {
  return entries
    .filter((entry) => entry.date >= from && entry.date <= to)
    .reduce((acc, entry) => acc + entry.amount, 0);
}

function delta(current: number, previous: number, hasHistory: boolean): OverviewMetricDelta {
  if (!hasHistory) return null;
  if (previous === 0 && current === 0) return { pct: 0, direction: "flat" };
  if (previous === 0) return { pct: 100, direction: "up" };
  const pct = ((current - previous) / Math.abs(previous)) * 100;
  return {
    pct,
    direction: pct > 0.5 ? "up" : pct < -0.5 ? "down" : "flat",
  };
}

function savingsRate(income: number, saved: number) {
  if (income <= 0) return null;
  return (saved / income) * 100;
}

export async function getOverview(period: PeriodPreset): Promise<Overview> {
  const snapshot = await loadSnapshot();
  const goals = deriveGoals(snapshot);
  const profile = snapshot.financialProfile;
  const archived = new Set(snapshot.goals.filter((g) => g.status === "archived").map((g) => g.id));
  const entries = ledgerEntries(snapshot).filter((e) => !archived.has(e.goalId));
  const now = new Date();
  const { start, end } = periodRange(period, now);
  const prev = previousRange(period, now);

  const active = goals.filter((goal) => !["archived", "completed"].includes(goal.metrics.derivedStatus));
  const totalSaved = goals.filter((goal) => goal.metrics.derivedStatus !== "archived").reduce((acc, goal) => acc + goal.metrics.balance, 0);
  const currentNet = netBetween(entries, start, end);
  const previousNet = netBetween(entries, prev.start, prev.end);
  const hasPreviousHistory = entries.some((entry) => entry.date >= prev.start && entry.date <= prev.end);

  const monthsBack = period === "month" ? 6 : period === "quarter" ? 9 : period === "year" ? 12 : 24;
  const firstMonth = new Date(now.getFullYear(), now.getMonth() - (monthsBack - 1), 1);
  const evolution = Array.from({ length: monthsBack }, (_, index) => {
    const monthStart = new Date(firstMonth.getFullYear(), firstMonth.getMonth() + index, 1);
    const monthEnd = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0, 23, 59, 59, 999);
    const balance = entries.filter((entry) => entry.date <= monthEnd).reduce((acc, entry) => acc + entry.amount, 0);
    const contributed = netBetween(entries, monthStart, monthEnd);
    return {
      month: monthKey(monthStart),
      label: `${MONTH_LABELS[monthStart.getMonth()]}/${`${monthStart.getFullYear()}`.slice(2)}`,
      balance,
      contributed,
    };
  });

  const mainGoal =
    active.slice().sort((a, b) => a.priority - b.priority || b.metrics.progressRatio - a.metrics.progressRatio)[0] ??
    null;

  return {
    period,
    metrics: {
      totalSaved,
      totalSavedDelta: delta(totalSaved, totalSaved - currentNet, hasPreviousHistory),
      activeGoals: active.length,
      activeGoalsDelta: null,
      monthlySavings: currentNet,
      monthlySavingsDelta: delta(currentNet, previousNet, hasPreviousHistory),
      averageSavingsRate: savingsRate(profile.monthlyIncome, currentNet / monthsCovered(entries, start, now)),
      averageSavingsRateDelta: null,
      deposits: entries.filter((entry) => entry.date >= start && entry.date <= end && entry.amount > 0).reduce((acc, entry) => acc + entry.amount, 0),
      withdrawals: entries.filter((entry) => entry.date >= start && entry.date <= end && entry.amount < 0).reduce((acc, entry) => acc + Math.abs(entry.amount), 0),
      transactionsInPeriod: entries.filter((entry) => entry.date >= start && entry.date <= end).length,
      plannedMonthly: goals.reduce((acc, goal) => acc + (goal.plan?.monthlyContribution ?? 0), 0),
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
    recent: (await listTransactions({ page: 1, pageSize: 6 })).items.map((item) => ({
      id: item.id,
      goalId: item.goalId,
      goalName: item.goalName,
      type: item.type,
      amount: item.amount,
      description: item.description,
      transactionDate: item.transactionDate,
    })),
    goals,
    financialProfile: profile,
  };
}

export async function getReports(): Promise<Reports> {
  const snapshot = await loadSnapshot();
  const goals = deriveGoals(snapshot);
  const profile = snapshot.financialProfile;
  const entries = ledgerEntries(snapshot);
  const now = new Date();
  const monthsBack = 12;
  const firstMonth = new Date(now.getFullYear(), now.getMonth() - (monthsBack - 1), 1);
  const monthly = Array.from({ length: monthsBack }, (_, index) => {
    const monthStart = new Date(firstMonth.getFullYear(), firstMonth.getMonth() + index, 1);
    const monthEnd = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0, 23, 59, 59, 999);
    const inMonth = entries.filter((entry) => entry.date >= monthStart && entry.date <= monthEnd);
    return {
      month: monthKey(monthStart),
      label: `${MONTH_LABELS[monthStart.getMonth()]}/${`${monthStart.getFullYear()}`.slice(2)}`,
      contributed: inMonth.reduce((acc, entry) => acc + entry.amount, 0),
      balance: entries.filter((entry) => entry.date <= monthEnd).reduce((acc, entry) => acc + entry.amount, 0),
      deposits: inMonth.filter((entry) => entry.amount > 0).reduce((acc, entry) => acc + entry.amount, 0),
      withdrawals: inMonth.filter((entry) => entry.amount < 0).reduce((acc, entry) => acc + Math.abs(entry.amount), 0),
    };
  });

  const totalNet = entries.reduce((acc, entry) => acc + entry.amount, 0);
  const totalDeposits = entries.filter((entry) => entry.amount > 0).reduce((acc, entry) => acc + entry.amount, 0);
  const totalWithdrawals = entries.filter((entry) => entry.amount < 0).reduce((acc, entry) => acc + Math.abs(entry.amount), 0);
  const monthsWithActivity = monthly.filter((item) => item.contributed !== 0).length;

  const categoryMap = new Map<string, { count: number; balance: number; target: number }>();
  for (const goal of goals) {
    const current = categoryMap.get(goal.category) ?? { count: 0, balance: 0, target: 0 };
    current.count += 1;
    current.balance += goal.metrics.balance;
    current.target += goal.targetAmount;
    categoryMap.set(goal.category, current);
  }

  return {
    monthly,
    totals: {
      totalDeposits,
      totalWithdrawals,
      totalNet,
      totalSaved: goals.filter((goal) => goal.metrics.derivedStatus !== "archived").reduce((acc, goal) => acc + goal.metrics.balance, 0),
      completedGoals: goals.filter((goal) => goal.metrics.derivedStatus === "completed").length,
      activeGoals: goals.filter((goal) => ["in_progress", "at_risk", "not_started"].includes(goal.metrics.derivedStatus)).length,
      atRiskGoals: goals.filter((goal) => goal.metrics.derivedStatus === "at_risk").length,
      averageMonthlyContribution: monthsWithActivity > 0 ? Math.round(totalNet / monthsWithActivity) : null,
      savingsRate: monthsWithActivity > 0 ? savingsRate(profile.monthlyIncome, totalNet / monthsWithActivity) : null,
    },
    planComparison: goals
      .filter((goal) => goal.plan)
      .map((goal) => {
        const realizedTotal = entries.filter((entry) => entry.goalId === goal.id).reduce((acc, entry) => acc + entry.amount, 0);
        const plannedMonthly = goal.plan?.monthlyContribution ?? 0;
        const elapsed = Math.max(
          1,
          (now.getFullYear() - new Date(goal.plan!.createdAt).getFullYear()) * 12 +
            (now.getMonth() - new Date(goal.plan!.createdAt).getMonth()),
        );
        const plannedTotal = plannedMonthly * elapsed;
        return {
          goalId: goal.id,
          goalName: goal.name,
          plannedMonthly,
          realizedMonthly: Math.round(realizedTotal / elapsed),
          plannedTotal,
          realizedTotal,
          adherence: plannedTotal > 0 ? Math.min(200, (realizedTotal / plannedTotal) * 100) : null,
        };
      }),
    categoryBreakdown: [...categoryMap.entries()].map(([category, value]) => ({ category, ...value })),
    goalProgress: goals.map((goal) => ({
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

export async function exportBackupData(): Promise<LocalSnapshot> {
  return loadSnapshot();
}

export const importBackupData = locked(async function importBackupData(input: unknown): Promise<void> {
  const parsed = backupSchema.safeParse(input);
  if (!parsed.success) throw new Error("Backup inválido ou incompleto. Nada foi alterado.");
  const snapshot = normalizeSnapshot(parsed.data as unknown as LocalSnapshot);
  snapshot.updatedAt = nowIso();
  await saveSnapshot(snapshot);
});

export const savePlan = locked(async function savePlan(input: {
  goalId: string;
  planningMode: PlanningMode;
  monthlyContribution: number;
  weeklyContribution?: number;
  dailyContribution?: number;
  allocationPct?: number;
  targetDate?: string | null;
  reason?: string;
}): Promise<void> {
  const snapshot = await loadSnapshot();
  const now = nowIso();
  const existing = snapshot.plans
    .filter((plan) => plan.goalId === input.goalId && plan.active === 1)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())[0];
  const weekly = input.weeklyContribution ?? weeklyFromMonthly(input.monthlyContribution);
  const daily = input.dailyContribution ?? dailyFromMonthly(input.monthlyContribution);

  if (existing) {
    existing.planningMode = input.planningMode;
    existing.monthlyContribution = input.monthlyContribution;
    existing.weeklyContribution = weekly;
    existing.dailyContribution = daily;
    existing.allocationPct = input.allocationPct ?? existing.allocationPct;
    existing.targetDate = input.targetDate ?? null;
    existing.updatedAt = now;
    snapshot.planRevisions.push({
      id: uid(),
      planId: existing.id,
      monthlyContribution: input.monthlyContribution,
      targetDate: input.targetDate ?? null,
      reason: input.reason ?? "Revisão manual do plano",
      createdAt: now,
    });
  } else {
    const planId = uid();
    snapshot.plans.push({
      id: planId,
      goalId: input.goalId,
      planningMode: input.planningMode,
      monthlyContribution: input.monthlyContribution,
      weeklyContribution: weekly,
      dailyContribution: daily,
      allocationPct: input.allocationPct ?? 0,
      targetDate: input.targetDate ?? null,
      active: 1,
      createdAt: now,
      updatedAt: now,
    });
    snapshot.planRevisions.push({
      id: uid(),
      planId,
      monthlyContribution: input.monthlyContribution,
      targetDate: input.targetDate ?? null,
      reason: input.reason ?? "Criação do plano",
      createdAt: now,
    });
  }
  snapshot.updatedAt = now;
  await saveSnapshot(snapshot);
});

export async function calculatePlan(
  payload: PlanPayload,
  persist: boolean,
): Promise<{ plan: PlanEngineResult; persisted: boolean }> {
  const snapshot = await loadSnapshot();
  const goals = deriveGoals(snapshot);
  const goal = goals.find((item) => item.id === payload.goalId);
  if (!goal) throw new Error("Meta não encontrada.");

  const targetAmount = payload.targetAmount ?? goal.targetAmount;
  const currentAmount = payload.currentAmount ?? goal.metrics.balance;
  const targetDate = payload.targetDate ? new Date(`${payload.targetDate}T12:00:00.000Z`) : goal.targetDate ? new Date(goal.targetDate) : null;
  const profile = snapshot.financialProfile;
  const asOf = new Date();
  const horizon = Math.min(60, Math.max(6, payload.horizon ?? 24));

  let plan: PlanEngineResult;
  switch (payload.planningMode) {
    case "income_based": {
      const result = planFromIncome({
        monthlyIncome: profile.monthlyIncome,
        fixedExpenses: profile.fixedExpenses,
        variableExpenses: profile.variableExpenses,
        otherObligations: profile.otherObligations,
        accumulatedCapital: currentAmount,
        targetAmount,
        targetDate,
        allocationPct: payload.allocationPct ?? profile.savingsAllocationPct,
        asOf,
      });
      if (!result.ok) throw new Error(result.message);
      plan = buildPlanResult({
        mode: "income_based",
        headline: "Contribuição sugerida por capacidade de renda",
        monthly: result.value.suggestedMonthly,
        requiredMonthly: result.value.requiredMonthly,
        availability: result.value.availability,
        savingsCapacity: result.value.savingsCapacity,
        targetAmount,
        currentAmount,
        completionDate: result.value.forecast.completionDate?.toISOString() ?? null,
        months: result.value.forecast.months,
        feasible: result.value.feasible,
        gap: result.value.gap,
        requiredAllocationPct: result.value.requiredAllocationPct,
        advice: result.value.advice,
        detail: {
          rendaLiquida: profile.monthlyIncome,
          despesasTotais: result.value.totalExpenses,
          disponibilidade: result.value.availability,
          alocacaoPercentual: result.value.allocationPct,
          taxaEconomia: result.value.savingsRate,
        },
        startDate: asOf,
        horizon,
      });
      break;
    }
    case "fixed_contribution": {
      const result = planFromFixedContribution({
        targetAmount,
        currentAmount,
        monthlyContribution: payload.monthlyContribution ?? 0,
        asOf,
      });
      if (!result.ok) throw new Error(result.message);
      plan = buildPlanResult({
        mode: "fixed_contribution",
        headline: "Contribuição fixa definida por você",
        monthly: result.value.monthlyContribution,
        requiredMonthly: null,
        availability: null,
        savingsCapacity: null,
        targetAmount,
        currentAmount,
        completionDate: result.value.completionDate?.toISOString() ?? null,
        months: result.value.months,
        feasible: true,
        gap: null,
        requiredAllocationPct: null,
        advice: "Aporte constante: o prazo se ajusta ao valor definido.",
        detail: {
          mesesNecessarios: result.value.months,
          equivalenteSemanal: result.value.weeklyContribution,
          equivalenteDiario: result.value.dailyContribution,
        },
        startDate: asOf,
        horizon,
      });
      break;
    }
    case "deadline_based": {
      if (!targetDate) throw new Error("Informe um prazo alvo para calcular a contribuição necessária.");
      const capacity =
        profile.monthlyIncome > 0
          ? Math.max(0, profile.monthlyIncome - profile.fixedExpenses - profile.variableExpenses - profile.otherObligations)
          : null;
      const result = planFromDeadline({
        targetAmount,
        currentAmount,
        deadline: targetDate,
        asOf,
        capacityLimit: capacity,
      });
      if (!result.ok) throw new Error(result.message);
      plan = buildPlanResult({
        mode: "deadline_based",
        headline: "Contribuição necessária para o prazo",
        monthly: result.value.requiredMonthly,
        requiredMonthly: result.value.requiredMonthly,
        availability: capacity,
        savingsCapacity: capacity,
        targetAmount,
        currentAmount,
        completionDate: result.value.completionDate.toISOString(),
        months: result.value.months,
        feasible: result.value.feasible,
        gap: capacity !== null && !result.value.feasible ? result.value.requiredMonthly - capacity : 0,
        requiredAllocationPct: capacity && capacity > 0 ? (result.value.requiredMonthly / capacity) * 100 : null,
        advice: result.value.feasible
          ? "A contribuição calculada cabe na disponibilidade financeira informada."
          : "A contribuição necessária excede a disponibilidade atual. Amplie o prazo ou reduza o valor da meta.",
        detail: {
          mesesRestantes: result.value.months,
          aporteParcialPrimeiroMes: result.value.partialFirstMonth,
          prazoFinal: result.value.completionDate.toISOString(),
        },
        startDate: asOf,
        horizon,
      });
      break;
    }
    case "adaptive": {
      const result = planAdaptive({
        targetAmount,
        currentAmount,
        plannedMonthly: goal.plan?.monthlyContribution ?? 0,
        plannedStartDate: goal.plan ? new Date(goal.plan.createdAt) : asOf,
        targetDate,
        asOf,
        planStartCapital: goal.initialAmount,
      });
      if (!result.ok) throw new Error(result.message);
      plan = buildPlanResult({
        mode: "adaptive",
        headline: "Replanejamento com base no realizado",
        monthly: result.value.revisedMonthly,
        requiredMonthly: result.value.remainingMonths ? result.value.revisedMonthly : null,
        availability: null,
        savingsCapacity: null,
        targetAmount,
        currentAmount,
        completionDate: result.value.completionDate?.toISOString() ?? null,
        months: result.value.completionDate ? monthsBetweenDates(asOf, result.value.completionDate) : null,
        feasible: result.value.onTrack,
        gap: result.value.revisedMonthly - (goal.plan?.monthlyContribution ?? 0),
        requiredAllocationPct: null,
        advice: result.value.note,
        detail: {
          mesesDecorridos: result.value.executedMonths,
          planejadoAcumulado: result.value.plannedToDate,
          realizadoAcumulado: result.value.actualToDate,
          desvioPercentual: result.value.variancePct,
          contribuicaoAnterior: result.value.previousMonthly,
        },
        startDate: asOf,
        horizon,
        variance: result.value.variance,
        variancePct: result.value.variancePct,
      });
      break;
    }
  }

  if (persist) {
    await savePlan({
      goalId: payload.goalId,
      planningMode: payload.planningMode,
      monthlyContribution: plan.monthly,
      weeklyContribution: plan.weekly,
      dailyContribution: plan.daily,
      allocationPct: payload.allocationPct,
      targetDate: payload.targetDate ?? null,
      reason: payload.reason ?? `Plano ${payload.planningMode} aplicado`,
    });
  }

  return { plan, persisted: persist };
}

function buildPlanResult(input: {
  mode: string;
  headline: string;
  monthly: number;
  requiredMonthly: number | null;
  availability: number | null;
  savingsCapacity: number | null;
  targetAmount: number;
  currentAmount: number;
  completionDate: string | null;
  months: number | null;
  feasible: boolean;
  gap: number | null;
  requiredAllocationPct: number | null;
  advice: string;
  detail: Record<string, string | number | null>;
  startDate: Date;
  horizon: number;
  variance?: number | null;
  variancePct?: number | null;
}): PlanEngineResult {
  const projection: { monthIndex: number; date: string; balance: number }[] = [];
  let balance = input.currentAmount;
  projection.push({ monthIndex: 0, date: input.startDate.toISOString(), balance });
  for (let index = 1; index <= input.horizon; index += 1) {
    if (balance < input.targetAmount) balance += input.monthly;
    const pointDate = new Date(input.startDate);
    pointDate.setMonth(pointDate.getMonth() + index);
    projection.push({ monthIndex: index, date: pointDate.toISOString(), balance });
  }
  return {
    mode: input.mode,
    headline: input.headline,
    monthly: input.monthly,
    weekly: weeklyFromMonthly(input.monthly),
    daily: dailyFromMonthly(input.monthly),
    requiredMonthly: input.requiredMonthly,
    availability: input.availability,
    savingsCapacity: input.savingsCapacity,
    remaining: input.targetAmount - input.currentAmount,
    months: input.months,
    completionDate: input.completionDate,
    feasible: input.feasible,
    gap: input.gap,
    requiredAllocationPct: input.requiredAllocationPct,
    advice: input.advice,
    variance: input.variance ?? null,
    variancePct: input.variancePct ?? null,
    projection,
    detail: input.detail,
  };
}
