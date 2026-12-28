import { and, desc, eq, gte, ilike, lte, sql } from "drizzle-orm";

import { db } from "@/db";
import { goals, transactions } from "@/db/schema";
import { syncGoalStatus } from "@/services/goals";
import type { Cents } from "@/lib/money";

export type TransactionDTO = {
  id: string;
  goalId: string;
  goalName: string;
  goalCategory: string;
  type: "deposit" | "withdrawal" | "adjustment";
  amount: Cents; // signed
  description: string;
  transactionDate: string;
  createdAt: string;
};

export type TransactionListResult = {
  items: TransactionDTO[];
  total: number;
  page: number;
  pageSize: number;
  summary: { deposits: Cents; withdrawals: Cents; net: Cents; count: number };
};

export type TransactionFilters = {
  goalId?: string;
  category?: string;
  type?: string;
  search?: string;
  from?: Date;
  to?: Date;
  page?: number;
  pageSize?: number;
};

export async function listTransactions(
  userId: string,
  filters: TransactionFilters = {},
): Promise<TransactionListResult> {
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(100, Math.max(5, filters.pageSize ?? 10));
  const conditions = [eq(transactions.userId, userId)];

  if (filters.goalId && filters.goalId !== "all") {
    conditions.push(eq(transactions.goalId, filters.goalId));
  }
  if (filters.type && filters.type !== "all") {
    conditions.push(eq(transactions.type, filters.type));
  }
  if (filters.category && filters.category !== "all") {
    conditions.push(eq(goals.category, filters.category));
  }
  if (filters.search) {
    conditions.push(ilike(transactions.description, `%${filters.search}%`));
  }
  if (filters.from) conditions.push(gte(transactions.transactionDate, filters.from));
  if (filters.to) {
    const endOfDay = new Date(filters.to);
    endOfDay.setHours(23, 59, 59, 999);
    conditions.push(lte(transactions.transactionDate, endOfDay));
  }

  const where = and(...conditions);

  const [countRows, summaryRows] = await Promise.all([
    db
      .select({ count: sql<string>`count(*)` })
      .from(transactions)
      .innerJoin(goals, eq(goals.id, transactions.goalId))
      .where(where),
    db
      .select({
        deposits: sql<string>`coalesce(sum(case when ${transactions.type} = 'deposit' then ${transactions.amount} else 0 end), 0)`,
        withdrawals: sql<string>`coalesce(sum(case when ${transactions.type} = 'withdrawal' then -${transactions.amount} else 0 end), 0)`,
        net: sql<string>`coalesce(sum(${transactions.amount}), 0)`,
      })
      .from(transactions)
      .innerJoin(goals, eq(goals.id, transactions.goalId))
      .where(where),
  ]);

  const total = Number(countRows[0]?.count ?? 0);

  const rows = await db
    .select({
      id: transactions.id,
      goalId: transactions.goalId,
      goalName: goals.name,
      goalCategory: goals.category,
      type: transactions.type,
      amount: transactions.amount,
      description: transactions.description,
      transactionDate: transactions.transactionDate,
      createdAt: transactions.createdAt,
    })
    .from(transactions)
    .innerJoin(goals, eq(goals.id, transactions.goalId))
    .where(where)
    .orderBy(desc(transactions.transactionDate), desc(transactions.createdAt))
    .limit(pageSize)
    .offset((page - 1) * pageSize);

  return {
    items: rows.map((row) => ({
      ...row,
      type: row.type as TransactionDTO["type"],
      amount: Number(row.amount),
      transactionDate: row.transactionDate.toISOString(),
      createdAt: row.createdAt.toISOString(),
    })),
    total,
    page,
    pageSize,
    summary: {
      deposits: Number(summaryRows[0]?.deposits ?? 0),
      withdrawals: Number(summaryRows[0]?.withdrawals ?? 0),
      net: Number(summaryRows[0]?.net ?? 0),
      count: total,
    },
  };
}

export type CreateTransactionInput = {
  userId: string;
  goalId: string;
  type: "deposit" | "withdrawal" | "adjustment";
  amount: Cents; // positive
  description: string;
  transactionDate: string; // yyyy-mm-dd
  idempotencyKey?: string;
};

export type CreateTransactionResult =
  | { ok: true; transaction: TransactionDTO; duplicate: boolean }
  | { ok: false; code: "GOAL_NOT_FOUND" | "INSUFFICIENT_BALANCE" | "DUPLICATE" };

export async function createTransaction(
  input: CreateTransactionInput,
): Promise<CreateTransactionResult> {
  const goalRows = await db
    .select()
    .from(goals)
    .where(and(eq(goals.id, input.goalId), eq(goals.userId, input.userId)))
    .limit(1);
  const goal = goalRows[0];
  if (!goal) return { ok: false, code: "GOAL_NOT_FOUND" };

  if (input.idempotencyKey) {
    const existing = await db
      .select({ id: transactions.id })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, input.userId),
          eq(transactions.idempotencyKey, input.idempotencyKey),
        ),
      )
      .limit(1);
    if (existing[0]) {
      const rows = await db
        .select({
          id: transactions.id,
          goalId: transactions.goalId,
          goalName: goals.name,
          goalCategory: goals.category,
          type: transactions.type,
          amount: transactions.amount,
          description: transactions.description,
          transactionDate: transactions.transactionDate,
          createdAt: transactions.createdAt,
        })
        .from(transactions)
        .innerJoin(goals, eq(goals.id, transactions.goalId))
        .where(eq(transactions.id, existing[0].id))
        .limit(1);
      const row = rows[0];
      if (row) {
        return {
          ok: true,
          duplicate: true,
          transaction: {
            ...row,
            type: row.type as TransactionDTO["type"],
            amount: Number(row.amount),
            transactionDate: row.transactionDate.toISOString(),
            createdAt: row.createdAt.toISOString(),
          },
        };
      }
    }
  }

  const signedAmount = signed(input.type, input.amount);

  if (input.type === "withdrawal") {
    const current = await currentBalance(input.goalId);
    if (input.amount > current) {
      return { ok: false, code: "INSUFFICIENT_BALANCE" };
    }
  }

  const date = new Date(`${input.transactionDate}T12:00:00.000Z`);

  const inserted = await db
    .insert(transactions)
    .values({
      userId: input.userId,
      goalId: input.goalId,
      type: input.type,
      amount: signedAmount,
      description: input.description,
      transactionDate: date,
      idempotencyKey: input.idempotencyKey ?? null,
    })
    .returning();

  await syncGoalStatus(input.goalId);

  const row = inserted[0];
  return {
    ok: true,
    duplicate: false,
    transaction: {
      id: row.id,
      goalId: row.goalId,
      goalName: goal.name,
      goalCategory: goal.category,
      type: row.type as TransactionDTO["type"],
      amount: Number(row.amount),
      description: row.description,
      transactionDate: row.transactionDate.toISOString(),
      createdAt: row.createdAt.toISOString(),
    },
  };
}

export async function deleteTransaction(
  userId: string,
  transactionId: string,
): Promise<boolean> {
  const rows = await db
    .select({ id: transactions.id, goalId: transactions.goalId })
    .from(transactions)
    .where(and(eq(transactions.id, transactionId), eq(transactions.userId, userId)))
    .limit(1);
  const row = rows[0];
  if (!row) return false;
  await db.delete(transactions).where(eq(transactions.id, transactionId));
  await syncGoalStatus(row.goalId);
  return true;
}

export async function currentBalance(goalId: string): Promise<Cents> {
  const rows = await db
    .select({
      initial: goals.initialAmount,
      net: sql<string>`coalesce((select sum(${transactions.amount}) from ${transactions} where ${transactions.goalId} = ${goalId}), 0)`,
    })
    .from(goals)
    .where(eq(goals.id, goalId))
    .limit(1);
  const row = rows[0];
  if (!row) return 0;
  return Number(row.initial) + Number(row.net);
}

function signed(type: CreateTransactionInput["type"], amount: Cents): Cents {
  switch (type) {
    case "deposit":
      return Math.abs(amount);
    case "withdrawal":
      return -Math.abs(amount);
    case "adjustment":
      return amount; // adjustment carries the sign provided by the caller
  }
}
