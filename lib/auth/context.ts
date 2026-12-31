// The single place that decides which tenant and actor a request belongs to.
// There is no authentication yet: every caller acts as the demo workspace, so do
// not deploy this publicly with real data. Swap in Supabase Auth here.
import { ApiError } from "../api/http";
import { db } from "../db";

import { DEMO_ORG_SLUG } from "../governance/demo";

export type WorkspaceContext = { organizationId: string; actorId: string | null };

// Writes pass the request so the chosen demo persona is recorded as the actor.
// It is a label, not proof of identity: any caller can send any demo user's id.
export async function getWorkspaceContext(request?: Request): Promise<WorkspaceContext> {
  const organization = await db.organization.findFirst({
    where: { slug: DEMO_ORG_SLUG, isDeleted: false },
    select: {
      id: true,
      users: {
        where: { active: true, isDeleted: false, role: { in: ["GOVERNANCE_LEAD", "REVIEWER"] } },
        orderBy: { role: "asc" }, // enum order: GOVERNANCE_LEAD before REVIEWER
        select: { id: true },
      },
    },
  });

  if (!organization) {
    throw new ApiError(500, "Demo workspace not found. Run `npm run db:seed`.");
  }

  const persona = request?.headers.get("x-demo-persona");
  const actor = organization.users.find((user) => user.id === persona) ?? organization.users[0];
  return { organizationId: organization.id, actorId: actor?.id ?? null };
}
