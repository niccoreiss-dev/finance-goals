"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryKey,
} from "@tanstack/react-query";

import {
  calculatePlan,
  createGoal,
  createTransaction,
  deleteGoal,
  deleteTransaction,
  exportBackupData,
  getFinancialProfile,
  getGoal,
  getLocalProfile,
  getOverview,
  getReports,
  getStorageMode,
  importBackupData,
  listGoals,
  listPlans,
  listTransactions,
  savePlan,
  updateGoal,
  updateLocalProfile,
  upsertFinancialProfile,
  type FinancialProfile,
  type Goal,
  type GoalPayload,
  type GoalUpdatePayload,
  type LocalProfile,
  type PeriodPreset,
  type PlanEngineResult,
  type PlanPayload,
  type PlanRecord,
  type Reports,
  type TransactionDTO,
  type TransactionListResult,
  type TransactionPayload,
} from "@/lib/local/finance-state";

export const keys = {
  overview: (period: PeriodPreset) => ["overview", period] as const,
  goals: ["goals"] as const,
  goal: (id: string) => ["goal", id] as const,
  transactions: (filters: Record<string, unknown>) => ["transactions", filters] as const,
  plans: ["plans"] as const,
  reports: ["reports"] as const,
  financialProfile: ["financial-profile"] as const,
  profile: ["profile"] as const,
  storageMode: ["storage-mode"] as const,
};

export function useOverview(period: PeriodPreset) {
  return useQuery({
    queryKey: keys.overview(period),
    queryFn: () => getOverview(period),
  });
}

export function useGoals() {
  return useQuery({
    queryKey: keys.goals,
    queryFn: () => listGoals(),
  });
}

export function useGoal(id: string) {
  return useQuery({
    queryKey: keys.goal(id),
    queryFn: () => getGoal(id),
  });
}

export function useTransactions(filters: Record<string, unknown>) {
  return useQuery({
    queryKey: keys.transactions(filters),
    queryFn: () =>
      listTransactions({
        goalId: filters.goalId as string | undefined,
        category: filters.category as string | undefined,
        type: filters.type as string | undefined,
        search: filters.search as string | undefined,
        from: filters.from ? new Date(String(filters.from)) : undefined,
        to: filters.to ? new Date(String(filters.to)) : undefined,
        page: filters.page ? Number(filters.page) : 1,
        pageSize: filters.pageSize ? Number(filters.pageSize) : 10,
      }),
  });
}

export function usePlans() {
  return useQuery({
    queryKey: keys.plans,
    queryFn: () => listPlans(),
  });
}

export function useReports() {
  return useQuery({
    queryKey: keys.reports,
    queryFn: () => getReports(),
  });
}

export function useFinancialProfile() {
  return useQuery({
    queryKey: keys.financialProfile,
    queryFn: () => getFinancialProfile(),
  });
}

export function useLocalProfile() {
  return useQuery({
    queryKey: keys.profile,
    queryFn: () => getLocalProfile(),
  });
}

export function useStorageMode() {
  return useQuery({
    queryKey: keys.storageMode,
    queryFn: () => getStorageMode(),
    staleTime: Infinity,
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
    void client.invalidateQueries({ queryKey: keys.financialProfile });
    void client.invalidateQueries({ queryKey: keys.profile });
    void client.invalidateQueries({ queryKey: ["transactions"] });
    for (const key of keysToInvalidate) {
      void client.invalidateQueries({ queryKey: key });
    }
  };
}

export function useCreateGoal() {
  const invalidate = useInvalidateFinance();
  return useMutation({
    mutationFn: async (input: GoalPayload & { monthlyContribution?: number }) => {
      const { monthlyContribution, ...body } = input;
      const goal = await createGoal(body);
      if (monthlyContribution && monthlyContribution > 0) {
        await savePlan({
          goalId: goal.id,
          planningMode: "fixed_contribution",
          monthlyContribution,
          reason: "Plano definido na criação da meta",
          targetDate: goal.targetDate,
        });
      }
      return { goal: (await getGoal(goal.id)) as Goal };
    },
    onSuccess: () => invalidate(),
  });
}

export function useUpdateGoal() {
  const invalidate = useInvalidateFinance();
  return useMutation({
    mutationFn: async (body: GoalUpdatePayload) => ({
      goal: await updateGoal(body),
    }),
    onSuccess: () => invalidate(),
  });
}

export function useDeleteGoal() {
  const invalidate = useInvalidateFinance();
  return useMutation({
    mutationFn: async (id: string) => ({ ok: await deleteGoal(id) }),
    onSuccess: () => invalidate(),
  });
}

export function useCreateTransaction() {
  const invalidate = useInvalidateFinance();
  return useMutation({
    mutationFn: async (input: TransactionPayload & { replanMonthly?: number }) => {
      const { replanMonthly, ...body } = input;
      const result = await createTransaction(body);
      if (replanMonthly && replanMonthly > 0) {
        await savePlan({
          goalId: body.goalId,
          planningMode: "adaptive",
          monthlyContribution: replanMonthly,
          reason: "Replanejamento automático após movimentação",
        });
      }
      return result;
    },
    onSuccess: () => invalidate(),
  });
}

export function useDeleteTransaction() {
  const invalidate = useInvalidateFinance();
  return useMutation({
    mutationFn: async (id: string) => ({ ok: await deleteTransaction(id) }),
    onSuccess: () => invalidate(),
  });
}

export function usePlanner(persist: boolean) {
  const invalidate = useInvalidateFinance();
  return useMutation({
    mutationFn: (input: PlanPayload) => calculatePlan(input, persist),
    onSuccess: () => {
      if (persist) invalidate();
    },
  });
}

export function useSaveFinancialProfile() {
  const invalidate = useInvalidateFinance();
  return useMutation({
    mutationFn: (body: Omit<FinancialProfile, "updatedAt">) => upsertFinancialProfile(body),
    onSuccess: () => invalidate(),
  });
}

export function useUpdateProfile() {
  const invalidate = useInvalidateFinance();
  return useMutation({
    mutationFn: (body: Partial<LocalProfile>) => updateLocalProfile(body),
    onSuccess: () => invalidate(),
  });
}

export function useBackupExport() {
  return useMutation({
    mutationFn: async () => exportBackupData(),
  });
}

export function useBackupImport() {
  const invalidate = useInvalidateFinance();
  return useMutation({
    mutationFn: async (payload: unknown) => importBackupData(payload),
    onSuccess: () => invalidate(),
  });
}

export type {
  Goal,
  TransactionDTO,
  TransactionListResult,
  FinancialProfile,
  Reports,
  PlanRecord,
  LocalProfile,
  PeriodPreset,
  PlanEngineResult,
  GoalPayload,
  TransactionPayload,
  PlanPayload,
};
