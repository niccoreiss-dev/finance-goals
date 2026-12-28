import { and, eq, gt, isNull } from "drizzle-orm";

import { db } from "@/db";
import { passwordResetTokens, sessions, users } from "@/db/schema";
import { hashPassword, hashToken } from "@/lib/auth";
import { apiError, handleRouteError, json, parseBody } from "@/lib/api";
import { resetPasswordSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const parsed = await parseBody(request, resetPasswordSchema);
    if (!parsed.ok) return parsed.response;
    const { token, password } = parsed.data;

    const rows = await db
      .select()
      .from(passwordResetTokens)
      .where(
        and(
          eq(passwordResetTokens.tokenHash, hashToken(token)),
          isNull(passwordResetTokens.consumedAt),
          gt(passwordResetTokens.expiresAt, new Date()),
        ),
      )
      .limit(1);

    const record = rows[0];
    if (!record) return apiError("Link de recuperação inválido ou expirado.", 400);

    const passwordHash = await hashPassword(password);
    await db
      .update(users)
      .set({ passwordHash })
      .where(eq(users.id, record.userId));

    await db
      .update(passwordResetTokens)
      .set({ consumedAt: new Date() })
      .where(eq(passwordResetTokens.id, record.id));

    // Invalidate every active session after a password change.
    await db.delete(sessions).where(eq(sessions.userId, record.userId));

    return json({ ok: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
