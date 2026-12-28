import { z } from "zod";

import { parseCurrencyToCents } from "@/lib/money";

export const GOAL_CATEGORIES = [
  "emergency_reserve",
  "technology",
  "travel",
  "vehicle",
  "education",
  "real_estate",
  "personal",
  "custom",
] as const;

export const GOAL_CATEGORY_LABELS: Record<(typeof GOAL_CATEGORIES)[number], string> = {
  emergency_reserve: "Reserva de emergência",
  technology: "Tecnologia",
  travel: "Viagem",
  vehicle: "Veículo",
  education: "Educação",
  real_estate: "Imóvel",
  personal: "Pessoal",
  custom: "Personalizada",
};

export const GOAL_STATUS_LABELS: Record<string, string> = {
  not_started: "Não iniciada",
  in_progress: "Em andamento",
  at_risk: "Em risco",
  completed: "Concluída",
  archived: "Arquivada",
};

export const PLANNING_MODE_LABELS: Record<string, string> = {
  income_based: "Baseada em renda",
  fixed_contribution: "Contribuição fixa",
  deadline_based: "Baseada em prazo",
  adaptive: "Adaptativa",
};

export const TRANSACTION_TYPE_LABELS: Record<string, string> = {
  deposit: "Depósito",
  withdrawal: "Retirada",
  adjustment: "Ajuste",
};

const cents = (message = "Valor inválido") =>
  z
    .union([z.string(), z.number()])
    .transform((value, ctx) => {
      const parsed = parseCurrencyToCents(value as string | number);
      if (parsed === null || Number.isNaN(parsed)) {
        ctx.addIssue({ code: "custom", message });
        return z.NEVER;
      }
      return parsed;
    });

export const signupSchema = z.object({
  fullName: z.string().trim().min(2, "Informe seu nome completo").max(120),
  email: z.string().trim().toLowerCase().email("E-mail inválido"),
  password: z
    .string()
    .min(8, "A senha precisa ter no mínimo 8 caracteres")
    .max(200, "Senha muito longa"),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("E-mail inválido"),
  password: z.string().min(1, "Informe sua senha"),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email("E-mail inválido"),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10, "Token inválido"),
  password: z.string().min(8, "A senha precisa ter no mínimo 8 caracteres"),
});

export const goalCreateSchema = z.object({
  name: z.string().trim().min(2, "Informe um nome para a meta").max(120),
  description: z.string().trim().max(500).optional().nullable(),
  targetAmount: cents("Informe um valor objetivo válido").refine(
    (value) => value > 0,
    "O valor objetivo precisa ser maior que zero",
  ),
  initialAmount: cents().refine((value) => value >= 0, "Valor inicial inválido").default(0),
  category: z.enum(GOAL_CATEGORIES).default("personal"),
  priority: z.coerce.number().int().min(1).max(3).default(2),
  targetDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida")
    .optional()
    .nullable(),
});

export const goalUpdateSchema = goalCreateSchema.partial().extend({
  status: z.enum(["not_started", "in_progress", "completed", "archived"]).optional(),
  priority: z.coerce.number().int().min(1).max(3).optional(),
});

export const transactionSchema = z.object({
  goalId: z.string().uuid("Selecione uma meta"),
  type: z.enum(["deposit", "withdrawal", "adjustment"]),
  amount: cents("Informe um valor válido").refine(
    (value) => value > 0,
    "O valor precisa ser maior que zero",
  ),
  description: z.string().trim().min(2, "Descreva a movimentação").max(200),
  transactionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida"),
  idempotencyKey: z.string().min(8).max(64).optional(),
});

export const financialProfileSchema = z.object({
  monthlyIncome: cents().refine((v) => v >= 0, "Valor inválido").default(0),
  fixedExpenses: cents().refine((v) => v >= 0, "Valor inválido").default(0),
  variableExpenses: cents().refine((v) => v >= 0, "Valor inválido").default(0),
  otherObligations: cents().refine((v) => v >= 0, "Valor inválido").default(0),
  savingsAllocationPct: z.coerce.number().int().min(0).max(100).default(30),
  monthlySavings: cents().refine((v) => v >= 0, "Valor inválido").default(0),
});

export const savingsPlanSchema = z.object({
  goalId: z.string().uuid("Selecione uma meta"),
  planningMode: z.enum(["income_based", "fixed_contribution", "deadline_based", "adaptive"]),
  monthlyContribution: cents().refine((v) => v >= 0, "Valor inválido").default(0),
  weeklyContribution: cents().refine((v) => v >= 0, "Valor inválido").default(0),
  dailyContribution: cents().refine((v) => v >= 0, "Valor inválido").default(0),
  allocationPct: z.coerce.number().int().min(0).max(100).default(0),
  targetDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida")
    .optional()
    .nullable(),
  reason: z.string().trim().max(200).optional(),
});

export const profileSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  avatarUrl: z.string().trim().url("URL inválida").optional().nullable().or(z.literal("")),
  preferredCurrency: z.enum(["BRL", "USD", "EUR"]).default("BRL"),
  theme: z.enum(["dark", "light"]).default("dark"),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type GoalCreateInput = z.infer<typeof goalCreateSchema>;
export type GoalUpdateInput = z.infer<typeof goalUpdateSchema>;
export type TransactionInput = z.infer<typeof transactionSchema>;
export type FinancialProfileInput = z.infer<typeof financialProfileSchema>;
export type SavingsPlanInput = z.infer<typeof savingsPlanSchema>;
