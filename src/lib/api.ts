import { NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";

import { UnauthorizedError } from "@/lib/auth";

export function json<T>(data: T, init?: number | ResponseInit) {
  return NextResponse.json(
    data,
    typeof init === "number" ? { status: init } : init,
  );
}

export function apiError(message: string, status = 400, extra?: Record<string, unknown>) {
  return NextResponse.json({ error: message, ...extra }, { status });
}

export function unauthorized() {
  return NextResponse.json({ error: "Sessão expirada ou inexistente." }, { status: 401 });
}

export async function parseBody<T>(
  request: Request,
  schema: ZodType<T>,
): Promise<{ ok: true; data: T } | { ok: false; response: NextResponse }> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return { ok: false, response: apiError("Corpo da requisição inválido.", 400) };
  }
  try {
    return { ok: true, data: schema.parse(raw) };
  } catch (error) {
    if (error instanceof ZodError) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of error.issues) {
        const key = issue.path.join(".") || "form";
        if (!fieldErrors[key]) fieldErrors[key] = issue.message;
      }
      return {
        ok: false,
        response: apiError("Dados inválidos.", 422, { fields: fieldErrors }),
      };
    }
    return { ok: false, response: apiError("Dados inválidos.", 400) };
  }
}

export function handleRouteError(error: unknown) {
  if (error instanceof UnauthorizedError) return unauthorized();
  if (error instanceof Error && error.message === "DIVISION_BY_ZERO") {
    return apiError("Cálculo inválido: divisão por zero.", 422);
  }
  console.error("[api]", error);
  return NextResponse.json(
    { error: "Erro interno ao processar a requisição." },
    { status: 500 },
  );
}
