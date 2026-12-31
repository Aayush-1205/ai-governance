// Dry-run checks for the engine and request schemas. No database needed.
import assert from "node:assert/strict";
import {
  dedupeMitigations,
  generateMitigations,
  isMitigationOverdue,
} from "../src/lib/governance/mitigations";
import { governanceMaturity } from "../src/lib/governance/maturity";
import {
  ASSESSMENT_QUESTIONS,
  previewAssessment,
  resolveRiskThresholds,
  scoreAssessment,
} from "../src/lib/governance/scoring";
import {
  AssessmentAnswersSchema,
  GovernanceContextSchema,
  UpdateAiSystemSchema,
  type AssessmentAnswers,
  type GovernanceContext,
  type QuestionId,
} from "../src/lib/schemas";

let passed = 0;
function check(name: string, run: () => void) {
  run();
  passed++;
  console.log(`ok - ${name}`);
}

const flat = (value: 0 | 1 | 2 | 3, overrides: Partial<Record<QuestionId, unknown>> = {}) =>
  AssessmentAnswersSchema.parse({
    ...Object.fromEntries(ASSESSMENT_QUESTIONS.map((q) => [q.id, value])),
    ...overrides,
  });

const plain: GovernanceContext = GovernanceContextSchema.parse({
  humanOversightLevel: "HUMAN_IN_THE_LOOP",
  handlesPersonalData: false,
  gdprApplicable: false,
  highImpactDomain: false,
});

const score = (
  answers: AssessmentAnswers,
  context = plain,
  stage: "PROTOTYPE" | "PRODUCTION" = "PROTOTYPE",
) => scoreAssessment({ answers, governanceContext: context, deploymentStage: stage });

check("question list matches the answer schema", () => {
  assert.deepEqual(
    ASSESSMENT_QUESTIONS.map((q) => q.id),
    Object.keys(AssessmentAnswersSchema.shape),
  );
  assert.deepEqual(
    ASSESSMENT_QUESTIONS.filter((q) => q.allowNA).map((q) => q.id),
    ["privacy_4", "transparency_4"],
  );
});

check("NA only on vendor questions; missing and unknown keys rejected", () => {
  assert.ok(flat(1, { privacy_4: "NA", transparency_4: "NA" }));
  assert.throws(() => flat(1, { bias_1: "NA" }));
  assert.throws(() => flat(1, { bias_1: 4 }));
  assert.throws(() => flat(1, { bias_1: undefined }));
  assert.throws(() => flat(1, { extra_1: 1 } as never));
});

check("NA leaves the denominator", () => {
  const result = score(flat(0, { privacy_1: 3, privacy_2: 3, privacy_3: 3, privacy_4: "NA" }));
  assert.equal(result.pillarScores.privacy, 100);
});

check("modifiers apply and cap at 100", () => {
  const context: GovernanceContext = {
    ...plain,
    highImpactDomain: true,
    gdprApplicable: true,
    humanOversightLevel: "HUMAN_OUT_OF_THE_LOOP",
  };
  assert.deepEqual(score(flat(0), context, "PRODUCTION").pillarScores, {
    bias: 20, privacy: 10, transparency: 15, security: 5,
  });
  assert.equal(score(flat(3), context, "PRODUCTION").overallScore, 100);
});

check("single pillar >= 80 bumps to HIGH", () => {
  const severe = score(flat(0, { security_1: 3, security_2: 3, security_3: 3, security_4: 1 }));
  assert.equal(severe.pillarScores.security, 83);
  assert.equal(severe.riskLevel, "HIGH");
  assert.equal(severe.overrideApplied, true);
  assert.deepEqual(severe.overridePillars, ["security"]);
  const already = score(flat(3));
  assert.equal(already.riskLevel, "CRITICAL");
  assert.equal(already.overrideApplied, false);
});

check("org thresholds used when valid, defaults otherwise", () => {
  const custom = { low: 10, medium: 20, high: 30, critical: 40 };
  assert.deepEqual(resolveRiskThresholds({ riskThresholds: custom }), custom);
  assert.equal(resolveRiskThresholds({ riskThresholds: { low: 90 } }).high, 60);
  assert.equal(resolveRiskThresholds(null).critical, 80);
});

const assessedAt = new Date("2026-01-01T00:00:00Z");
const rules = (value: number, context = plain) =>
  generateMitigations({
    pillarScores: { bias: value, privacy: value, transparency: value, security: value },
    governanceContext: context,
    assessedAt,
  });
const ids = (value: number, context = plain) => rules(value, context).map((m) => m.details.ruleId);

check("one tier per pillar, plus out-of-loop", () => {
  assert.deepEqual(ids(39), []);
  assert.deepEqual(ids(50), ["BIAS_MED", "PRIV_MED", "TRANS_MED", "SEC_MED"]);
  assert.deepEqual(ids(60), ["BIAS_HIGH", "PRIV_HIGH", "TRANS_HIGH", "SEC_HIGH"]);
  assert.deepEqual(ids(50, { ...plain, handlesPersonalData: true }), [
    "BIAS_MED", "PRIV_HIGH", "TRANS_MED", "SEC_MED",
  ]);
  assert.ok(ids(50, { ...plain, humanOversightLevel: "HUMAN_OUT_OF_THE_LOOP" }).includes("BIAS_OUT_OF_LOOP"));
});

check("GDPR tag only when GDPR applies", () => {
  const tags = (context: GovernanceContext) =>
    rules(60, context).find((m) => m.category === "PRIVACY")!.assignment.complianceTags;
  assert.deepEqual(tags(plain), ["Data Privacy"]);
  assert.deepEqual(tags({ ...plain, gdprApplicable: true }), ["GDPR"]);
});

check("priorities and due dates", () => {
  const [bias] = rules(80);
  assert.equal(bias.priority, "CRITICAL");
  assert.equal(bias.dueDate.toISOString(), "2026-01-08T00:00:00.000Z");
});

check("dedup by ruleId unless the old item is retired", () => {
  const generated = rules(60);
  const existing = [
    { status: "ACCEPTED_RISK" as const, details: generated[0].details },
    { status: "COMPLETED" as const, details: generated[1].details },
  ];
  assert.deepEqual(
    dedupeMitigations(generated, existing).map((m) => m.details.ruleId),
    ["PRIV_HIGH", "TRANS_HIGH", "SEC_HIGH"],
  );
});

check("overdue ignores closed statuses", () => {
  const dueDate = new Date("2020-01-01");
  assert.equal(isMitigationOverdue({ dueDate, status: "OPEN" }), true);
  assert.equal(isMitigationOverdue({ dueDate, status: "ACCEPTED_RISK" }), false);
  assert.equal(isMitigationOverdue({ dueDate: null, status: "OPEN" }), false);
});

check("maturity edge cases", () => {
  const empty = governanceMaturity({ totalSystems: 0, assessedSystems: 0, activeMitigations: 0, closedMitigations: 0 });
  assert.equal(empty.score, 0);
  const clean = governanceMaturity({ totalSystems: 2, assessedSystems: 2, activeMitigations: 0, closedMitigations: 0 });
  assert.deepEqual([clean.score, clean.band], [100, "Mature"]);
});

check("PATCH schema rejects engine-controlled fields", () => {
  for (const key of ["status", "riskLevel", "overallRiskScore"]) {
    assert.equal(UpdateAiSystemSchema.safeParse({ name: "New name", [key]: "x" }).success, false);
  }
});

check("partial governanceContext does not wipe arrays", () => {
  const stored = { ...plain, dataCategories: ["Health data"], subprocessors: ["Host"] };
  const { governanceContext } = UpdateAiSystemSchema.parse({
    governanceContext: { highImpactDomain: true },
  });
  assert.deepEqual(governanceContext, { highImpactDomain: true });
  const merged = GovernanceContextSchema.parse({ ...stored, ...governanceContext });
  assert.deepEqual(merged.dataCategories, ["Health data"]);
  assert.deepEqual(merged.subprocessors, ["Host"]);
});

check("preview waits for complete pillars and never shows NaN", () => {
  const input = { governanceContext: plain, deploymentStage: "PROTOTYPE" as const };
  const empty = previewAssessment({ ...input, answers: {} });
  assert.deepEqual([empty.pillarScores, empty.result], [{}, null]);
  const some = previewAssessment({
    ...input,
    answers: { bias_1: 3, bias_2: 3, bias_3: 3, bias_4: 3, privacy_1: 2 },
  });
  assert.deepEqual(some.pillarScores, { bias: 100 });
  assert.equal(some.result, null);
  assert.equal(previewAssessment({ ...input, answers: flat(3) }).result?.riskLevel, "CRITICAL");
  assert.throws(() => score({ bias_1: 2 } as never));
});

console.log(`\n${passed} checks passed`);
