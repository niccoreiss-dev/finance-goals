import { requireUser } from "@/lib/auth";
import { handleRouteError, json } from "@/lib/api";
import { getOverview, type PeriodPreset } from "@/services/analytics";

const PERIODS: PeriodPreset[] = ["month", "quarter", "year", "all"];

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const raw = new URL(request.url).searchParams.get("period") ?? "month";
    const period = (PERIODS as string[]).includes(raw) ? (raw as PeriodPreset) : "month";
    const overview = await getOverview(user.id, period);
    return json(overview);
  } catch (error) {
    return handleRouteError(error);
  }
}
