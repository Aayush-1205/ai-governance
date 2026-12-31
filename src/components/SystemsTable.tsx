"use client";

import { AssessmentStatus, DeploymentStage, RiskLevel } from "@prisma/client";
import Link from "next/link";
import { useId, useState } from "react";
import { label } from "@/src/lib/format";
import { SystemTypeSchema } from "@/src/lib/schemas";
import { FilterSelect } from "./FilterSelect";
import { RiskBadge } from "./RiskBadge";
import { EmptyState } from "./Surface";
import { Button } from "./ui/button";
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

const NO_FILTERS = { search: "", riskLevel: "", status: "", systemType: "", deploymentStage: "" };

export function SystemsTable({ systems }: { systems: SystemRow[] }) {
  const [filters, setFilters] = useState(NO_FILTERS);
  const searchId = useId();
  const set = (key: keyof typeof NO_FILTERS) => (value: string) =>
    setFilters((current) => ({ ...current, [key]: value }));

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
  const filtered = Object.values(filters).some(Boolean);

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

      <div className="mb-2 flex min-h-9 items-center justify-between gap-2 text-xs text-muted-foreground">
        <p role="status">
          Showing {rows.length} of {systems.length} systems
        </p>
        {filtered && (
          <Button variant="ghost" size="sm" onClick={() => setFilters(NO_FILTERS)}>
            Clear filters
          </Button>
        )}
      </div>

      {rows.length === 0 ? (
        <EmptyState title="No systems match these filters" />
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
              <tr key={s.id} className={table.row}>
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
