import { requireUser } from "@/lib/auth";
import { apiError, handleRouteError, json, parseBody } from "@/lib/api";
import { transactionSchema } from "@/lib/validation";
import { createTransaction, listTransactions } from "@/services/transactions";
import { savePlan } from "@/services/plans";

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const url = new URL(request.url);
    const from = url.searchParams.get("from");
    const to = url.searchParams.get("to");
    const result = await listTransactions(user.id, {
      goalId: url.searchParams.get("goalId") ?? undefined,
      category: url.searchParams.get("category") ?? undefined,
      type: url.searchParams.get("type") ?? undefined,
      search: url.searchParams.get("search") ?? undefined,
      from: from ? new Date(`${from}T00:00:00`) : undefined,
      to: to ? new Date(`${to}T00:00:00`) : undefined,
      page: url.searchParams.get("page") ? Number(url.searchParams.get("page")) : 1,
      pageSize: url.searchParams.get("pageSize")
        ? Number(url.searchParams.get("pageSize"))
        : 10,
    });
    return json(result);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const parsed = await parseBody(request, transactionSchema);
    if (!parsed.ok) return parsed.response;
    const input = parsed.data;

    const result = await createTransaction({
      userId: user.id,
      goalId: input.goalId,
      type: input.type,
      amount: input.amount,
      description: input.description,
      transactionDate: input.transactionDate,
      idempotencyKey: input.idempotencyKey,
    });

    if (!result.ok) {
      if (result.code === "INSUFFICIENT_BALANCE") {
        return apiError(
          "Saldo insuficiente nesta meta para a retirada solicitada.",
          422,
          { fields: { amount: "Valor maior que o saldo disponível." } },
        );
      }
      return apiError("Meta não encontrada.", 404);
    }

    // Adaptive planning: keep the plan aligned with the realized amount.
    const url = new URL(request.url);
    const adaptive = url.searchParams.get("adaptive");
    const replanMonthly = Number(url.searchParams.get("replanMonthly") ?? 0);
    if (adaptive === "1" && replanMonthly > 0) {
      await savePlan({
        userId: user.id,
        goalId: input.goalId,
        planningMode: "adaptive",
        monthlyContribution: replanMonthly,
        reason: "Replanejamento automático após movimentação",
      });
    }

    return json({ transaction: result.transaction, duplicate: result.duplicate }, 201);
  } catch (error) {
    return handleRouteError(error);
  }
}
