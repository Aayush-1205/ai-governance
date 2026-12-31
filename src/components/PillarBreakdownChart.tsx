import type { RiskLevel } from "@prisma/client";
import { label } from "@/src/lib/format";
import { PILLARS, type EnginePillarScores, type RiskThresholds } from "@/src/lib/governance/scoring";
import { LedgerBars } from "./LedgerBars";
import { riskFill } from "./RiskBadge";

function bandOf(score: number, t: RiskThresholds): RiskLevel {
  if (score >= t.critical) return "CRITICAL";
  if (score >= t.high) return "HIGH";
  if (score >= t.medium) return "MEDIUM";
  if (score >= t.low) return "LOW";
  return "MINIMAL";
}

export function PillarBreakdownChart({
  scores,
  thresholds,
}: {
  scores: EnginePillarScores;
  thresholds: RiskThresholds;
}) {
  return (
    <>
      <LedgerBars
        rows={PILLARS.map((pillar) => ({
          label: label(pillar.toUpperCase()),
          value: scores[pillar],
          text: String(scores[pillar]),
          fill: riskFill(bandOf(scores[pillar], thresholds)),
        }))}
      />
      <p className="mt-3 text-xs text-muted-foreground">
        Scores from 0 to 100. Higher means riskier. Bar colour follows the risk level thresholds.
      </p>
    </>
  );
}
