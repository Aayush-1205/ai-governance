"use client";

import { MitigationStatus, Priority } from "@prisma/client";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { formatDate, label } from "@/src/lib/format";
import { PILLARS } from "@/src/lib/governance/scoring";
import type { MitigationRow } from "@/src/lib/mitigation-rows";
import { FilterSelect } from "./FilterSelect";
import { MitigationStatusControl } from "./MitigationStatusControl";
import { PriorityBadge, Tag } from "./RiskBadge";
import { EmptyState } from "./Surface";
import { Button } from "./ui/button";
import { Checkbox } from "./ui/checkbox";
import { Label } from "./ui/label";
import { recordLinkClass, table } from "./ui/styles";

const NO_FILTERS = { status: "", priority: "", category: "", overdue: false };

// showSystem adds the system column used by the cross-system tracker.
export function MitigationList({ rows, showSystem = false }: { rows: MitigationRow[]; showSystem?: boolean }) {
  const [filters, setFilters] = useState(NO_FILTERS);
  const [message, setMessage] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const summary = useRef<HTMLParagraphElement>(null);
  const changed = useRef<string | null>(null);
  const overdueId = useId();
  const set = (key: keyof typeof NO_FILTERS) => (value: string | boolean) =>
    setFilters((current) => ({ ...current, [key]: value }));

  // After a status change the refreshed row can replace its control or leave the
  // filtered list. Put focus back on it, or on the result count.
  useEffect(() => {
    const id = changed.current;
    if (!id) return;
    changed.current = null;
    if (document.activeElement && document.activeElement !== document.body) return;
    const control = root.current?.querySelector<HTMLElement>(`[data-status-control="${id}"]`);
    (control ?? summary.current)?.focus();
  }, [rows]);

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
  const headings = ["Mitigation", ...(showSystem ? ["System"] : []), "Pillar", "Priority", "Owner", "Due", "Tags", "Status"];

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
        <EmptyState title="No mitigations match these filters" />
      ) : (
        <div className="@container">
          <table className={table.root}>
            <thead className={table.head}>
              <tr>
                {headings.map((heading) => (
                  <th key={heading} scope="col" className={table.th}>
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className={table.body}>
              {shown.map((m) => (
                <tr key={m.id} className={table.row}>
                  <td data-label="Mitigation" className={table.cell}>
                    <div className="min-w-0 @4xl:max-w-sm">
                      <p className="font-medium">{m.title}</p>
                      <details className="group mt-1 text-xs">
                        <summary className="inline-flex min-h-6 items-center text-muted-foreground underline underline-offset-4 hover:text-foreground pointer-coarse:min-h-10">
                          Details<span className="sr-only"> for {m.title}</span>
                        </summary>
                        <p className="mt-1 text-muted-foreground">{m.recommendation}</p>
                        {m.note && <p className="mt-1 break-words">Note: {m.note}</p>}
                      </details>
                    </div>
                  </td>
                  {showSystem && (
                    <td data-label="System" className={`${table.cell} @4xl:min-w-[180px]`}>
                      {m.system && (
                        <Link href={`/systems/${m.system.id}`} className={recordLinkClass}>
                          {m.system.name}
                        </Link>
                      )}
                    </td>
                  )}
                  <td data-label="Pillar" className={table.cell}>{label(m.category)}</td>
                  <td data-label="Priority" className={table.cell}>
                    <PriorityBadge priority={m.priority} />
                  </td>
                  <td data-label="Owner" className={`${table.cell} whitespace-nowrap`}>{m.ownerRole}</td>
                  <td data-label="Due" className={table.cell}>
                    <span className="grid justify-items-start gap-1.5 @max-4xl:justify-items-end">
                      <span className="whitespace-nowrap">{formatDate(m.dueDate)}</span>
                      {m.isOverdue && <Tag tone="danger">Overdue</Tag>}
                    </span>
                  </td>
                  <td data-label="Tags" className={table.cell}>
                    <span className="flex flex-wrap gap-1 @max-4xl:justify-end">
                      {m.tags.map((tag) => (
                        <Tag key={tag}>{tag}</Tag>
                      ))}
                    </span>
                  </td>
                  <td data-label="Status" className={table.cell}>
                    <MitigationStatusControl
                      id={m.id}
                      status={m.status}
                      title={m.title}
                      onUpdated={(text) => {
                        changed.current = m.id;
                        setMessage(text);
                      }}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
