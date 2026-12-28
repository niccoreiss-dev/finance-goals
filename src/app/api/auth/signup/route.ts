import { eq } from "drizzle-orm";

import { db } from "@/db";
import { financialProfiles, profiles, users } from "@/db/schema";
import { createSession, hashPassword } from "@/lib/auth";
import { handleRouteError, apiError, json, parseBody } from "@/lib/api";
import { signupSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const parsed = await parseBody(request, signupSchema);
    if (!parsed.ok) return parsed.response;
    const { fullName, email, password } = parsed.data;

    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    if (existing[0]) {
      return apiError("Este e-mail já possui uma conta.", 409, {
        fields: { email: "E-mail já cadastrado." },
      });
    }

    const passwordHash = await hashPassword(password);
    const inserted = await db
      .insert(users)
      .values({ email, passwordHash })
      .returning();
    const user = inserted[0];

    await db.insert(profiles).values({
      id: user.id,
      fullName,
      email,
      preferredCurrency: "BRL",
      theme: "dark",
    });
    await db.insert(financialProfiles).values({ userId: user.id });

    await createSession(user.id);

    return json(
      {
        user: { id: user.id, email, fullName, preferredCurrency: "BRL", theme: "dark" },
      },
      201,
    );
  } catch (error) {
    return handleRouteError(error);
  }
}
