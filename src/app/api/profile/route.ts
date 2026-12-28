import { eq } from "drizzle-orm";

import { db } from "@/db";
import { profiles } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { handleRouteError, json, parseBody } from "@/lib/api";
import { profileSchema } from "@/lib/validation";

export async function GET() {
  try {
    const user = await requireUser();
    return json({ user });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireUser();
    const parsed = await parseBody(request, profileSchema);
    if (!parsed.ok) return parsed.response;
    const input = parsed.data;

    await db
      .update(profiles)
      .set({
        fullName: input.fullName,
        avatarUrl: input.avatarUrl ? input.avatarUrl : null,
        preferredCurrency: input.preferredCurrency,
        theme: input.theme,
        updatedAt: new Date(),
      })
      .where(eq(profiles.id, user.id));

    return json({
      user: {
        ...user,
        fullName: input.fullName,
        avatarUrl: input.avatarUrl || null,
        preferredCurrency: input.preferredCurrency,
        theme: input.theme,
      },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
