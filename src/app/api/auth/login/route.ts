import { eq } from "drizzle-orm";

import { db } from "@/db";
import { financialProfiles, profiles, users } from "@/db/schema";
import { createSession, verifyPassword } from "@/lib/auth";
import { apiError, handleRouteError, json, parseBody } from "@/lib/api";
import { loginSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const parsed = await parseBody(request, loginSchema);
    if (!parsed.ok) return parsed.response;
    const { email, password } = parsed.data;

    const rows = await db
      .select({
        id: users.id,
        email: users.email,
        passwordHash: users.passwordHash,
        fullName: profiles.fullName,
        preferredCurrency: profiles.preferredCurrency,
        theme: profiles.theme,
      })
      .from(users)
      .leftJoin(profiles, eq(profiles.id, users.id))
      .where(eq(users.email, email))
      .limit(1);

    const user = rows[0];
    // Uniform error message: never reveal whether the account exists.
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      return apiError("E-mail ou senha incorretos.", 401);
    }

    if (!user.fullName) {
      await db
        .insert(profiles)
        .values({ id: user.id, fullName: email.split("@")[0], email })
        .onConflictDoNothing();
    }
    await db
      .insert(financialProfiles)
      .values({ userId: user.id })
      .onConflictDoNothing();

    await createSession(user.id);

    return json({
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName ?? email.split("@")[0],
        preferredCurrency: user.preferredCurrency ?? "BRL",
        theme: user.theme ?? "dark",
      },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
