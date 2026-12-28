import { requireUser } from "@/lib/auth";
import { handleRouteError, json, parseBody } from "@/lib/api";
import { financialProfileSchema } from "@/lib/validation";
import { getFinancialProfile, upsertFinancialProfile } from "@/services/analytics";

export async function GET() {
  try {
    const user = await requireUser();
    const profile = await getFinancialProfile(user.id);
    return json({ profile });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PUT(request: Request) {
  try {
    const user = await requireUser();
    const parsed = await parseBody(request, financialProfileSchema);
    if (!parsed.ok) return parsed.response;
    const profile = await upsertFinancialProfile(user.id, parsed.data);
    return json({ profile });
  } catch (error) {
    return handleRouteError(error);
  }
}
