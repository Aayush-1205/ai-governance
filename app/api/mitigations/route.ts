import { connection, type NextRequest } from "next/server";
import { handle, ok, queryObject } from "@/src/lib/api/http";
import { getWorkspaceContext } from "@/src/lib/auth/context";
import { listMitigations } from "@/src/lib/governance/queries";
import { MitigationListQuerySchema } from "@/src/lib/schemas";

export async function GET(request: NextRequest) {
  await connection();

  return handle(async () => {
    const filters = MitigationListQuerySchema.parse(queryObject(request.nextUrl.searchParams));
    const { organizationId } = await getWorkspaceContext();
    return ok(await listMitigations(organizationId, filters));
  });
}
