// Deterministic 4-pillar scoring. 0-100, higher = riskier.
// Bump METHODOLOGY_VERSION when questions, weights or modifiers change.
import type { DeploymentStage, RiskLevel } from "@prisma/client";
import {
  OrgSettingsSchema,
  type AssessmentAnswers,
  type GovernanceContext,
  type QuestionId,
} from "../schemas";

export const METHODOLOGY_VERSION = "rule-engine-v1";

export const PILLARS = ["bias", "privacy", "transparency", "security"] as const;
export type Pillar = (typeof PILLARS)[number];
export type EnginePillarScores = Record<Pillar, number>;

export type AssessmentQuestion = {
  id: QuestionId;
  pillar: Pillar;
  prompt: string;
  allowNA: boolean;
  options: Record<0 | 1 | 2 | 3, string>;
};

function question(
  id: QuestionId,
  prompt: string,
  [a, b, c, d]: [string, string, string, string],
  allowNA = false,
): AssessmentQuestion {
  const pillar = id.slice(0, id.lastIndexOf("_")) as Pillar;
  return { id, pillar, prompt, allowNA, options: { 0: a, 1: b, 2: c, 3: d } };
}

export const ASSESSMENT_QUESTIONS: readonly AssessmentQuestion[] = [
  question("bias_1", "Demographic / protected-group impact", ["None", "Indirect/low", "Moderate", "Direct high-stakes (hiring, credit, health, legal)"]),
  question("bias_2", "Pre-deployment fairness testing", ["Comprehensive metrics tested", "Basic checks run", "Informal/partial review", "None conducted"]),
  question("bias_3", "Ongoing disparity & drift monitoring", ["Automated continuous", "Scheduled periodic", "Ad-hoc only", "None"]),
  question("bias_4", "Human appeal & override process", ["Clear, tested appeal path", "Manual override available", "Limited escalation", "No appeal/override"]),
  question("privacy_1", "Data sensitivity tier", ["Public/synthetic only", "Standard operational/pseudonymized", "Standard personal data", "Special-category / sensitive (health, biometric, financial)"]),
  question("privacy_2", "Lawful basis & impact assessment (DPIA)", ["Documented & signed off", "Documented, pending review", "Informal/incomplete", "Not documented"]),
  question("privacy_3", "Data minimization & anonymization", ["Strictly minimized & anonymized", "Mostly minimized", "Partial controls", "Raw/unfiltered data used"]),
  question("privacy_4", "Vendor data-retention & training opt-out", ["Verified no-training DPA", "Contractual terms pending check", "Unclear retention", "Data used to train vendor / no DPA"], true),
  question("transparency_1", "End-user AI disclosure", ["Clear upfront notice", "Notice in help/terms", "Partial/inconsistent", "Users not informed"]),
  question("transparency_2", "Explainability of outputs", ["Clear factor-level explanations", "Summary rationale provided", "Limited post-hoc explanation", "Black-box / unexplainable"]),
  question("transparency_3", "Decision & data lineage logging", ["Full audit trail logged", "Key outputs logged", "Minimal logs", "No logging"]),
  question("transparency_4", "Vendor model card & limitations", ["Full docs & evals reviewed", "Basic documentation", "Sparse/outdated", "None available"], true),
  question("security_1", "Adversarial / prompt-injection testing", ["Red-teamed & mitigated", "Basic automated tests", "Informal tests", "None"]),
  question("security_2", "Access control & API authentication", ["RBAC + least privilege + rotation", "Auth enforced, coarse roles", "Shared credentials/weak scoping", "Unrestricted/unprotected"]),
  question("security_3", "Automated output validation / guardrails", ["Active runtime guardrails", "Partial filtering", "Post-hoc checks only", "None"]),
  question("security_4", "Incident response & rollback plan", ["Documented & drilled", "Documented, untested", "Informal process", "None"]),
];

export type RiskThresholds = { low: number; medium: number; high: number; critical: number };

export const DEFAULT_RISK_THRESHOLDS: RiskThresholds = {
  low: 20,
  medium: 40,
  high: 60,
  critical: 80,
};

export const SINGLE_PILLAR_OVERRIDE_SCORE = 80;

const LIVE_STAGES: readonly DeploymentStage[] = ["LIMITED_ROLLOUT", "PRODUCTION", "MONITORING"];

// Accepts the raw Organization.settings JSON value; falls back when absent or invalid.
export function resolveRiskThresholds(orgSettings: unknown): RiskThresholds {
  const parsed = OrgSettingsSchema.safeParse(orgSettings);
  return (parsed.success && parsed.data.riskThresholds) || DEFAULT_RISK_THRESHOLDS;
}

function levelFor(score: number, t: RiskThresholds): RiskLevel {
  if (score >= t.critical) return "CRITICAL";
  if (score >= t.high) return "HIGH";
  if (score >= t.medium) return "MEDIUM";
  if (score >= t.low) return "LOW";
  return "MINIMAL";
}

export function scoreAssessment({
  answers,
  governanceContext,
  deploymentStage,
  riskThresholds = DEFAULT_RISK_THRESHOLDS,
}: {
  answers: AssessmentAnswers;
  governanceContext: GovernanceContext;
  deploymentStage: DeploymentStage;
  riskThresholds?: RiskThresholds;
}) {
  const base = (pillar: Pillar) => {
    const given = ASSESSMENT_QUESTIONS.filter((q) => q.pillar === pillar).map((q) => answers[q.id]);
    if (given.includes(undefined as never)) throw new Error(`Unanswered ${pillar} question`);
    const values = given.filter((value) => value !== "NA");
    const sum = values.reduce<number>((total, value) => total + value, 0);
    // Every pillar has at least three questions that cannot be "NA".
    return Math.round((sum / (3 * values.length)) * 100);
  };

  const g = governanceContext;
  const outOfLoop = g.humanOversightLevel === "HUMAN_OUT_OF_THE_LOOP";
  const modifiers: EnginePillarScores = {
    bias: (g.highImpactDomain ? 10 : 0) + (outOfLoop ? 10 : 0),
    privacy: g.handlesPersonalData || g.gdprApplicable ? 10 : 0,
    transparency: (g.highImpactDomain ? 5 : 0) + (outOfLoop ? 10 : 0),
    security: LIVE_STAGES.includes(deploymentStage) ? 5 : 0,
  };

  const pillarScores = Object.fromEntries(
    PILLARS.map((p) => [p, Math.min(100, base(p) + modifiers[p])]),
  ) as EnginePillarScores;

  // Integer weights avoid floating point drift at .5 boundaries.
  const { bias, privacy, transparency, security } = pillarScores;
  const overallScore = Math.round(
    (25 * bias + 30 * privacy + 20 * transparency + 25 * security) / 100,
  );

  let riskLevel = levelFor(overallScore, riskThresholds);
  const severe = PILLARS.filter((p) => pillarScores[p] >= SINGLE_PILLAR_OVERRIDE_SCORE);
  const overrideApplied = severe.length > 0 && riskLevel !== "HIGH" && riskLevel !== "CRITICAL";
  if (overrideApplied) riskLevel = "HIGH";

  return {
    pillarScores,
    overallScore,
    riskLevel,
    overrideApplied,
    overridePillars: overrideApplied ? [...severe] : [],
  };
}

// For the wizard: a pillar score appears once its questions are all answered, and
// the overall result only when every question is. Never produces NaN.
export function previewAssessment({
  answers,
  ...input
}: Omit<Parameters<typeof scoreAssessment>[0], "answers"> & {
  answers: Partial<AssessmentAnswers>;
}) {
  const answered = (q: AssessmentQuestion) => answers[q.id] !== undefined;
  const filled = Object.fromEntries(
    ASSESSMENT_QUESTIONS.map((q) => [q.id, answers[q.id] ?? 0]),
  ) as AssessmentAnswers;
  // Each pillar depends only on its own answers, so placeholders do not leak across.
  const result = scoreAssessment({ ...input, answers: filled });

  const pillarScores: Partial<EnginePillarScores> = {};
  for (const pillar of PILLARS) {
    if (ASSESSMENT_QUESTIONS.filter((q) => q.pillar === pillar).every(answered)) {
      pillarScores[pillar] = result.pillarScores[pillar];
    }
  }

  return { pillarScores, result: ASSESSMENT_QUESTIONS.every(answered) ? result : null };
}
