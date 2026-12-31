import { Prisma } from "@prisma/client";
import type { NextRequest } from "next/server";
import { ApiError, handle, notFound, ok, readJson } from "@/src/lib/api/http";
import { getWorkspaceContext } from "@/src/lib/auth/context";
import { db } from "@/src/lib/db";
import { writeAudit } from "@/src/lib/governance/audit";
import { dedupeMitigations, generateMitigations } from "@/src/lib/governance/mitigations";
import {
  METHODOLOGY_VERSION,
  resolveRiskThresholds,
  scoreAssessment,
} from "@/src/lib/governance/scoring";
import {
  GovernanceContextSchema,
  PillarScoresSchema,
  ReviewMetadataSchema,
  SubmitAssessmentSchema,
} from "@/src/lib/schemas";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, { params }: Context) {
  return handle(async () => {
    const { id } = await params;
    const { answers, ...review } = SubmitAssessmentSchema.parse(await readJson(request));
    const context = await getWorkspaceContext();

    try {
      const result = await db.$transaction(
        async (tx) => {
          const where = { id, organizationId: context.organizationId, isDeleted: false };
          const system = await tx.aiSystem.findFirst({
            where,
            include: { organization: { select: { settings: true } } },
          });
          if (!system) throw notFound("AI system");

          const governanceContext = GovernanceContextSchema.parse(system.governanceContext);
          const score = scoreAssessment({
            answers,
            governanceContext,
            deploymentStage: system.deploymentStage,
            riskThresholds: resolveRiskThresholds(system.organization.settings),
          });
          const assessedAt = new Date();

          const latest = await tx.riskAssessment.aggregate({
            where: { systemId: id },
            _max: { version: true },
          });
          const assessment = await tx.riskAssessment.create({
            data: {
              systemId: id,
              assessedById: context.actorId,
              version: (latest._max.version ?? 0) + 1,
              overallScore: score.overallScore,
              riskLevel: score.riskLevel,
              assessedAt,
              pillarScores: PillarScoresSchema.parse(score.pillarScores),
              answers,
              reviewMetadata: ReviewMetadataSchema.parse({
                ...review,
                methodologyVersion: METHODOLOGY_VERSION,
                overrideApplied: score.overrideApplied,
                overridePillars: score.overridePillars,
              }),
            },
          });

          const existing = await tx.mitigation.findMany({
            where: { systemId: id },
            select: { status: true, details: true },
          });
          const generated = generateMitigations({
            pillarScores: score.pillarScores,
            governanceContext,
            assessedAt,
          });
          const mitigations = await tx.mitigation.createManyAndReturn({
            data: dedupeMitigations(generated, existing).map((m) => ({
              ...m,
              systemId: id,
              assessmentId: assessment.id,
            })),
          });

          // Fails if the system was edited or deleted after it was scored.
          const { count } = await tx.aiSystem.updateMany({
            where: { ...where, updatedAt: system.updatedAt },
            data: {
              overallRiskScore: score.overallScore,
              riskLevel: score.riskLevel,
              status: "ASSESSED",
              lastAssessedAt: assessedAt,
            },
          });
          if (count === 0) {
            throw new ApiError(409, "AI system changed during assessment. Please retry.");
          }

          await writeAudit(tx, context, {
            entityType: "ASSESSMENT",
            entityId: assessment.id,
            action: "ASSESSED",
            model: METHODOLOGY_VERSION,
            metadata: {
              systemId: id,
              version: assessment.version,
              overallScore: score.overallScore,
              riskLevel: score.riskLevel,
              mitigationsCreated: mitigations.length,
            },
          });

          return { assessment, mitigations };
        },
        { timeout: 15_000 },
      );

      return ok(result, 201);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new ApiError(409, "Assessment version conflict. Please retry.");
      }
      throw error;
    }
  });
}
