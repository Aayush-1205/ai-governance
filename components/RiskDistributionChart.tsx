import { RiskLevel, type RiskPillar } from "@prisma/client";
import { label } from "@/lib/format";
import { PILLARS } from "@/lib/governance/scoring";
import { LedgerBars } from "./LedgerBars";
import { riskFill } from "./RiskBadge";
import { EmptyState } from "./Surface";

export function RiskDistributionChart({
  counts,
  openByPillar,
}: {
  counts: Record<RiskLevel, number>;
  openByPillar: Record<RiskPillar, number>;
}) {
  const levels = Object.values(RiskLevel);
  const total = levels.reduce((sum, level) => sum + counts[level], 0);

  if (total === 0) {
    return <EmptyState title="No assessed systems">Risk levels appear after the first assessment.</EmptyState>;
  }

  return (
    <div className="flex h-full flex-col justify-between gap-4">
      <LedgerBars
        max={Math.max(...levels.map((level) => counts[level]))}
        rows={levels.map((level) => ({
          label: label(level),
          value: counts[level],
          text: `${counts[level]} (${Math.round((counts[level] / total) * 100)}%)`,
          fill: riskFill(level),
        }))}
      />
      <div className="border-t pt-3">
        <h3 className="text-xs text-muted-foreground">Open mitigations by pillar</h3>
        <dl className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {PILLARS.map((name) => name.toUpperCase() as RiskPillar).map((pillar) => (
            <div key={pillar} className="rounded-md bg-muted px-2 py-1.5">
              <dt className="text-xs text-muted-foreground">{label(pillar)}</dt>
              <dd className="text-base font-semibold tabular-nums">{openByPillar[pillar]}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
