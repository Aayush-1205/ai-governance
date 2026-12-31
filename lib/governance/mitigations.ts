// Rule-based mitigation generation and the mitigation status workflow.
import type { MitigationStatus, Priority, RiskPillar } from "@prisma/client";
import {
  MitigationAssignmentSchema,
  MitigationDetailsSchema,
  type GovernanceContext,
  type MitigationAssignment,
  type MitigationDetails,
} from "../schemas";
import type { EnginePillarScores } from "./scoring";

type RuleContext = { scores: EnginePillarScores; governance: GovernanceContext };

type Rule = {
  ruleId: string;
  category: RiskPillar;
  priority: (ctx: RuleContext) => Priority;
  applies: (ctx: RuleContext) => boolean;
  ownerRole: string;
  tag: (ctx: RuleContext) => string;
  title: string;
  recommendation: string;
};

const escalating = (score: number): Priority => (score >= 80 ? "CRITICAL" : "HIGH");
const privacyTag = ({ governance }: RuleContext) =>
  governance.gdprApplicable ? "GDPR" : "Data Privacy";
const privacyHigh = ({ scores, governance }: RuleContext) =>
  scores.privacy >= 60 || (governance.handlesPersonalData && scores.privacy >= 40);
const moderate = (score: number) => score >= 40 && score < 60;

const RULES: readonly Rule[] = [
  {
    ruleId: "BIAS_HIGH",
    category: "BIAS",
    applies: ({ scores }) => scores.bias >= 60,
    priority: ({ scores }) => escalating(scores.bias),
    ownerRole: "Product Owner",
    tag: () => "Fairness",
    title: "Run demographic parity & disparate-impact testing",
    recommendation: "Run demographic parity and disparate-impact testing on representative evaluation datasets.",
  },
  {
    ruleId: "BIAS_MED",
    category: "BIAS",
    applies: ({ scores }) => moderate(scores.bias),
    priority: () => "MEDIUM",
    ownerRole: "Product Owner",
    tag: () => "Fairness",
    title: "Document fairness baseline metrics and review criteria",
    recommendation: "Record baseline fairness metrics and agree the criteria that trigger a review.",
  },
  {
    ruleId: "BIAS_OUT_OF_LOOP",
    category: "BIAS",
    applies: ({ scores, governance }) =>
      scores.bias >= 40 && governance.humanOversightLevel === "HUMAN_OUT_OF_THE_LOOP",
    priority: () => "HIGH",
    ownerRole: "Engineering",
    tag: () => "EU AI Act",
    title: "Add human-in-the-loop review or appeal workflow",
    recommendation: "Introduce human review or an accessible appeal path for automated decisions.",
  },
  {
    ruleId: "PRIV_HIGH",
    category: "PRIVACY",
    applies: privacyHigh,
    priority: ({ scores }) => escalating(scores.privacy),
    ownerRole: "DPO / Legal",
    tag: privacyTag,
    title: "Complete privacy impact assessment (DPIA) & lawful basis",
    recommendation: "Complete a Data Protection Impact Assessment and document the lawful basis for processing.",
  },
  {
    ruleId: "PRIV_MED",
    category: "PRIVACY",
    applies: (ctx) => moderate(ctx.scores.privacy) && !privacyHigh(ctx),
    priority: () => "MEDIUM",
    ownerRole: "Engineering",
    tag: privacyTag,
    title: "Implement PII redaction and data minimization controls",
    recommendation: "Redact personal data, minimise inputs and enforce a retention policy before inference.",
  },
  {
    ruleId: "TRANS_HIGH",
    category: "TRANSPARENCY",
    applies: ({ scores }) => scores.transparency >= 60,
    priority: () => "HIGH",
    ownerRole: "Product Owner",
    tag: () => "Transparency",
    title: "Add end-user AI disclosures and plain-English limitations",
    recommendation: "Disclose AI use in end-user interfaces and publish limitations in plain English.",
  },
  {
    ruleId: "TRANS_MED",
    category: "TRANSPARENCY",
    applies: ({ scores }) => moderate(scores.transparency),
    priority: () => "MEDIUM",
    ownerRole: "Engineering",
    tag: () => "Accountability",
    title: "Publish lightweight model card and decision logging",
    recommendation: "Document training sources, version and intended use, and log key decisions.",
  },
  {
    ruleId: "SEC_HIGH",
    category: "SECURITY",
    applies: ({ scores }) => scores.security >= 60,
    priority: ({ scores }) => escalating(scores.security),
    ownerRole: "Security / Eng",
    tag: () => "ISO 42001",
    title: "Conduct adversarial testing & incident rollback runbook",
    recommendation: "Perform adversarial and prompt-injection testing and write an incident rollback runbook.",
  },
  {
    ruleId: "SEC_MED",
    category: "SECURITY",
    applies: ({ scores }) => moderate(scores.security),
    priority: () => "MEDIUM",
    ownerRole: "Engineering",
    tag: () => "Security",
    title: "Enforce least-privilege access and runtime output guardrails",
    recommendation: "Restrict access to least privilege and validate inputs and outputs at runtime.",
  },
];

const DUE_IN_DAYS: Record<Priority, number> = {
  URGENT: 7,
  CRITICAL: 7,
  HIGH: 14,
  MEDIUM: 30,
  LOW: 60,
};

export type GeneratedMitigation = {
  category: RiskPillar;
  priority: Priority;
  dueDate: Date;
  details: MitigationDetails & { ruleId: string };
  assignment: MitigationAssignment;
};

export function generateMitigations({
  pillarScores,
  governanceContext,
  assessedAt,
}: {
  pillarScores: EnginePillarScores;
  governanceContext: GovernanceContext;
  assessedAt: Date;
}): GeneratedMitigation[] {
  const ctx: RuleContext = { scores: pillarScores, governance: governanceContext };

  return RULES.filter((rule) => rule.applies(ctx)).map((rule) => {
    const priority = rule.priority(ctx);
    return {
      category: rule.category,
      priority,
      dueDate: new Date(assessedAt.getTime() + DUE_IN_DAYS[priority] * 86_400_000),
      details: {
        ...MitigationDetailsSchema.parse({
          title: rule.title,
          recommendation: rule.recommendation,
        }),
        ruleId: rule.ruleId,
      },
      assignment: MitigationAssignmentSchema.parse({
        ownerRole: rule.ownerRole,
        complianceTags: [rule.tag(ctx)],
      }),
    };
  });
}

// An existing item in one of these states no longer blocks the rule from firing again.
const RETIRED: readonly MitigationStatus[] = ["COMPLETED", "CANCELLED", "SUPERSEDED"];

export function dedupeMitigations(
  generated: GeneratedMitigation[],
  existing: { status: MitigationStatus; details: unknown }[],
): GeneratedMitigation[] {
  const blocked = new Set(
    existing
      .filter((m) => !RETIRED.includes(m.status))
      .map((m) => MitigationDetailsSchema.safeParse(m.details).data?.ruleId),
  );
  return generated.filter((m) => !blocked.has(m.details.ruleId));
}

// Statuses that no longer need work, so are never "open" or "overdue".
export const CLOSED_STATUSES: readonly MitigationStatus[] = [...RETIRED, "ACCEPTED_RISK"];

export function isMitigationOverdue(
  m: { dueDate: Date | null; status: MitigationStatus },
  now: Date = new Date(),
): boolean {
  return m.dueDate !== null && m.dueDate < now && !CLOSED_STATUSES.includes(m.status);
}

export function withOverdue<T extends { dueDate: Date | null; status: MitigationStatus }>(m: T) {
  return { ...m, isOverdue: isMitigationOverdue(m) };
}

export const ALLOWED_MITIGATION_TRANSITIONS: Record<MitigationStatus, readonly MitigationStatus[]> = {
  OPEN: ["IN_PROGRESS", "BLOCKED", "DEFERRED", "ACCEPTED_RISK", "CANCELLED"],
  IN_PROGRESS: ["VERIFICATION_PENDING", "BLOCKED", "FAILED", "DEFERRED", "COMPLETED", "CANCELLED"],
  VERIFICATION_PENDING: ["COMPLETED", "FAILED", "IN_PROGRESS"],
  BLOCKED: ["OPEN", "IN_PROGRESS", "DEFERRED", "ACCEPTED_RISK", "CANCELLED"],
  FAILED: ["IN_PROGRESS", "BLOCKED", "DEFERRED", "ACCEPTED_RISK", "CANCELLED"],
  OVERDUE: ["IN_PROGRESS", "VERIFICATION_PENDING", "BLOCKED", "FAILED", "COMPLETED", "ACCEPTED_RISK", "CANCELLED"],
  DEFERRED: ["OPEN", "IN_PROGRESS", "CANCELLED"],
  COMPLETED: ["IN_PROGRESS", "SUPERSEDED"],
  ACCEPTED_RISK: ["OPEN", "IN_PROGRESS", "SUPERSEDED"],
  CANCELLED: [],
  SUPERSEDED: [],
};
