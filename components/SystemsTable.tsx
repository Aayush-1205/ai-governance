"use client";

import { AssessmentStatus, DeploymentStage, RiskLevel } from "@prisma/client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId } from "react";
import { label } from "@/lib/format";
import { SystemTypeSchema } from "@/lib/schemas";
import { NO_SYSTEM_FILTERS, useUiStore, type SystemFilters } from "@/store/use-ui-store";
import { FilterChips } from "./FilterChips";
import { FilterSelect } from "./FilterSelect";
import { RiskBadge } from "./RiskBadge";
import { EmptyState } from "./Surface";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { linkClass, recordLinkClass, table } from "./ui/styles";

export type SystemRow = {
  id: string;
  name: string;
  department: string;
  systemType: string;
  deploymentStage: string;
  status: string;
  riskLevel: RiskLevel | null;
  overallRiskScore: number | null;
};

export function SystemsTable({ systems }: { systems: SystemRow[] }) {
  const router = useRouter();
  const filters = useUiStore((state) => state.systemFilters);
  const setFilters = useUiStore((state) => state.setSystemFilters);
  const searchId = useId();
  const set = (key: keyof SystemFilters) => (value: string) => setFilters({ [key]: value });

  if (systems.length === 0) {
    return (
      <EmptyState title="No systems registered">
        <Link href="/systems/new" className={linkClass}>
          Register the first AI system
        </Link>
      </EmptyState>
    );
  }

  const term = filters.search.trim().toLowerCase();
  const rows = systems.filter(
    (s) =>
      (!term || `${s.name} ${s.department}`.toLowerCase().includes(term)) &&
      (!filters.riskLevel || s.riskLevel === filters.riskLevel) &&
      (!filters.status || s.status === filters.status) &&
      (!filters.systemType || s.systemType === filters.systemType) &&
      (!filters.deploymentStage || s.deploymentStage === filters.deploymentStage),
  );
  const clear = () => setFilters(NO_SYSTEM_FILTERS);
  const chips = (Object.keys(filters) as (keyof SystemFilters)[])
    .filter((key) => filters[key])
    .map((key) => ({
      key,
      text: key === "search" ? `Search: ${filters.search}` : label(filters[key]),
      remove: () => set(key)(""),
    }));

  return (
    <>
      <div className="mb-3 grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(220px,2fr)_repeat(4,1fr)]">
        <div className="grid min-w-0 gap-1">
          <Label htmlFor={searchId} className="text-xs font-normal text-muted-foreground">
            Search name or department
          </Label>
          <Input id={searchId} type="search" value={filters.search} onChange={(e) => set("search")(e.target.value)} />
        </div>
        <FilterSelect name="Risk level" value={filters.riskLevel} options={Object.values(RiskLevel)} onChange={set("riskLevel")} />
        <FilterSelect name="Status" value={filters.status} options={Object.values(AssessmentStatus)} onChange={set("status")} />
        <FilterSelect name="System type" value={filters.systemType} options={SystemTypeSchema.options} onChange={set("systemType")} />
        <FilterSelect name="Deployment stage" value={filters.deploymentStage} options={Object.values(DeploymentStage)} onChange={set("deploymentStage")} />
      </div>

      <div className="mb-2 grid gap-2">
        <FilterChips chips={chips} onClear={clear} />
        <p role="status" className="text-xs text-muted-foreground">
          Showing {rows.length} of {systems.length} systems
        </p>
      </div>

      {rows.length === 0 ? (
        <EmptyState title="No systems match these filters">
          <button type="button" onClick={clear} className={linkClass}>
            Clear filters
          </button>
        </EmptyState>
      ) : (
        <div className="@container">
        <table className={table.root}>
          <thead className={table.head}>
            <tr>
              {["System", "Type", "Stage", "Status", "Risk"].map((heading) => (
                <th key={heading} scope="col" className={table.th}>
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className={table.body}>
            {rows.map((s) => (
              <tr
                key={s.id}
                className={`${table.row} cursor-pointer hover:bg-muted`}
                // A pointer shortcut; the name link is the keyboard route.
                onClick={(event) => {
                  if ((event.target as HTMLElement).closest("a") || window.getSelection()?.toString()) return;
                  router.push(`/systems/${s.id}`);
                }}
              >
                <td data-label="System" className={table.cell}>
                  <span className="min-w-0 @max-4xl:text-right">
                    <Link href={`/systems/${s.id}`} className={recordLinkClass}>
                      {s.name}
                    </Link>
                    <span className="block text-xs text-muted-foreground">{s.department}</span>
                  </span>
                </td>
                <td data-label="Type" className={table.cell}>{label(s.systemType)}</td>
                <td data-label="Stage" className={table.cell}>{label(s.deploymentStage)}</td>
                <td data-label="Status" className={table.cell}>{label(s.status)}</td>
                <td data-label="Risk" className={table.cell}>
                  <RiskBadge level={s.riskLevel} score={s.overallRiskScore} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      )}
    </>
  );
}
