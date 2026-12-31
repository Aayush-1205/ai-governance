import { connection, type NextRequest } from "next/server";
import { handle, ok, queryObject } from "@/src/lib/api/http";
import { getWorkspaceContext } from "@/src/lib/auth/context";
import { db } from "@/src/lib/db";
import { withOverdue } from "@/src/lib/governance/mitigations";
import { MitigationListQuerySchema } from "@/src/lib/schemas";

export async function GET(request: NextRequest) {
  await connection();

  return handle(async () => {
    const filters = MitigationListQuerySchema.parse(queryObject(request.nextUrl.searchParams));
    const { organizationId } = await getWorkspaceContext();

    const mitigations = await db.mitigation.findMany({
      where: { ...filters, system: { organizationId, isDeleted: false } },
      orderBy: [{ dueDate: "asc" }, { createdAt: "asc" }],
      include: { system: { select: { id: true, name: true } } },
    });

    return ok(mitigations.map(withOverdue));
  });
}
