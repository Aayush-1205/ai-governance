import { isDeepStrictEqual } from "node:util";
import { connection, type NextRequest } from "next/server";
import { z } from "zod";
import { ApiError, handle, notFound, ok, readJson } from "@/src/lib/api/http";
import { getWorkspaceContext } from "@/src/lib/auth/context";
import { db } from "@/src/lib/db";
import { writeAudit } from "@/src/lib/governance/audit";
import { isSeededSystem, SEEDED_DELETE_MESSAGE } from "@/src/lib/governance/demo";
import { getAiSystemDetail } from "@/src/lib/governance/queries";
import {
  AiSystemProfileInputSchema,
  CLEARABLE_PROFILE_FIELDS,
  GovernanceContextInputSchema,
  GovernanceContextSchema,
  UpdateAiSystemSchema,
} from "@/src/lib/schemas";

type Context = { params: Promise<{ id: string }> };

// Validates the merged objects, with error paths such as "profile.description".
const MergedSchema = z.object({
  profile: AiSystemProfileInputSchema.optional(),
  governanceContext: GovernanceContextInputSchema.optional(),
});

const asObject = (value: unknown) => (value ?? {}) as Record<string, unknown>;

export async function GET(_request: NextRequest, { params }: Context) {
  await connection();

  return handle(async () => {
    const { id } = await params;
    const { organizationId } = await getWorkspaceContext();
    const detail = await getAiSystemDetail(organizationId, id);
    if (!detail) throw notFound("AI system");
    return ok(detail);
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
      const nextProfile: Record<string, unknown> | undefined = profile && {
        ...asObject(existing.profile),
        ...profile,
      };
      // null removes an optional field. null on a required field fails validation below.
      for (const key of CLEARABLE_PROFILE_FIELDS) {
        if (nextProfile?.[key] === null) delete nextProfile[key];
      }

      const merged = MergedSchema.parse({
        profile: nextProfile,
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

    // There is no login on the public demo, so visitors must not remove its sample data.
    if (isSeededSystem(id)) throw new ApiError(403, SEEDED_DELETE_MESSAGE);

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
