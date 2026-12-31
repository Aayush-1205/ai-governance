export type MaturityBand = "Initial" | "Developing" | "Managed" | "Mature";

// Half assessment coverage, half mitigation closure.
export function governanceMaturity({
  totalSystems,
  assessedSystems,
  activeMitigations, // excludes CANCELLED and SUPERSEDED
  closedMitigations, // COMPLETED or ACCEPTED_RISK
}: {
  totalSystems: number;
  assessedSystems: number;
  activeMitigations: number;
  closedMitigations: number;
}) {
  const coverage = totalSystems === 0 ? 0 : (assessedSystems / totalSystems) * 100;
  const allAssessed = totalSystems > 0 && assessedSystems === totalSystems;
  const closure =
    activeMitigations === 0
      ? allAssessed
        ? 100
        : 0
      : (closedMitigations / activeMitigations) * 100;
  const score = Math.round(0.5 * coverage + 0.5 * closure);
  const band: MaturityBand =
    score >= 75 ? "Mature" : score >= 50 ? "Managed" : score >= 25 ? "Developing" : "Initial";

  return { score, band, coverage: Math.round(coverage), closure: Math.round(closure) };
}
