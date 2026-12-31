// Idempotent demo data. Fixed ids + `update: {}` mean a re-run creates anything
// missing and never overwrites rows that were edited afterwards.
// Scores, risk levels, mitigations and due dates all come from the engine.
// Dates are relative to now. `--reset` (npm run db:reseed) first deletes the demo
// workspace and everything in it, including anything visitors added.
import {
  PrismaClient,
  type AssessmentStatus,
  type DeploymentStage,
  type MitigationStatus,
} from "@prisma/client";
import type { z } from "zod";
import { DEMO_ORG_SLUG } from "../src/lib/governance/demo";
import { generateMitigations } from "../src/lib/governance/mitigations";
import {
  METHODOLOGY_VERSION,
  resolveRiskThresholds,
  scoreAssessment,
} from "../src/lib/governance/scoring";
import {
  AiSystemProfileSchema,
  AssessmentAnswersSchema,
  AuditAgentSchema,
  AuditMetadataSchema,
  AuditSourcesSchema,
  GovernanceContextSchema,
  MitigationTrackingSchema,
  OrgProfileSchema,
  OrgSettingsSchema,
  PillarScoresSchema,
  ReviewMetadataSchema,
  SystemTypeSchema,
  UserPreferencesSchema,
  type AssessmentAnswers,
  type SystemType,
} from "../src/lib/schemas";

const prisma = new PrismaClient();

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

const LEAD_EMAIL = "lead@demo.palnova.example";
const REVIEWER_EMAIL = "reviewer@demo.palnova.example";
// Demo progress on a generated mitigation, keyed by its ruleId.
type Progress = {
  status: MitigationStatus;
  completedAt?: string;
  tracking?: z.input<typeof MitigationTrackingSchema>;
};

type SeedSystem = {
  id: string;
  name: string;
  department: string;
  systemType: SystemType;
  deploymentStage: DeploymentStage;
  status: AssessmentStatus;
  assessedAt: string;
  profile: z.input<typeof AiSystemProfileSchema>;
  governanceContext: z.input<typeof GovernanceContextSchema>;
  answers: AssessmentAnswers;
  reviewerNotes: string;
  progress: Record<string, Progress>;
};

type Score = 0 | 1 | 2 | 3;
type Four = [Score, Score, Score, Score];
type VendorFour = [Score, Score, Score, Score | "NA"];

// Positional: answers 1-4 for bias, privacy, transparency, security.
function answers(b: Four, p: VendorFour, t: VendorFour, s: Four) {
  return AssessmentAnswersSchema.parse({
    bias_1: b[0], bias_2: b[1], bias_3: b[2], bias_4: b[3],
    privacy_1: p[0], privacy_2: p[1], privacy_3: p[2], privacy_4: p[3],
    transparency_1: t[0], transparency_2: t[1], transparency_3: t[2], transparency_4: t[3],
    security_1: s[0], security_2: s[1], security_3: s[2], security_4: s[3],
  });
}

const systems: SeedSystem[] = [
  {
    id: "seed-system-resume-screener",
    name: "HR Resume Screener",
    department: "Human Resources",
    systemType: "CLASSIFICATION_SCORING",
    deploymentStage: "LIMITED_ROLLOUT",
    status: "CHANGES_REQUESTED",
    assessedAt: daysAgo(16),
    profile: {
      description: "Ranks inbound job applications against role requirements.",
      usagePurpose: "Shortlist candidates for recruiter review",
      vendor: "In-house",
      modelVersion: "2.3.0",
      affectedUserGroup: "Job applicants",
    },
    governanceContext: {
      humanOversightLevel: "HUMAN_IN_THE_LOOP",
      handlesPersonalData: true,
      gdprApplicable: true,
      highImpactDomain: true,
      dataCategories: ["CV text", "Employment history", "Education"],
      complianceFrameworks: ["GDPR", "EU AI Act"],
    },
    answers: answers([3, 2, 2, 2], [2, 1, 2, "NA"], [2, 2, 2, "NA"], [1, 1, 2, 1]),
    reviewerNotes: "Selection-rate gap across gender proxies needs correction.",
    progress: {
      BIAS_HIGH: { status: "IN_PROGRESS" },
      PRIV_HIGH: {
        status: "COMPLETED",
        completedAt: daysAgo(5),
        tracking: { verificationNotes: "DPIA signed off.", attemptCount: 1 },
      },
    },
  },
  {
    id: "seed-system-support-chatbot",
    name: "Customer Support RAG Chatbot",
    department: "Customer Success",
    systemType: "RAG_SYSTEM",
    deploymentStage: "PRODUCTION",
    status: "CONDITIONALLY_APPROVED",
    assessedAt: daysAgo(10),
    profile: {
      description: "Answers customer questions from the help centre knowledge base.",
      usagePurpose: "Deflect routine support tickets",
      vendor: "Third-party LLM API",
      affectedUserGroup: "Customers",
    },
    governanceContext: {
      humanOversightLevel: "HUMAN_ON_THE_LOOP",
      handlesPersonalData: true,
      gdprApplicable: true,
      highImpactDomain: false,
      dataCategories: ["Contact details", "Ticket history"],
      complianceFrameworks: ["GDPR"],
      subprocessors: ["LLM API provider", "Vector database host"],
    },
    answers: answers([1, 1, 1, 1], [2, 1, 1, 1], [1, 2, 1, 1], [2, 1, 1, 2]),
    reviewerNotes: "Approved on condition that prompt-injection defences are verified.",
    progress: {
      PRIV_HIGH: {
        status: "COMPLETED",
        completedAt: daysAgo(3),
        tracking: { verificationNotes: "DPIA signed off.", attemptCount: 1 },
      },
      SEC_MED: {
        status: "COMPLETED",
        completedAt: daysAgo(2),
        tracking: { verificationNotes: "Roles reviewed and guardrails enabled.", attemptCount: 1 },
      },
    },
  },
  {
    id: "seed-system-credit-scoring",
    name: "Credit Risk Scoring Model",
    department: "Finance",
    systemType: "PREDICTIVE_ML",
    deploymentStage: "MONITORING",
    status: "CHANGES_REQUESTED",
    assessedAt: daysAgo(3),
    profile: {
      description: "Predicts default probability for consumer credit applications.",
      usagePurpose: "Inform lending decisions and credit limits",
      vendor: "In-house",
      modelVersion: "4.1.2",
      affectedUserGroup: "Loan applicants",
    },
    governanceContext: {
      humanOversightLevel: "HUMAN_ON_THE_LOOP",
      handlesPersonalData: true,
      gdprApplicable: true,
      highImpactDomain: true,
      dataCategories: ["Financial history", "Income", "Demographics"],
      complianceFrameworks: ["GDPR", "EU AI Act"],
    },
    answers: answers([3, 2, 3, 2], [3, 2, 2, "NA"], [2, 3, 2, "NA"], [1, 1, 2, 2]),
    reviewerNotes: "Adverse-action reasons are unclear and drift monitoring is only ad-hoc.",
    progress: {
      TRANS_HIGH: {
        status: "BLOCKED",
        tracking: { blockedBy: "Vendor explainability library upgrade", attemptCount: 1 },
      },
    },
  },
  {
    id: "seed-system-clinical-triage",
    name: "Clinical Triage Assistant",
    department: "Clinical Operations",
    systemType: "LLM",
    deploymentStage: "INTERNAL_PILOT",
    status: "IN_REVIEW",
    assessedAt: daysAgo(2),
    profile: {
      description: "Summarises patient-reported symptoms and suggests an urgency band.",
      usagePurpose: "Support nurses in prioritising intake",
      affectedUserGroup: "Patients",
    },
    governanceContext: {
      humanOversightLevel: "HUMAN_IN_THE_LOOP",
      handlesPersonalData: true,
      gdprApplicable: true,
      highImpactDomain: true,
      dataCategories: ["Health data", "Demographics"],
      complianceFrameworks: ["GDPR", "EU AI Act", "ISO 42001"],
    },
    answers: answers([3, 2, 2, 1], [3, 1, 2, 1], [2, 2, 1, 1], [2, 1, 1, 2]),
    reviewerNotes: "Under-triage rate must be measured before any patient-facing use.",
    progress: {
      BIAS_HIGH: { status: "IN_PROGRESS" },
      TRANS_MED: {
        status: "COMPLETED",
        completedAt: daysAgo(1),
        tracking: { verificationNotes: "Model card published.", attemptCount: 1 },
      },
    },
  },
  {
    id: "seed-system-code-review-agent",
    name: "Internal Code Review Agent",
    department: "Engineering",
    systemType: "AGENTIC_WORKFLOW",
    deploymentStage: "STAGING",
    status: "APPROVED",
    assessedAt: daysAgo(8),
    profile: {
      description: "Reviews pull requests and proposes fixes for engineers to accept.",
      usagePurpose: "Catch defects before human review",
      affectedUserGroup: "Engineers",
    },
    governanceContext: {
      humanOversightLevel: "HUMAN_IN_THE_LOOP",
      handlesPersonalData: false,
      gdprApplicable: false,
      highImpactDomain: false,
      dataCategories: ["Source code"],
      complianceFrameworks: ["ISO 42001"],
    },
    answers: answers([0, 1, 1, 0], [1, 0, 1, 1], [1, 1, 1, 1], [2, 1, 1, 2]),
    reviewerNotes: "Read-only repository access confirmed.",
    progress: {
      SEC_MED: {
        status: "COMPLETED",
        completedAt: daysAgo(4),
        tracking: { verificationNotes: "Scanner blocks seeded test secrets.", attemptCount: 1 },
      },
    },
  },
];

async function main() {
  if (process.argv.includes("--reset")) {
    // Cascades to the workspace's users, systems, assessments, mitigations and audit log.
    const { count } = await prisma.organization.deleteMany({ where: { slug: DEMO_ORG_SLUG } });
    console.log(`Reset: removed ${count} demo workspace.`);
  }

  const org = await prisma.organization.upsert({
    where: { slug: DEMO_ORG_SLUG },
    update: {},
    create: {
      name: "Palnova Demo Workspace",
      slug: DEMO_ORG_SLUG,
      email: "hello@demo.palnova.example",
      plan: "PRO",
      status: "ACTIVE",
      profile: OrgProfileSchema.parse({ industry: "Software", country: "GB", size: "51-200" }),
      settings: OrgSettingsSchema.parse({
        defaultFrameworks: ["GDPR", "EU AI Act"],
        riskThresholds: { low: 20, medium: 40, high: 60, critical: 80 },
        reassessmentCycleDays: 180,
      }),
    },
  });

  const preferences = UserPreferencesSchema.parse({
    timezone: "Europe/London",
    notifications: {},
  });

  const lead = await prisma.user.upsert({
    where: { email: LEAD_EMAIL },
    update: {},
    create: {
      organizationId: org.id,
      email: LEAD_EMAIL,
      name: "Demo Governance Lead",
      role: "GOVERNANCE_LEAD",
      preferences,
    },
  });

  const reviewer = await prisma.user.upsert({
    where: { email: REVIEWER_EMAIL },
    update: {},
    create: {
      organizationId: org.id,
      email: REVIEWER_EMAIL,
      name: "Demo Reviewer",
      role: "REVIEWER",
      preferences,
    },
  });

  const riskThresholds = resolveRiskThresholds(org.settings);

  for (const s of systems) {
    const assessedAt = new Date(s.assessedAt);
    const governanceContext = GovernanceContextSchema.parse(s.governanceContext);
    const score = scoreAssessment({
      answers: s.answers,
      governanceContext,
      deploymentStage: s.deploymentStage,
      riskThresholds,
    });

    await prisma.aiSystem.upsert({
      where: { id: s.id },
      update: {},
      create: {
        id: s.id,
        organizationId: org.id,
        ownerId: lead.id,
        name: s.name,
        department: s.department,
        systemType: SystemTypeSchema.parse(s.systemType),
        deploymentStage: s.deploymentStage,
        status: s.status,
        overallRiskScore: score.overallScore,
        riskLevel: score.riskLevel,
        lastAssessedAt: assessedAt,
        profile: AiSystemProfileSchema.parse(s.profile),
        governanceContext,
      },
    });

    const assessmentId = `${s.id}-assessment-v1`;
    await prisma.riskAssessment.upsert({
      where: { id: assessmentId },
      update: {},
      create: {
        id: assessmentId,
        systemId: s.id,
        assessedById: reviewer.id,
        version: 1,
        overallScore: score.overallScore,
        riskLevel: score.riskLevel,
        assessedAt,
        pillarScores: PillarScoresSchema.parse(score.pillarScores),
        answers: s.answers,
        reviewMetadata: ReviewMetadataSchema.parse({
          reviewerNotes: s.reviewerNotes,
          methodologyVersion: METHODOLOGY_VERSION,
          confidence: "MEDIUM",
          overrideApplied: score.overrideApplied,
          overridePillars: score.overridePillars,
        }),
      },
    });

    const generated = generateMitigations({
      pillarScores: score.pillarScores,
      governanceContext,
      assessedAt,
    });
    for (const m of generated) {
      const progress = s.progress[m.details.ruleId];
      const id = `${s.id}-mitigation-${m.details.ruleId.toLowerCase()}`;
      await prisma.mitigation.upsert({
        where: { id },
        update: {},
        create: {
          ...m,
          id,
          systemId: s.id,
          assessmentId,
          status: progress?.status ?? "OPEN",
          completedAt: progress?.completedAt ? new Date(progress.completedAt) : null,
          tracking: progress?.tracking
            ? MitigationTrackingSchema.parse(progress.tracking)
            : undefined,
        },
      });
    }

    const auditId = `${s.id}-audit-assessed`;
    await prisma.auditLog.upsert({
      where: { id: auditId },
      update: {}, // append-only
      create: {
        id: auditId,
        organizationId: org.id,
        actorId: reviewer.id,
        entityType: "ASSESSMENT",
        entityId: assessmentId,
        action: "ASSESSED",
        model: METHODOLOGY_VERSION,
        createdAt: assessedAt,
        sources: AuditSourcesSchema.parse([{ type: "ASSESSMENT_FORM", refId: assessmentId }]),
        agent: AuditAgentSchema.parse({ name: METHODOLOGY_VERSION }),
        metadata: AuditMetadataSchema.parse({
          systemId: s.id,
          overallScore: score.overallScore,
          riskLevel: score.riskLevel,
        }),
      },
    });
  }

  console.log(`Seeded ${org.name}: ${systems.length} AI systems.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
