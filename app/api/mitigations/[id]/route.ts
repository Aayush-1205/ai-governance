import type { NextRequest } from "next/server";
import { ApiError, handle, notFound, ok, readJson } from "@/src/lib/api/http";
import { getWorkspaceContext } from "@/src/lib/auth/context";
import { db } from "@/src/lib/db";
import { writeAudit } from "@/src/lib/governance/audit";
import { ALLOWED_MITIGATION_TRANSITIONS, withOverdue } from "@/src/lib/governance/mitigations";
import { MitigationTrackingSchema, UpdateMitigationSchema } from "@/src/lib/schemas";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Context) {
  return handle(async () => {
    const { id } = await params;
    const { status, tracking } = UpdateMitigationSchema.parse(await readJson(request));
    const context = await getWorkspaceContext();

    const updated = await db.$transaction(async (tx) => {
      const existing = await tx.mitigation.findFirst({
        where: { id, system: { organizationId: context.organizationId, isDeleted: false } },
      });
      if (!existing) throw notFound("Mitigation");

      if (status && !ALLOWED_MITIGATION_TRANSITIONS[existing.status].includes(status)) {
        const message = `Cannot move from ${existing.status} to ${status}`;
        throw new ApiError(400, message, { status: [message] });
      }

      const { count } = await tx.mitigation.updateMany({
        where: { id, updatedAt: existing.updatedAt },
        data: {
          status,
          // Set on entering COMPLETED, cleared on leaving it, otherwise untouched.
          completedAt:
            status === "COMPLETED"
              ? new Date()
              : status && existing.status === "COMPLETED"
                ? null
                : undefined,
          tracking:
            tracking &&
            MitigationTrackingSchema.parse({
              ...((existing.tracking ?? {}) as object),
              ...tracking,
            }),
        },
      });
      if (count === 0) throw new ApiError(409, "Mitigation changed while updating. Please retry.");

      await writeAudit(tx, context, {
        entityType: "MITIGATION",
        entityId: id,
        action: status ? "STATUS_CHANGED" : "UPDATED",
        metadata: { systemId: existing.systemId, from: existing.status, to: status, tracking },
      });

      return tx.mitigation.findUniqueOrThrow({ where: { id } });
    });

    return ok(withOverdue(updated));
  });
}
