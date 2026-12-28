import { db } from "@/db";
import { goals } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { handleRouteError, json, parseBody } from "@/lib/api";
import { goalCreateSchema } from "@/lib/validation";
import { listGoals } from "@/services/goals";
import { savePlan } from "@/services/plans";

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const url = new URL(request.url);
    const items = await listGoals(user.id, {
      status: (url.searchParams.get("status") as "all") ?? "all",
      category: url.searchParams.get("category") ?? "all",
      search: url.searchParams.get("search") ?? undefined,
    });
    return json({ items });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const parsed = await parseBody(request, goalCreateSchema);
    if (!parsed.ok) return parsed.response;
    const input = parsed.data;

    const targetDate = input.targetDate
      ? new Date(`${input.targetDate}T12:00:00.000Z`)
      : null;

    const inserted = await db
      .insert(goals)
      .values({
        userId: user.id,
        name: input.name,
        description: input.description ?? null,
        targetAmount: input.targetAmount,
        initialAmount: input.initialAmount ?? 0,
        category: input.category,
        priority: input.priority ?? 2,
        targetDate,
        status: (input.initialAmount ?? 0) >= input.targetAmount ? "completed" : "in_progress",
      })
      .returning();

    // Optional contribution provided at creation time seeds a savings plan.
    const monthly = Number(new URL(request.url).searchParams.get("monthlyContribution") ?? 0);
    if (monthly > 0) {
      await savePlan({
        userId: user.id,
        goalId: inserted[0].id,
        planningMode: "fixed_contribution",
        monthlyContribution: monthly,
        targetDate: input.targetDate ?? null,
        reason: "Plano definido na criação da meta",
      });
    }

    const items = await listGoals(user.id);
    return json({ goal: items.find((goal) => goal.id === inserted[0].id) }, 201);
  } catch (error) {
    return handleRouteError(error);
  }
}
