import { RiskLevel } from "@prisma/client";
import { label } from "@/src/lib/format";
import { LedgerBars } from "./LedgerBars";
import { riskFill } from "./RiskBadge";
import { EmptyState } from "./Surface";

export function RiskDistributionChart({ counts }: { counts: Record<RiskLevel, number> }) {
  const levels = Object.values(RiskLevel);
  const total = levels.reduce((sum, level) => sum + counts[level], 0);

  if (total === 0) {
    return <EmptyState title="No assessed systems">Risk levels appear after the first assessment.</EmptyState>;
  }

  return (
    <>
      <LedgerBars
        max={Math.max(...levels.map((level) => counts[level]))}
        rows={levels.map((level) => ({
          label: label(level),
          value: counts[level],
          text: String(counts[level]),
          fill: riskFill(level),
        }))}
      />
      <p className="mt-3 text-xs text-muted-foreground">Number of assessed systems at each risk level.</p>
    </>
  );
}
