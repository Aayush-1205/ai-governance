// Read queries shared by Server Components and the GET API routes.
// Every helper is scoped by organizationId.
import "server-only";
import {
  AssessmentStatus,
  RiskLevel,
  RiskPillar,
  type Prisma,
  type Priority,
} from "@prisma/client";
import type { z } from "zod";
import { getWorkspaceContext } from "../auth/context";
import { db } from "../db";
import { DEMO_ORG_SLUG } from "./demo";
import {
  MitigationDetailsSchema,
  type MitigationListQuerySchema,
  type SystemListQuerySchema,
} from "../schemas";
import { governanceMaturity } from "./maturity";
import { CLOSED_STATUSES, withOverdue } from "./mitigations";
import { resolveRiskThresholds } from "./scoring";

const person = { select: { id: true, name: true, role: true } } as const;

const PRIORITY_RANK: Record<Priority, number> = {
  URGENT: 0,
  CRITICAL: 0,
  HIGH: 1,
  MEDIUM: 2,
  LOW: 3,
};

const titleOf = (details: unknown) =>
  MitigationDetailsSchema.safeParse(details).data?.title ?? "Untitled mitigation";

function countBy<K extends string>(keys: K[], values: (K | null)[]) {
  return Object.fromEntries(
    keys.map((key) => [key, values.filter((value) => value === key).length]),
  ) as Record<K, number>;
}

export function listAiSystems(
  organizationId: string,
  { search, ...filters }: z.infer<typeof SystemListQuerySchema> = {},
) {
  return db.aiSystem.findMany({
    where: {
      ...filters,
      organizationId,
      isDeleted: false,
      ...(search && {
        OR: [
          { name: { contains: search, mode: "insensitive" } },
          { department: { contains: search, mode: "insensitive" } },
        ],
      }),
    },
    orderBy: { createdAt: "desc" },
    include: { owner: { select: { id: true, name: true } } },
  });
}

// The demo organisation and the personas offered at sign-in.
export async function getWorkspace() {
  const organization = await db.organization.findFirst({
    where: { slug: DEMO_ORG_SLUG, isDeleted: false },
    select: {
      name: true,
      slug: true,
      plan: true,
      users: {
        where: { active: true, isDeleted: false, role: { in: ["GOVERNANCE_LEAD", "REVIEWER"] } },
        orderBy: { role: "asc" },
        select: { id: true, name: true, email: true, role: true },
      },
    },
  });
  if (!organization) throw new Error("Demo workspace not found. Run `npm run db:seed`.");
  const { users, ...rest } = organization;
  return { organization: rest, users };
}

// A system with the thresholds needed to colour its scores.
export async function getSystemDetail(organizationId: string, id: string) {
  const [detail, riskThresholds] = await Promise.all([
    getAiSystemDetail(organizationId, id),
    getOrgRiskThresholds(organizationId),
  ]);
  return detail && { ...detail, riskThresholds };
}

export async function getSystemTitle(id: string) {
  const { organizationId } = await getWorkspaceContext();
  const system = await db.aiSystem.findFirst({
    where: { id, organizationId, isDeleted: false },
    select: { name: true },
  });
  return system?.name ?? "Not found";
}

export async function getAiSystemDetail(organizationId: string, id: string) {
  const system = await db.aiSystem.findFirst({
    where: { id, organizationId, isDeleted: false },
    include: {
      owner: person,
      assessments: { orderBy: { version: "desc" }, include: { assessedBy: person } },
      mitigations: { orderBy: [{ dueDate: "asc" }, { createdAt: "asc" }] },
    },
  });
  if (!system) return null;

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

  return {
    system: rest,
    latestAssessment: assessments[0] ?? null,
    assessments,
    mitigations: mitigations.map(withOverdue),
    auditLogs,
  };
}

export async function listMitigations(
  organizationId: string,
  filters: z.infer<typeof MitigationListQuerySchema> = {},
) {
  // "Overdue" is derived from the due date, not a status that anything stores.
  const { status, ...rest } = filters;
  const overdueOnly = status === "OVERDUE";
  const mitigations = await db.mitigation.findMany({
    where: {
      ...rest,
      ...(!overdueOnly && { status }),
      system: { organizationId, isDeleted: false },
    },
    orderBy: [{ dueDate: "asc" }, { createdAt: "asc" }],
    include: { system: { select: { id: true, name: true } } },
  });
  const rows = mitigations.map(withOverdue);
  return overdueOnly ? rows.filter((m) => m.isOverdue) : rows;
}

export async function getOrgRiskThresholds(organizationId: string) {
  const organization = await db.organization.findUnique({
    where: { id: organizationId },
    select: { settings: true },
  });
  return resolveRiskThresholds(organization?.settings);
}

// Adds the system and entity names to audit rows, including soft-deleted systems.
async function withEntityNames<T extends { entityType: string; entityId: string }>(
  organizationId: string,
  logs: T[],
) {
  const idsOf = (type: string) => logs.filter((l) => l.entityType === type).map((l) => l.entityId);
  const system = { select: { id: true, name: true, isDeleted: true } } as const;
  const scoped: Prisma.AiSystemWhereInput = { organizationId };

  const [systems, assessments, mitigations] = await Promise.all([
    db.aiSystem.findMany({ where: { ...scoped, id: { in: idsOf("AI_SYSTEM") } }, ...system }),
    db.riskAssessment.findMany({
      where: { id: { in: idsOf("ASSESSMENT") }, system: scoped },
      select: { id: true, version: true, system },
    }),
    db.mitigation.findMany({
      where: { id: { in: idsOf("MITIGATION") }, system: scoped },
      select: { id: true, details: true, system },
    }),
  ]);

  const names = new Map<
    string,
    { systemId: string; systemName: string; systemDeleted: boolean; entityName: string }
  >();
  for (const s of systems) {
    names.set(s.id, {
      systemId: s.id,
      systemName: s.name,
      systemDeleted: s.isDeleted,
      entityName: s.name,
    });
  }
  for (const a of assessments) {
    names.set(a.id, {
      systemId: a.system.id,
      systemName: a.system.name,
      systemDeleted: a.system.isDeleted,
      entityName: `Assessment v${a.version}`,
    });
  }
  for (const m of mitigations) {
    names.set(m.id, {
      systemId: m.system.id,
      systemName: m.system.name,
      systemDeleted: m.system.isDeleted,
      entityName: titleOf(m.details),
    });
  }

  return logs.map((log) => ({
    ...log,
    ...(names.get(log.entityId) ?? {
      systemId: null,
      systemName: "Unknown system",
      systemDeleted: true,
      entityName: "Unknown record",
    }),
  }));
}

export async function getDashboardData(organizationId: string) {
  const [systems, mitigations, logs] = await Promise.all([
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
    .map(({ details, ...m }) => ({ ...m, title: titleOf(details) }));

  return {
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
    openByPillar: countBy(Object.values(RiskPillar), open.map((m) => m.category)),
    maturity: governanceMaturity({
      totalSystems: systems.length,
      assessedSystems,
      activeMitigations: mitigations.length,
      closedMitigations: mitigations.length - open.length,
    }),
    recentActivity: await withEntityNames(organizationId, logs),
  };
}
