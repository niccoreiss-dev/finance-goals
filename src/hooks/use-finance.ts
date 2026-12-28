"use client";

import { useMutation, useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";

import { apiFetch } from "@/lib/api-client";
import type { Goal } from "@/services/goals";
import type { TransactionListResult, TransactionDTO } from "@/services/transactions";
import type { FinancialProfile, Overview, PeriodPreset, Reports } from "@/services/analytics";
import type { PlanRecord } from "@/services/analytics";

export const keys = {
  overview: (period: PeriodPreset) => ["overview", period] as const,
  goals: ["goals"] as const,
  goal: (id: string) => ["goal", id] as const,
  transactions: (filters: Record<string, unknown>) => ["transactions", filters] as const,
  plans: ["plans"] as const,
  reports: ["reports"] as const,
  financialProfile: ["financial-profile"] as const,
};

export function useOverview(period: PeriodPreset) {
  return useQuery({
    queryKey: keys.overview(period),
    queryFn: () => apiFetch<Overview>(`/api/overview?period=${period}`),
  });
}

export function useGoals() {
  return useQuery({
    queryKey: keys.goals,
    queryFn: () => apiFetch<{ items: Goal[] }>("/api/goals").then((data) => data.items),
  });
}

export function useGoal(id: string) {
  return useQuery({
    queryKey: keys.goal(id),
    queryFn: () => apiFetch<{ goal: Goal }>(`/api/goals/${id}`).then((data) => data.goal),
  });
}

export function useTransactions(filters: Record<string, unknown>) {
  return useQuery({
    queryKey: keys.transactions(filters),
    queryFn: () => {
      const params = new URLSearchParams();
      for (const [key, value] of Object.entries(filters)) {
        if (value === undefined || value === null || value === "" || value === "all") continue;
        params.set(key, String(value));
      }
      return apiFetch<TransactionListResult>(`/api/transactions?${params.toString()}`);
    },
  });
}

export function usePlans() {
  return useQuery({
    queryKey: keys.plans,
    queryFn: () => apiFetch<{ items: PlanRecord[] }>("/api/plans").then((data) => data.items),
  });
}

export function useReports() {
  return useQuery({
    queryKey: keys.reports,
    queryFn: () => apiFetch<Reports>("/api/reports"),
  });
}

export function useFinancialProfile() {
  return useQuery({
    queryKey: keys.financialProfile,
    queryFn: () => apiFetch<{ profile: FinancialProfile }>("/api/financial-profile").then((d) => d.profile),
  });
}

export function useInvalidateFinance() {
  const client = useQueryClient();
  return (keysToInvalidate: QueryKey[] = []) => {
    void client.invalidateQueries({ queryKey: ["overview"] });
    void client.invalidateQueries({ queryKey: keys.goals });
    void client.invalidateQueries({ queryKey: ["goal"] });
    void client.invalidateQueries({ queryKey: keys.reports });
    void client.invalidateQueries({ queryKey: keys.plans });
    for (const key of keysToInvalidate) {
      void client.invalidateQueries({ queryKey: key });
    }
  };
}

/* ------------------------------- mutations -------------------------------- */

export type GoalPayload = {
  name: string;
  description?: string | null;
  targetAmount: number;
  initialAmount: number;
  category: string;
  priority: number;
  targetDate?: string | null;
};

export function useCreateGoal() {
  const invalidate = useInvalidateFinance();
  return useMutation({
    mutationFn: (input: GoalPayload & { monthlyContribution?: number }) => {
      const { monthlyContribution, ...body } = input;
      const query = monthlyContribution ? `?monthlyContribution=${monthlyContribution}` : "";
      return apiFetch<{ goal: Goal }>(`/api/goals${query}`, { method: "POST", json: body });
    },
    onSuccess: () => invalidate([["transactions"]]),
  });
}

export function useUpdateGoal() {
  const invalidate = useInvalidateFinance();
  return useMutation({
    mutationFn: ({ id, ...body }: Partial<GoalPayload> & { id: string; status?: string }) =>
      apiFetch<{ goal: Goal }>(`/api/goals/${id}`, { method: "PATCH", json: body }),
    onSuccess: () => invalidate([["transactions"]]),
  });
}

export function useDeleteGoal() {
  const invalidate = useInvalidateFinance();
  return useMutation({
    mutationFn: (id: string) => apiFetch<{ ok: boolean }>(`/api/goals/${id}`, { method: "DELETE" }),
    onSuccess: () => invalidate([["transactions"]]),
  });
}

export type TransactionPayload = {
  goalId: string;
  type: "deposit" | "withdrawal" | "adjustment";
  amount: number;
  description: string;
  transactionDate: string;
  idempotencyKey?: string;
};

export function useCreateTransaction() {
  const invalidate = useInvalidateFinance();
  return useMutation({
    mutationFn: (input: TransactionPayload & { replanMonthly?: number }) => {
      const { replanMonthly, ...body } = input;
      const params = new URLSearchParams();
      if (replanMonthly && replanMonthly > 0) {
        params.set("adaptive", "1");
        params.set("replanMonthly", String(replanMonthly));
      }
      const suffix = params.toString() ? `?${params.toString()}` : "";
      return apiFetch<{ transaction: TransactionDTO; duplicate: boolean }>(
        `/api/transactions${suffix}`,
        { method: "POST", json: body },
      );
    },
    onSuccess: () => invalidate([["transactions"]]),
  });
}

export function useDeleteTransaction() {
  const invalidate = useInvalidateFinance();
  return useMutation({
    mutationFn: (id: string) => apiFetch<{ ok: boolean }>(`/api/transactions/${id}`, { method: "DELETE" }),
    onSuccess: () => invalidate([["transactions"]]),
  });
}

export type PlanPayload = {
  goalId: string;
  planningMode: "income_based" | "fixed_contribution" | "deadline_based" | "adaptive";
  monthlyContribution?: number;
  allocationPct?: number;
  targetDate?: string | null;
  reason?: string;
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

export function usePlanner(persist: boolean) {
  return useMutation({
    mutationFn: (input: PlanPayload & { targetAmount?: number; currentAmount?: number; horizon?: number }) => {
      const params = new URLSearchParams({ persist: persist ? "1" : "0" });
      if (input.targetAmount) params.set("targetAmount", String(input.targetAmount));
      if (input.currentAmount !== undefined) params.set("currentAmount", String(input.currentAmount));
      if (input.horizon) params.set("horizon", String(input.horizon));
      return apiFetch<{ plan: PlanEngineResult; persisted: boolean }>(`/api/plans?${params}`, {
        method: "POST",
        json: input,
      });
    },
  });
}

export function useSaveFinancialProfile() {
  const invalidate = useInvalidateFinance();
  return useMutation({
    mutationFn: (body: Omit<FinancialProfile, "updatedAt">) =>
      apiFetch<{ profile: FinancialProfile }>("/api/financial-profile", { method: "PUT", json: body }),
    onSuccess: () => invalidate(),
  });
}

export function useUpdateProfile() {
  return useMutation({
    mutationFn: (body: {
      fullName: string;
      avatarUrl?: string;
      preferredCurrency: string;
      theme: string;
    }) => apiFetch("/api/profile", { method: "PATCH", json: body }),
  });
}
