import { AssessmentStatus, Priority, RiskLevel } from "@prisma/client";
import { connection } from "next/server";
import { handle, ok } from "@/src/lib/api/http";
import { getWorkspaceContext } from "@/src/lib/auth/context";
import { db } from "@/src/lib/db";
import { governanceMaturity } from "@/src/lib/governance/maturity";
import { CLOSED_STATUSES, withOverdue } from "@/src/lib/governance/mitigations";
import { MitigationDetailsSchema } from "@/src/lib/schemas";

const PRIORITY_RANK: Record<Priority, number> = { URGENT: 0, CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };

function countBy<K extends string>(keys: K[], values: (K | null)[]) {
  return Object.fromEntries(
    keys.map((key) => [key, values.filter((value) => value === key).length]),
  ) as Record<K, number>;
}

export async function GET() {
  await connection();

  return handle(async () => {
    const { organizationId } = await getWorkspaceContext();

    const [systems, mitigations, recentActivity] = await Promise.all([
      db.aiSystem.findMany({
        where: { organizationId, isDeleted: false },
        select: { riskLevel: true, status: true, lastAssessedAt: true },
      }),
      db.mitigation.findMany({
        where: {
          system: { organizationId, isDeleted: false },
          status: { notIn: ["CANCELLED", "SUPERSEDED"] },
        },
        select: {
          id: true,
          status: true,
          priority: true,
          category: true,
          dueDate: true,
          details: true,
          system: { select: { id: true, name: true } },
        },
      }),
      db.auditLog.findMany({
        where: { organizationId },
        orderBy: { createdAt: "desc" },
        take: 10,
        include: { actor: { select: { id: true, name: true } } },
      }),
    ]);

    const assessedSystems = systems.filter((s) => s.lastAssessedAt !== null).length;
    const open = mitigations.filter((m) => !CLOSED_STATUSES.includes(m.status)).map(withOverdue);
    const topMitigations = [...open]
      .sort(
        (a, b) =>
          Number(b.isOverdue) - Number(a.isOverdue) ||
          PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
          (a.dueDate?.getTime() ?? Infinity) - (b.dueDate?.getTime() ?? Infinity),
      )
      .slice(0, 10)
      .map(({ details, ...m }) => ({
        ...m,
        title: MitigationDetailsSchema.safeParse(details).data?.title ?? "Untitled mitigation",
      }));

    return ok({
      totalSystems: systems.length,
      assessedSystems,
      riskLevels: countBy(Object.values(RiskLevel), systems.map((s) => s.riskLevel)),
      statuses: countBy(Object.values(AssessmentStatus), systems.map((s) => s.status)),
      mitigations: {
        open: open.length,
        overdue: open.filter((m) => m.isOverdue).length,
        critical: open.filter((m) => m.priority === "CRITICAL").length,
      },
      topMitigations,
      maturity: governanceMaturity({
        totalSystems: systems.length,
        assessedSystems,
        activeMitigations: mitigations.length,
        closedMitigations: mitigations.length - open.length,
      }),
      recentActivity,
    });
  });
}
