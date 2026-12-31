"use client";

import { MitigationStatus, Priority } from "@prisma/client";
import { useId, useState } from "react";
import { PILLARS } from "@/lib/governance/scoring";
import type { MitigationRow } from "@/lib/mitigation-rows";
import { FilterSelect } from "./FilterSelect";
import { MitigationTable, useStatusFocus } from "./MitigationTable";
import { EmptyState } from "./Surface";
import { Button } from "./ui/button";
import { Checkbox } from "./ui/checkbox";
import { Label } from "./ui/label";
import { linkClass } from "./ui/styles";

const NO_FILTERS = { status: "", priority: "", category: "", overdue: false };

// showSystem adds the system column used by the cross-system tracker.
export function MitigationList({ rows, showSystem = false }: { rows: MitigationRow[]; showSystem?: boolean }) {
  const [filters, setFilters] = useState(NO_FILTERS);
  const { message, root, summary, onUpdated } = useStatusFocus(rows);
  const overdueId = useId();
  const set = (key: keyof typeof NO_FILTERS) => (value: string | boolean) =>
    setFilters((current) => ({ ...current, [key]: value }));

  if (rows.length === 0) {
    return (
      <EmptyState title="No mitigations">
        Mitigations are created when an assessment crosses a risk threshold.
      </EmptyState>
    );
  }

  // "Overdue" comes from the due date; no record is stored with that status.
  const shown = rows.filter(
    (m) =>
      (!filters.status || (filters.status === "OVERDUE" ? m.isOverdue : m.status === filters.status)) &&
      (!filters.priority || m.priority === filters.priority) &&
      (!filters.category || m.category === filters.category) &&
      (!filters.overdue || m.isOverdue),
  );
  const filtered = Object.values(filters).some(Boolean);

  return (
    <div ref={root}>
      <div className="mb-3 grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <FilterSelect name="Status" value={filters.status} options={Object.values(MitigationStatus)} onChange={set("status")} />
        <FilterSelect name="Priority" value={filters.priority} options={Object.values(Priority)} onChange={set("priority")} />
        <FilterSelect name="Pillar" value={filters.category} options={PILLARS.map((p) => p.toUpperCase())} onChange={set("category")} />
        <div className="flex h-9 items-center gap-2 pointer-coarse:h-11">
          <Checkbox id={overdueId} checked={filters.overdue} onCheckedChange={(value) => set("overdue")(value === true)} />
          <Label htmlFor={overdueId} className="font-normal">
            Overdue only
          </Label>
        </div>
      </div>

      <div className="mb-2 flex min-h-9 items-center justify-between gap-2 text-xs text-muted-foreground">
        <p ref={summary} tabIndex={-1} role="status">
          Showing {shown.length} of {rows.length}. {message}
        </p>
        {filtered && (
          <Button variant="ghost" size="sm" onClick={() => setFilters(NO_FILTERS)}>
            Clear filters
          </Button>
        )}
      </div>

      {shown.length === 0 ? (
        <EmptyState title="No mitigations match these filters">
          <button type="button" onClick={() => setFilters(NO_FILTERS)} className={linkClass}>
            Clear filters
          </button>
        </EmptyState>
      ) : (
        <div className="@container">
          <MitigationTable rows={shown} showSystem={showSystem} onUpdated={onUpdated} />
        </div>
      )}
    </div>
  );
}
