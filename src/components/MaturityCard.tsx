import type { governanceMaturity } from "@/src/lib/governance/maturity";
import { LedgerBars } from "./LedgerBars";
import { Surface } from "./Surface";

export function MaturityCard({ maturity }: { maturity: ReturnType<typeof governanceMaturity> }) {
  const parts = [
    { label: "Coverage", value: maturity.coverage },
    { label: "Closure", value: maturity.closure },
  ];
  return (
    <Surface title="Governance maturity">
      <div className="grid items-center gap-4 md:grid-cols-4">
        <p>
          <span className="text-4xl font-semibold tabular-nums">{maturity.score}%</span>
          <span className="ml-2 font-medium">{maturity.band}</span>
        </p>
        <div className="md:col-span-3">
          <LedgerBars
            rows={parts.map((part) => ({ ...part, text: `${part.value}%`, fill: "var(--brand)" }))}
          />
        </div>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        Half is coverage (systems assessed), half is closure (mitigations completed or accepted).
      </p>
    </Surface>
  );
}
