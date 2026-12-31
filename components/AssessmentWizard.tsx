"use client";

import type { DeploymentStage } from "@prisma/client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { useSubmitAssessment } from "@/hooks/use-governance-queries";
import { label } from "@/lib/format";
import {
  ASSESSMENT_QUESTIONS,
  PILLARS,
  previewAssessment,
  type RiskThresholds,
} from "@/lib/governance/scoring";
import type { AssessmentAnswers, GovernanceContext, QuestionId } from "@/lib/schemas";
import { RiskBadge } from "./RiskBadge";
import { Surface } from "./Surface";
import { Button } from "./ui/button";
import { Label } from "./ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { linkClass } from "./ui/styles";
import { Textarea } from "./ui/textarea";

type Answers = Partial<Record<QuestionId, 0 | 1 | 2 | 3 | "NA">>;

const STEPS = [...PILLARS.map((p) => label(p.toUpperCase())), "Review and submit"];
const REVIEW = PILLARS.length;

export function AssessmentWizard({
  systemId,
  governanceContext,
  deploymentStage,
  riskThresholds,
}: {
  systemId: string;
  governanceContext: GovernanceContext;
  deploymentStage: DeploymentStage;
  riskThresholds: RiskThresholds;
}) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [notes, setNotes] = useState("");
  const [confidence, setConfidence] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const formId = useId();

  // Move focus to the new step's heading, but not on first load.
  useEffect(() => {
    if (moved.current) heading.current?.focus();
  }, [step]);

  const assessment = useSubmitAssessment(systemId);
  const preview = previewAssessment({
    answers: answers as Partial<AssessmentAnswers>,
    governanceContext,
    deploymentStage,
    riskThresholds,
  });
  const questions = ASSESSMENT_QUESTIONS.filter((q) => q.pillar === PILLARS[step]);
  const unanswered = ASSESSMENT_QUESTIONS.filter((q) => answers[q.id] === undefined);

  function go(next: number) {
    moved.current = true;
    setError("");
    setStep(next);
  }

  function next() {
    const missing = questions.find((q) => answers[q.id] === undefined);
    if (!missing) return go(step + 1);
    setError("Answer all four questions to continue.");
    document.getElementById(`${formId}-${missing.id}-0`)?.focus();
  }

  async function submit() {
    setSaving(true);
    setError("");
    const result = await assessment.mutateAsync({
      answers,
      ...(notes.trim() && { reviewerNotes: notes.trim() }),
      ...(confidence && { confidence }),
    });
    setSaving(false);
    if (!result.ok) {
      return setError(
        result.status === 409
          ? `${result.error} Your answers are kept, so you can submit again.`
          : Object.entries(result.details).map(([path, m]) => `${path}: ${m[0]}`).join(". ") || result.error,
      );
    }
    // Cache Components keeps this page mounted, so reset it for the next assessment.
    setAnswers({});
    setNotes("");
    setConfidence("");
    setStep(0);
    moved.current = false;
    router.push(`/systems/${systemId}`);
    router.refresh();
  }

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="grid gap-4">
        <nav aria-label="Assessment steps">
          <ol className="flex flex-wrap gap-1">
            {STEPS.map((name, i) => (
              <li key={name}>
                <Button
                  variant="ghost"
                  onClick={() => go(i)}
                  aria-current={i === step ? "step" : undefined}
                  className="border-border aria-[current=step]:border-brand aria-[current=step]:bg-brand-soft"
                >
                  {i + 1}. {name}
                </Button>
              </li>
            ))}
          </ol>
        </nav>

        <Surface>
          <h2 ref={heading} tabIndex={-1} className="mb-3 text-base font-semibold">
            {STEPS[step]}
          </h2>

          {step < REVIEW ? (
            <div className="grid gap-5">
              <p className="text-muted-foreground">0 is the lowest risk and 3 is the highest.</p>
              {questions.map((q) => (
                <fieldset key={q.id} className="grid gap-2 sm:grid-cols-2">
                  <legend className="mb-2 font-medium">{q.prompt}</legend>
                  {([0, 1, 2, 3, ...(q.allowNA ? (["NA"] as const) : [])] as const).map((value) => (
                    <label
                      key={value}
                      className="flex min-h-11 cursor-pointer items-start gap-2 rounded-md border border-input bg-inset p-3 hover:border-line-strong has-checked:border-brand has-checked:bg-brand-soft"
                    >
                      <input
                        id={`${formId}-${q.id}-${value}`}
                        type="radio"
                        name={`${formId}-${q.id}`}
                        checked={answers[q.id] === value}
                        onChange={() => {
                          setAnswers((current) => ({ ...current, [q.id]: value }));
                          setError("");
                        }}
                        className="mt-0.5"
                      />
                      <span>
                        <span className="font-semibold">{value === "NA" ? "N/A" : value}</span>{" "}
                        {value === "NA" ? "Not applicable (in-house model)" : q.options[value]}
                      </span>
                    </label>
                  ))}
                </fieldset>
              ))}
            </div>
          ) : (
            <div className="grid gap-4">
              {unanswered.length > 0 && (
                <p className="rounded-md bg-warn-bg p-3 text-warn-text">
                  {unanswered.length} of 16 questions are unanswered. First one:{" "}
                  <button
                    type="button"
                    onClick={() => go(PILLARS.indexOf(unanswered[0].pillar))}
                    className="underline"
                  >
                    {unanswered[0].prompt}
                  </button>
                </p>
              )}
              <dl className="grid gap-2">
                {ASSESSMENT_QUESTIONS.map((q) => {
                  const value = answers[q.id];
                  return (
                    <div key={q.id} className="grid gap-x-4 border-b border-border pb-2 sm:grid-cols-2">
                      <dt className="text-muted-foreground">{q.prompt}</dt>
                      <dd>
                        {value === undefined ? "Unanswered" : value === "NA" ? "Not applicable" : `${value}: ${q.options[value]}`}
                      </dd>
                    </div>
                  );
                })}
              </dl>
              <div className="grid gap-1">
                <Label htmlFor={`${formId}-notes`}>Reviewer notes (optional)</Label>
                <Textarea id={`${formId}-notes`} rows={3} maxLength={5000} value={notes} onChange={(e) => setNotes(e.target.value)} />
              </div>
              <div className="grid gap-1">
                <Label htmlFor={`${formId}-confidence`}>Confidence in these answers (optional)</Label>
                <Select value={confidence || "NONE"} onValueChange={(value) => setConfidence(value === "NONE" ? "" : value)}>
                  <SelectTrigger id={`${formId}-confidence`}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">Not stated</SelectItem>
                    <SelectItem value="LOW">Low</SelectItem>
                    <SelectItem value="MEDIUM">Medium</SelectItem>
                    <SelectItem value="HIGH">High</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {error && (
            <p role="alert" className="mt-4 text-danger-text">
              {error}
            </p>
          )}

          <div className="mt-4 flex justify-between gap-2">
            {step > 0 ? (
              <Button variant="outline" onClick={() => go(step - 1)}>
                Back
              </Button>
            ) : (
              <span />
            )}
            {step < REVIEW ? (
              <Button onClick={next}>Next: {STEPS[step + 1].toLowerCase()}</Button>
            ) : (
              <Button onClick={submit} disabled={saving || unanswered.length > 0}>
                {saving ? "Submitting" : "Submit assessment"}
              </Button>
            )}
          </div>
        </Surface>
      </div>

      <Surface title="Score preview" className="lg:sticky lg:top-4">
        <dl className="grid gap-2">
          {PILLARS.map((pillar) => (
            <div key={pillar} className="flex justify-between gap-2">
              <dt>{label(pillar.toUpperCase())}</dt>
              <dd className="font-medium tabular-nums">
                {preview.pillarScores[pillar] ?? <span className="font-normal text-muted-foreground">Incomplete</span>}
              </dd>
            </div>
          ))}
        </dl>
        <div className="mt-3 border-t border-border pt-3" role="status">
          {preview.result ? (
            <>
              <RiskBadge level={preview.result.riskLevel} score={preview.result.overallScore} />
              {preview.result.overrideApplied && (
                <p className="mt-2 text-xs">
                  Raised to high because {preview.result.overridePillars.join(" and ")} scored 80 or more.
                </p>
              )}
            </>
          ) : (
            <p className="text-muted-foreground">The overall score appears once all 16 questions are answered.</p>
          )}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Includes adjustments for this system&apos;s context and stage.{" "}
          <Link href={`/systems/${systemId}`} className={linkClass}>
            Back to system
          </Link>
        </p>
      </Surface>
    </div>
  );
}
