import { SINGLE_PILLAR_OVERRIDE_SCORE } from "@/src/lib/governance/scoring";
import { Surface } from "./Surface";

// Mirrors the modifiers in scoreAssessment (src/lib/governance/scoring.ts).
const MODIFIERS = [
  { input: "High-impact domain", effect: "Bias +10, transparency +5" },
  { input: "Human out of the loop", effect: "Bias +10, transparency +10" },
  { input: "Personal data or GDPR", effect: "Privacy +10 (once, even if both apply)" },
  { input: "Limited rollout, production or monitoring", effect: "Security +5" },
];

export function RiskGuide() {
  return (
    <Surface title="How risk is calculated" className="lg:sticky lg:top-4">
      <p className="text-muted-foreground">
        Each assessment scores four pillars from 0 to 100. These details then add points.
      </p>
      <dl className="mt-3 grid gap-2">
        {MODIFIERS.map(({ input, effect }) => (
          <div key={input} className="border-b border-border/60 pb-2">
            <dt className="font-medium">{input}</dt>
            <dd className="text-muted-foreground">{effect}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs text-muted-foreground">
        Overall score: privacy 30%, bias 25%, security 25%, transparency 20%. Any pillar at{" "}
        {SINGLE_PILLAR_OVERRIDE_SCORE} or more raises the system to at least high risk.
      </p>
    </Surface>
  );
}
