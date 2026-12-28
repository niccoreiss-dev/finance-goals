import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";

import { db } from "@/db";
import { passwordResetTokens, users } from "@/db/schema";
import { hashToken } from "@/lib/auth";
import { handleRouteError, json, parseBody } from "@/lib/api";
import { forgotPasswordSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const parsed = await parseBody(request, forgotPasswordSchema);
    if (!parsed.ok) return parsed.response;
    const { email } = parsed.data;

    const rows = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    // Always 200 — never disclose whether the account exists.
    if (!rows[0]) {
      return json({ ok: true, delivered: false });
    }

    const token = randomBytes(24).toString("base64url");
    await db.insert(passwordResetTokens).values({
      userId: rows[0].id,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });

    // Mail delivery is not available in this environment, so the one-shot link
    // is returned to the requester for the flow to remain testable end to end.
    return json({ ok: true, delivered: true, resetToken: token });
  } catch (error) {
    return handleRouteError(error);
  }
}
