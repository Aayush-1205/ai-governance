import { connection } from "next/server";
import { handle, ok } from "@/lib/api/http";
import { getWorkspaceContext } from "@/lib/auth/context";
import { getDashboardData } from "@/lib/governance/queries";

export async function GET() {
  await connection();

  return handle(async () => {
    const { organizationId } = await getWorkspaceContext();
    return ok(await getDashboardData(organizationId));
  });
}
