// The single place that decides which tenant and actor a request belongs to.
// There is no authentication yet: every caller acts as the demo workspace, so do
// not deploy this publicly with real data. Swap in Supabase Auth here.
import { ApiError } from "../api/http";
import { db } from "../db";

import { DEMO_ORG_SLUG } from "../governance/demo";

export type WorkspaceContext = { organizationId: string; actorId: string | null };

export async function getWorkspaceContext(): Promise<WorkspaceContext> {
  const organization = await db.organization.findFirst({
    where: { slug: DEMO_ORG_SLUG, isDeleted: false },
    select: {
      id: true,
      users: {
        where: { active: true, isDeleted: false, role: { in: ["GOVERNANCE_LEAD", "REVIEWER"] } },
        orderBy: { role: "asc" }, // enum order: GOVERNANCE_LEAD before REVIEWER
        take: 1,
        select: { id: true },
      },
    },
  });

  if (!organization) {
    throw new ApiError(500, "Demo workspace not found. Run `npm run db:seed`.");
  }

  return { organizationId: organization.id, actorId: organization.users[0]?.id ?? null };
}
