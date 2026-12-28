import { getSessionUser } from "@/lib/auth";
import { handleRouteError, json } from "@/lib/api";

export async function GET() {
  try {
    const user = await getSessionUser();
    return json({ user });
  } catch (error) {
    return handleRouteError(error);
  }
}
