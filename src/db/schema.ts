import {
  bigint,
  index,
  integer,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * Monetary values are stored as **integer cents** (BRL minor units) to
 * guarantee exact decimal arithmetic. No floating point money anywhere.
 */

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [uniqueIndex("users_email_unique").on(table.email)],
);

export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(), // opaque 256-bit token
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("sessions_user_idx").on(table.userId)],
);

export const passwordResetTokens = pgTable(
  "password_reset_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("password_reset_token_hash_unique").on(table.tokenHash),
    index("password_reset_user_idx").on(table.userId),
  ],
);

export const profiles = pgTable(
  "profiles",
  {
    id: uuid("id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    fullName: text("full_name").notNull(),
    email: text("email").notNull(),
    avatarUrl: text("avatar_url"),
    preferredCurrency: text("preferred_currency").notNull().default("BRL"),
    theme: text("theme").notNull().default("dark"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("profiles_email_idx").on(table.email)],
);

export const financialProfiles = pgTable(
  "financial_profiles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    monthlyIncome: bigint("monthly_income", { mode: "number" })
      .notNull()
      .default(0),
    fixedExpenses: bigint("fixed_expenses", { mode: "number" })
      .notNull()
      .default(0),
    variableExpenses: bigint("variable_expenses", { mode: "number" })
      .notNull()
      .default(0),
    otherObligations: bigint("other_obligations", { mode: "number" })
      .notNull()
      .default(0),
    savingsAllocationPct: smallint("savings_allocation_pct")
      .notNull()
      .default(30),
    monthlySavings: bigint("monthly_savings", { mode: "number" })
      .notNull()
      .default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [uniqueIndex("financial_profiles_user_unique").on(table.userId)],
);

export const goals = pgTable(
  "goals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    targetAmount: bigint("target_amount", { mode: "number" }).notNull(),
    initialAmount: bigint("initial_amount", { mode: "number" })
      .notNull()
      .default(0),
    category: text("category").notNull().default("personal"),
    priority: smallint("priority").notNull().default(2),
    targetDate: timestamp("target_date", { withTimezone: true }),
    status: text("status").notNull().default("in_progress"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("goals_user_idx").on(table.userId),
    index("goals_user_status_idx").on(table.userId, table.status),
    index("goals_priority_idx").on(table.userId, table.priority),
  ],
);

export const transactions = pgTable(
  "transactions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    goalId: uuid("goal_id")
      .notNull()
      .references(() => goals.id, { onDelete: "cascade" }),
    /** deposit | withdrawal | adjustment — amount is signed cents */
    type: text("type").notNull(),
    amount: bigint("amount", { mode: "number" }).notNull(),
    description: text("description").notNull(),
    transactionDate: timestamp("transaction_date", { withTimezone: true })
      .notNull()
      .defaultNow(),
    idempotencyKey: text("idempotency_key"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("transactions_user_date_idx").on(table.userId, table.transactionDate),
    index("transactions_goal_idx").on(table.goalId),
    uniqueIndex("transactions_idempotency_unique").on(
      table.userId,
      table.idempotencyKey,
    ),
  ],
);

export const savingsPlans = pgTable(
  "savings_plans",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    goalId: uuid("goal_id")
      .notNull()
      .references(() => goals.id, { onDelete: "cascade" }),
    /** income_based | fixed_contribution | deadline_based | adaptive */
    planningMode: text("planning_mode").notNull(),
    monthlyContribution: bigint("monthly_contribution", { mode: "number" })
      .notNull()
      .default(0),
    weeklyContribution: bigint("weekly_contribution", { mode: "number" })
      .notNull()
      .default(0),
    dailyContribution: bigint("daily_contribution", { mode: "number" })
      .notNull()
      .default(0),
    allocationPct: smallint("allocation_pct").notNull().default(0),
    targetDate: timestamp("target_date", { withTimezone: true }),
    active: integer("active").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("savings_plans_user_idx").on(table.userId),
    index("savings_plans_goal_idx").on(table.goalId, table.active),
  ],
);

/** Immutable audit trail of every plan recalculation (adaptive planning). */
export const savingsPlanRevisions = pgTable(
  "savings_plan_revisions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    planId: uuid("plan_id")
      .notNull()
      .references(() => savingsPlans.id, { onDelete: "cascade" }),
    monthlyContribution: bigint("monthly_contribution", { mode: "number" })
      .notNull(),
    targetDate: timestamp("target_date", { withTimezone: true }),
    reason: text("reason").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("savings_plan_revisions_plan_idx").on(table.planId)],
);

export type UserRow = typeof users.$inferSelect;
export type ProfileRow = typeof profiles.$inferSelect;
export type FinancialProfileRow = typeof financialProfiles.$inferSelect;
export type GoalRow = typeof goals.$inferSelect;
export type TransactionRow = typeof transactions.$inferSelect;
export type SavingsPlanRow = typeof savingsPlans.$inferSelect;
export type SavingsPlanRevisionRow = typeof savingsPlanRevisions.$inferSelect;
