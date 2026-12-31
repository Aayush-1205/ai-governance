// Runtime validation for the Json columns and code-maintained taxonomies.
// See docs/SCHEMA_DESIGN.md. Parse on every write; Postgres does not check these shapes.
import {
  AssessmentStatus,
  DeploymentStage,
  MitigationStatus,
  Priority,
  RiskLevel,
  RiskPillar,
} from "@prisma/client";
import { z } from "zod";

// Only http(s): these URLs get rendered as links, so reject `javascript:` and friends.
const WebUrlSchema = z.url({ protocol: /^https?$/ });

const ScoreSchema = z.number().min(0).max(100);

// --- Taxonomies -------------------------------------------------------------

// Stored in AiSystem.systemType (a String column), so no migration to extend.
export const SystemTypeSchema = z.enum([
  "LLM",
  "MULTIMODAL_GENAI",
  "RAG_SYSTEM",
  "AGENTIC_WORKFLOW",
  "PREDICTIVE_ML",
  "CLASSIFICATION_SCORING",
  "RECOMMENDATION_SYSTEM",
  "COMPUTER_VISION",
  "SPEECH_NLP",
  "BIOMETRIC_SYSTEM",
  "ROBOTICS_AUTONOMOUS",
  "RPA_HYBRID",
  "EXPERT_RULES_ENGINE",
  "OTHER",
]);

export const HumanOversightSchema = z.enum([
  "HUMAN_IN_THE_LOOP",
  "HUMAN_ON_THE_LOOP",
  "HUMAN_OUT_OF_THE_LOOP",
]);

// --- Organization and user --------------------------------------------------

export const OrgProfileSchema = z.object({
  domain: z.string().optional(),
  industry: z.string().optional(),
  country: z.string().optional(),
  size: z.string().optional(), // e.g. "51-200"
  contactName: z.string().optional(),
});

export const OrgSettingsSchema = z.object({
  defaultFrameworks: z.array(z.string()).default([]),
  // Lowest overall score (higher = riskier) at which each level starts.
  riskThresholds: z
    .object({
      low: ScoreSchema,
      medium: ScoreSchema,
      high: ScoreSchema,
      critical: ScoreSchema,
    })
    .refine((t) => t.low < t.medium && t.medium < t.high && t.high < t.critical, {
      message: "Risk thresholds must increase from low to critical",
    })
    .optional(),
  reassessmentCycleDays: z.number().int().positive().optional(),
});

export const UserPreferencesSchema = z.object({
  notifications: z
    .object({
      email: z.boolean().default(true),
      mitigationOverdue: z.boolean().default(true),
      mitigationFailed: z.boolean().default(true),
    })
    .optional(),
  timezone: z.string().optional(), // IANA name, e.g. "Europe/London"
  dashboardLayout: z.enum(["COMFORTABLE", "COMPACT"]).optional(),
});

// --- AI system --------------------------------------------------------------

export const AiSystemProfileSchema = z.object({
  description: z.string().min(10),
  usagePurpose: z.string().min(5),
  vendor: z.string().optional(),
  modelVersion: z.string().optional(),
  affectedUserGroup: z.string().optional(),
  docsUrl: WebUrlSchema.optional(),
});

export const GovernanceContextSchema = z.object({
  humanOversightLevel: HumanOversightSchema,
  handlesPersonalData: z.boolean(),
  gdprApplicable: z.boolean(),
  highImpactDomain: z.boolean(),
  dataCategories: z.array(z.string()).default([]),
  complianceFrameworks: z.array(z.string()).default([]), // e.g. ["GDPR", "EU AI Act", "ISO 42001"]
  subprocessors: z.array(z.string()).default([]),
});

// --- Risk assessment (scores are 0-100, higher = riskier) -------------------

export const PillarScoresSchema = z.object({
  bias: ScoreSchema,
  privacy: ScoreSchema,
  transparency: ScoreSchema,
  security: ScoreSchema,
  accountability: ScoreSchema.optional(),
  safety: ScoreSchema.optional(),
  reliability: ScoreSchema.optional(),
  compliance: ScoreSchema.optional(),
});

// 0 = lowest risk, 3 = highest. Question text lives in lib/governance/scoring.ts.
const AnswerSchema = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]);
// Only for vendor questions, which do not apply to in-house models.
const VendorAnswerSchema = z.union([AnswerSchema, z.literal("NA")]);

export const AssessmentAnswersSchema = z.strictObject({
  bias_1: AnswerSchema,
  bias_2: AnswerSchema,
  bias_3: AnswerSchema,
  bias_4: AnswerSchema,
  privacy_1: AnswerSchema,
  privacy_2: AnswerSchema,
  privacy_3: AnswerSchema,
  privacy_4: VendorAnswerSchema,
  transparency_1: AnswerSchema,
  transparency_2: AnswerSchema,
  transparency_3: AnswerSchema,
  transparency_4: VendorAnswerSchema,
  security_1: AnswerSchema,
  security_2: AnswerSchema,
  security_3: AnswerSchema,
  security_4: AnswerSchema,
});

export const ReviewMetadataSchema = z.object({
  reviewerNotes: z.string().optional(),
  methodologyVersion: z.string().optional(),
  evidenceUrls: z.array(WebUrlSchema).default([]),
  confidence: z.enum(["LOW", "MEDIUM", "HIGH"]).optional(),
  overrideApplied: z.boolean().optional(),
  overridePillars: z.array(z.string()).optional(),
});

// --- Mitigation -------------------------------------------------------------

export const MitigationDetailsSchema = z.object({
  ruleId: z.string().optional(), // set on rule-generated items; used to deduplicate
  title: z.string().min(3),
  recommendation: z.string().min(10),
  rationale: z.string().optional(),
  acceptanceCriteria: z.string().optional(),
});

export const MitigationAssignmentSchema = z.object({
  ownerRole: z.string(),
  ownerEmail: z.email().optional(),
  complianceTags: z.array(z.string()).default([]),
  externalTicketUrl: WebUrlSchema.optional(),
});

export const MitigationTrackingSchema = z.object({
  failureReason: z.string().optional(),
  blockedBy: z.string().optional(),
  verificationNotes: z.string().optional(),
  attemptCount: z.number().int().nonnegative().default(0),
});

// --- Audit log --------------------------------------------------------------

export const AuditAgentSchema = z.object({
  name: z.string(),
  tokensIn: z.number().int().nonnegative().optional(),
  tokensOut: z.number().int().nonnegative().optional(),
  durationMs: z.number().int().nonnegative().optional(),
  responseSummary: z.string().optional(),
  status: z.enum(["SUCCESS", "FAILED", "PARTIAL"]).default("SUCCESS"),
});

export const AuditSourceSchema = z.object({
  type: z.string(), // e.g. "ASSESSMENT_FORM", "RULE_ENGINE", "MANUAL_EDIT"
  refId: z.string().optional(),
  label: z.string().optional(),
  url: WebUrlSchema.optional(),
});

// AuditLog.sources is a list.
export const AuditSourcesSchema = z.array(AuditSourceSchema);

// Free-form diff / before-after snapshot.
export const AuditMetadataSchema = z.record(z.string(), z.json());

// --- API requests -----------------------------------------------------------
// Strict objects: unknown or engine-controlled keys (status, riskLevel,
// overallRiskScore) are rejected rather than silently dropped.

export const LIMITS = {
  name: 200,
  longText: 2000,
  shortText: 200,
  url: 500,
  note: 1000,
  listItems: 20,
  listItem: 60,
} as const;

// Trimmed first, so whitespace alone never satisfies a minimum.
const text = (min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min, min === 1 ? "Add a note explaining this change." : `Enter at least ${min} characters.`)
    .max(max, `Use ${max} characters or fewer.`);
const optionalText = (max: number) =>
  z.string().trim().max(max, `Use ${max} characters or fewer.`).optional();
const textList = () =>
  z
    .array(
      z
        .string()
        .trim()
        .min(1, "Remove the empty item.")
        .max(LIMITS.listItem, `Use ${LIMITS.listItem} characters or fewer for each item.`),
    )
    .max(LIMITS.listItems, `Use ${LIMITS.listItems} items or fewer.`)
    .default([]);

const NameSchema = text(2, LIMITS.name);

// Limits apply to what callers send. The schemas above stay lenient because they
// also parse stored rows, and an older long value must not break a page.
export const AiSystemProfileInputSchema = AiSystemProfileSchema.extend({
  description: text(10, LIMITS.longText),
  usagePurpose: text(5, LIMITS.longText),
  vendor: optionalText(LIMITS.shortText),
  modelVersion: optionalText(LIMITS.shortText),
  affectedUserGroup: optionalText(LIMITS.shortText),
  docsUrl: WebUrlSchema.max(LIMITS.url, `Use ${LIMITS.url} characters or fewer.`).optional(),
});

export const GovernanceContextInputSchema = GovernanceContextSchema.extend({
  dataCategories: textList(),
  complianceFrameworks: textList(),
  subprocessors: textList(),
});

export const CreateAiSystemSchema = z.strictObject({
  name: NameSchema,
  department: NameSchema,
  systemType: SystemTypeSchema,
  deploymentStage: z.enum(DeploymentStage).default("PROTOTYPE"),
  profile: AiSystemProfileInputSchema,
  governanceContext: GovernanceContextInputSchema,
});

// Keys of a full schema, each optional and with no default. The route merges the
// patch over the stored JSON and then validates the result against the full schema.
// (`.partial()` would still apply `.default([])` and overwrite stored arrays.)
function patchOf<K extends string>(shape: Record<K, unknown>) {
  return z.partialRecord(z.enum(Object.keys(shape) as [K, ...K[]]), z.unknown());
}

// Optional profile fields a PATCH may clear by sending null.
export const CLEARABLE_PROFILE_FIELDS = [
  "vendor",
  "modelVersion",
  "affectedUserGroup",
  "docsUrl",
] as const;

export const UpdateAiSystemSchema = z
  .strictObject({
    name: NameSchema.optional(),
    department: NameSchema.optional(),
    systemType: SystemTypeSchema.optional(),
    deploymentStage: z.enum(DeploymentStage).optional(),
    profile: patchOf(AiSystemProfileSchema.shape).optional(),
    governanceContext: patchOf(GovernanceContextSchema.shape).optional(),
  })
  .refine((body) => Object.keys(body).length > 0, { message: "No fields to update" });

export const SubmitAssessmentSchema = z.strictObject({
  answers: AssessmentAnswersSchema,
  reviewerNotes: z.string().max(5000).optional(),
  evidenceUrls: z.array(WebUrlSchema).optional(),
  confidence: z.enum(["LOW", "MEDIUM", "HIGH"]).optional(),
});

// Statuses that must be explained, and the tracking field that holds the note.
export const STATUS_NOTE_FIELD: Partial<
  Record<MitigationStatus, "blockedBy" | "failureReason" | "verificationNotes">
> = {
  BLOCKED: "blockedBy",
  FAILED: "failureReason",
  COMPLETED: "verificationNotes",
  ACCEPTED_RISK: "verificationNotes",
};

// Whether a status change is allowed depends on the current status:
// see ALLOWED_MITIGATION_TRANSITIONS in lib/governance/mitigations.ts.
export const UpdateMitigationSchema = z
  .strictObject({
    status: z.enum(MitigationStatus).optional(),
    tracking: z
      .strictObject({
        failureReason: text(1, LIMITS.note).optional(),
        blockedBy: text(1, LIMITS.note).optional(),
        verificationNotes: text(1, LIMITS.note).optional(),
        attemptCount: z.number().int().nonnegative().optional(),
      })
      .optional(),
  })
  .refine((body) => body.status !== undefined || body.tracking !== undefined, {
    message: "Provide status or tracking",
  })
  .superRefine((body, ctx) => {
    const field = body.status && STATUS_NOTE_FIELD[body.status];
    if (field && !body.tracking?.[field]) {
      ctx.addIssue({
        code: "custom",
        path: ["tracking", field],
        message: "Add a note explaining this change.",
      });
    }
  });

export const SystemListQuerySchema = z.object({
  search: z.string().trim().max(200).optional(),
  riskLevel: z.enum(RiskLevel).optional(),
  status: z.enum(AssessmentStatus).optional(),
  systemType: SystemTypeSchema.optional(),
  deploymentStage: z.enum(DeploymentStage).optional(),
});

export const MitigationListQuerySchema = z.object({
  status: z.enum(MitigationStatus).optional(),
  priority: z.enum(Priority).optional(),
  category: z.enum(RiskPillar).optional(),
  systemId: z.string().optional(),
});

// --- Types ------------------------------------------------------------------
// z.infer is the parsed (output) shape. Use z.input for data not yet parsed.

export type SystemType = z.infer<typeof SystemTypeSchema>;
export type HumanOversight = z.infer<typeof HumanOversightSchema>;
export type OrgProfile = z.infer<typeof OrgProfileSchema>;
export type OrgSettings = z.infer<typeof OrgSettingsSchema>;
export type UserPreferences = z.infer<typeof UserPreferencesSchema>;
export type AiSystemProfile = z.infer<typeof AiSystemProfileSchema>;
export type GovernanceContext = z.infer<typeof GovernanceContextSchema>;
export type PillarScores = z.infer<typeof PillarScoresSchema>;
export type AssessmentAnswers = z.infer<typeof AssessmentAnswersSchema>;
export type ReviewMetadata = z.infer<typeof ReviewMetadataSchema>;
export type MitigationDetails = z.infer<typeof MitigationDetailsSchema>;
export type MitigationAssignment = z.infer<typeof MitigationAssignmentSchema>;
export type MitigationTracking = z.infer<typeof MitigationTrackingSchema>;
export type AuditAgent = z.infer<typeof AuditAgentSchema>;
export type AuditSource = z.infer<typeof AuditSourceSchema>;
export type AuditSources = z.infer<typeof AuditSourcesSchema>;
export type AuditMetadata = z.infer<typeof AuditMetadataSchema>;
export type QuestionId = keyof AssessmentAnswers;
export type CreateAiSystemInput = z.infer<typeof CreateAiSystemSchema>;
export type UpdateAiSystemInput = z.infer<typeof UpdateAiSystemSchema>;
export type SubmitAssessmentInput = z.infer<typeof SubmitAssessmentSchema>;
export type UpdateMitigationInput = z.infer<typeof UpdateMitigationSchema>;
