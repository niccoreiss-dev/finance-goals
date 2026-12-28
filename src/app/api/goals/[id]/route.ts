import { and, eq } from "drizzle-orm";

import { db } from "@/db";
import { goals } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { apiError, handleRouteError, json, parseBody } from "@/lib/api";
import { goalUpdateSchema } from "@/lib/validation";
import { getGoal } from "@/services/goals";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const goal = await getGoal(user.id, id);
    if (!goal) return apiError("Meta não encontrada.", 404);
    return json({ goal });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PATCH(request: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const parsed = await parseBody(request, goalUpdateSchema);
    if (!parsed.ok) return parsed.response;
    const input = parsed.data;

    const existing = await db
      .select({ id: goals.id, targetAmount: goals.targetAmount })
      .from(goals)
      .where(and(eq(goals.id, id), eq(goals.userId, user.id)))
      .limit(1);
    if (!existing[0]) return apiError("Meta não encontrada.", 404);

    const updates: Record<string, unknown> = { updatedAt: new Date() };
    if (input.name !== undefined) updates.name = input.name;
    if (input.description !== undefined) updates.description = input.description ?? null;
    if (input.targetAmount !== undefined) updates.targetAmount = input.targetAmount;
    if (input.initialAmount !== undefined) updates.initialAmount = input.initialAmount;
    if (input.category !== undefined) updates.category = input.category;
    if (input.priority !== undefined) updates.priority = input.priority;
    if (input.status !== undefined) updates.status = input.status;
    if (input.targetDate !== undefined) {
      updates.targetDate = input.targetDate
        ? new Date(`${input.targetDate}T12:00:00.000Z`)
        : null;
    }

    await db.update(goals).set(updates).where(eq(goals.id, id));

    const goal = await getGoal(user.id, id);
    return json({ goal });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const deleted = await db
      .delete(goals)
      .where(and(eq(goals.id, id), eq(goals.userId, user.id)))
      .returning({ id: goals.id });
    if (!deleted[0]) return apiError("Meta não encontrada.", 404);
    return json({ ok: true, id: deleted[0].id });
  } catch (error) {
    return handleRouteError(error);
  }
}
