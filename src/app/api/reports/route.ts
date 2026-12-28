import { requireUser } from "@/lib/auth";
import { handleRouteError, json } from "@/lib/api";
import { getReports } from "@/services/analytics";

export async function GET() {
  try {
    const user = await requireUser();
    const reports = await getReports(user.id);
    return json(reports);
  } catch (error) {
    return handleRouteError(error);
  }
}
