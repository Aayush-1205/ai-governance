import type { governanceMaturity } from "@/lib/governance/maturity";
import { LedgerBars } from "./LedgerBars";
import { Surface } from "./Surface";

export function MaturityCard({
  maturity,
  className,
}: {
  maturity: ReturnType<typeof governanceMaturity>;
  className?: string;
}) {
  const parts = [
    { label: "Coverage", value: maturity.coverage },
    { label: "Closure", value: maturity.closure },
  ];
  return (
    <Surface title="Governance maturity" className={className}>
      <div className="flex h-full flex-col justify-between gap-4">
        <div className="relative mx-auto size-36">
          <svg viewBox="0 0 120 120" aria-hidden className="size-full -rotate-90">
            <circle cx="60" cy="60" r="52" fill="none" stroke="var(--track)" strokeWidth="12" />
            <circle
              cx="60"
              cy="60"
              r="52"
              fill="none"
              stroke="var(--brand)"
              strokeWidth="12"
              pathLength="100"
              strokeDasharray={`${maturity.score} 100`}
            />
          </svg>
          <p className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-4xl font-semibold tabular-nums">{maturity.score}%</span>
            <span className="font-medium">{maturity.band}</span>
          </p>
        </div>
        <LedgerBars rows={parts.map((part) => ({ ...part, text: `${part.value}%`, fill: "var(--brand)" }))} />
        <p className="text-xs text-muted-foreground">
          Half is coverage (systems assessed), half is closure (mitigations completed or accepted).
        </p>
      </div>
    </Surface>
  );
}
