import { connection } from "next/server";
import { handle, ok } from "@/src/lib/api/http";
import { getWorkspaceContext } from "@/src/lib/auth/context";
import { getDashboardData } from "@/src/lib/governance/queries";

export async function GET() {
  await connection();

  return handle(async () => {
    const { organizationId } = await getWorkspaceContext();
    return ok(await getDashboardData(organizationId));
  });
}
