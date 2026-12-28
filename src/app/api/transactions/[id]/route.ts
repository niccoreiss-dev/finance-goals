import { requireUser } from "@/lib/auth";
import { apiError, handleRouteError, json } from "@/lib/api";
import { deleteTransaction } from "@/services/transactions";

type Params = { params: Promise<{ id: string }> };

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const deleted = await deleteTransaction(user.id, id);
    if (!deleted) return apiError("Movimentação não encontrada.", 404);
    return json({ ok: true, id });
  } catch (error) {
    return handleRouteError(error);
  }
}
