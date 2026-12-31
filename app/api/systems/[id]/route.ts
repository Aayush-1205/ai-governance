import { isDeepStrictEqual } from "node:util";
import { connection, type NextRequest } from "next/server";
import { z } from "zod";
import { ApiError, handle, notFound, ok, readJson } from "@/src/lib/api/http";
import { getWorkspaceContext } from "@/src/lib/auth/context";
import { db } from "@/src/lib/db";
import { writeAudit } from "@/src/lib/governance/audit";
import { withOverdue } from "@/src/lib/governance/mitigations";
import {
  AiSystemProfileSchema,
  GovernanceContextSchema,
  UpdateAiSystemSchema,
} from "@/src/lib/schemas";

type Context = { params: Promise<{ id: string }> };

// Validates the merged objects, with error paths such as "profile.description".
const MergedSchema = z.object({
  profile: AiSystemProfileSchema.optional(),
  governanceContext: GovernanceContextSchema.optional(),
});

const asObject = (value: unknown) => (value ?? {}) as Record<string, unknown>;

export async function GET(_request: NextRequest, { params }: Context) {
  await connection();

  return handle(async () => {
    const { id } = await params;
    const { organizationId } = await getWorkspaceContext();
    const person = { select: { id: true, name: true, role: true } };

    const system = await db.aiSystem.findFirst({
      where: { id, organizationId, isDeleted: false },
      include: {
        owner: person,
        assessments: { orderBy: { version: "desc" }, include: { assessedBy: person } },
        mitigations: { orderBy: [{ dueDate: "asc" }, { createdAt: "asc" }] },
      },
    });
    if (!system) throw notFound("AI system");

    const { assessments, mitigations, ...rest } = system;
    const auditLogs = await db.auditLog.findMany({
      where: {
        organizationId,
        entityId: { in: [id, ...assessments.map((a) => a.id), ...mitigations.map((m) => m.id)] },
      },
      orderBy: { createdAt: "desc" },
      take: 20,
      include: { actor: person },
    });

    return ok({
      system: rest,
      latestAssessment: assessments[0] ?? null,
      assessments,
      mitigations: mitigations.map(withOverdue),
      auditLogs,
    });
  });
}

export async function PATCH(request: NextRequest, { params }: Context) {
  return handle(async () => {
    const { id } = await params;
    const { profile, governanceContext, ...fields } = UpdateAiSystemSchema.parse(
      await readJson(request),
    );
    const context = await getWorkspaceContext();

    const updated = await db.$transaction(async (tx) => {
      const where = { id, organizationId: context.organizationId, isDeleted: false };
      const existing = await tx.aiSystem.findFirst({ where });
      if (!existing) throw notFound("AI system");

      // Merge over the stored JSON first, then validate the complete object.
      const merged = MergedSchema.parse({
        profile: profile && { ...asObject(existing.profile), ...profile },
        governanceContext: governanceContext && {
          ...asObject(existing.governanceContext),
          ...governanceContext,
        },
      });

      const stored = GovernanceContextSchema.safeParse(existing.governanceContext).data;
      const riskInputsChanged =
        (fields.deploymentStage !== undefined &&
          fields.deploymentStage !== existing.deploymentStage) ||
        (merged.governanceContext !== undefined &&
          !isDeepStrictEqual(merged.governanceContext, stored));
      const needsReassessment = riskInputsChanged && existing.lastAssessedAt !== null;

      const changes = {
        ...fields,
        ...merged,
        ...(needsReassessment && { status: "NEEDS_REASSESSMENT" as const }),
      };

      const { count } = await tx.aiSystem.updateMany({
        where: { ...where, updatedAt: existing.updatedAt },
        data: changes,
      });
      if (count === 0) throw new ApiError(409, "AI system changed while updating. Please retry.");

      await writeAudit(tx, context, {
        entityType: "AI_SYSTEM",
        entityId: id,
        action: "UPDATED",
        metadata: {
          before: Object.fromEntries(
            Object.keys(changes).map((key) => [key, existing[key as keyof typeof existing]]),
          ),
          after: changes,
        },
      });

      return tx.aiSystem.findUniqueOrThrow({ where: { id } });
    });

    return ok(updated);
  });
}

export async function DELETE(_request: NextRequest, { params }: Context) {
  return handle(async () => {
    const { id } = await params;
    const context = await getWorkspaceContext();
    const deletedAt = new Date();

    await db.$transaction(async (tx) => {
      const { count } = await tx.aiSystem.updateMany({
        where: { id, organizationId: context.organizationId, isDeleted: false },
        data: { isDeleted: true, deletedAt },
      });
      if (count === 0) throw notFound("AI system");
      await writeAudit(tx, context, { entityType: "AI_SYSTEM", entityId: id, action: "DELETED" });
    });

    return ok({ id, deletedAt });
  });
}
