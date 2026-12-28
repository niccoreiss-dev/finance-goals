import { requireUser } from "@/lib/auth";
import { apiError, handleRouteError, json, parseBody } from "@/lib/api";
import { savingsPlanSchema } from "@/lib/validation";
import { getFinancialProfile, listPlans } from "@/services/analytics";
import { listGoals } from "@/services/goals";
import { resolveGoal, runPlanner, savePlan, type PlanRequest } from "@/services/plans";

export async function GET() {
  try {
    const user = await requireUser();
    const items = await listPlans(user.id);
    return json({ items });
  } catch (error) {
    return handleRouteError(error);
  }
}

/**
 * POST runs the deterministic planner and (optionally) persists the strategy.
 * `persist: true` stores the plan and appends an immutable revision record.
 */
export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const parsed = await parseBody(request, savingsPlanSchema);
    if (!parsed.ok) return parsed.response;
    const input = parsed.data;

    const url = new URL(request.url);
    const persist = url.searchParams.get("persist") === "1";
    const overrides = {
      targetAmount: Number(url.searchParams.get("targetAmount") ?? 0) || undefined,
      currentAmount: Number(url.searchParams.get("currentAmount") ?? 0) || undefined,
    };

    const [goalList, profile] = await Promise.all([
      listGoals(user.id),
      getFinancialProfile(user.id),
    ]);

    const goal = resolveGoal(goalList, input.goalId, overrides);
    if (!goal) return apiError("Informe uma meta ou os valores da simulação.", 422);

    const target = goalList.find((item) => item.id === input.goalId);
    const planRequest: PlanRequest = {
      mode: input.planningMode,
      goalId: input.goalId,
      monthlyContribution: input.monthlyContribution,
      allocationPct: input.allocationPct,
      targetDate: input.targetDate ?? target?.targetDate?.slice(0, 10) ?? null,
      targetAmount: overrides.targetAmount,
      currentAmount: overrides.currentAmount,
      horizonMonths: Number(url.searchParams.get("horizon") ?? 0) || undefined,
    };

    const result = runPlanner({
      request: planRequest,
      goal,
      targetDate: planRequest.targetDate
        ? new Date(`${planRequest.targetDate}T12:00:00.000Z`)
        : null,
      profile,
      asOf: new Date(),
      planStart: target?.plan ? new Date(target.plan.createdAt) : undefined,
      plannedMonthly: target?.plan?.monthlyContribution,
    });

    if (!result.ok) {
      return apiError(result.message, 422, { code: result.code });
    }

    if (persist && result.value.monthly > 0) {
      await savePlan({
        userId: user.id,
        goalId: input.goalId,
        planningMode: input.planningMode,
        monthlyContribution: result.value.monthly,
        weeklyContribution: result.value.weekly,
        dailyContribution: result.value.daily,
        allocationPct: input.allocationPct,
        targetDate: input.targetDate ?? null,
        reason: input.reason ?? "Plano calculado pelo Smart Financial Planner",
      });
    }

    return json({ plan: result.value, persisted: persist && result.value.monthly > 0 });
  } catch (error) {
    return handleRouteError(error);
  }
}
