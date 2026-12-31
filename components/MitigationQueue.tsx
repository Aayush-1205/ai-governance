"use client";

import { MitigationStatus } from "@prisma/client";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useId, useRef, useState } from "react";
import {
  keys,
  useMitigationsQuery,
  useSystemsQuery,
  type Initial,
} from "@/hooks/use-governance-queries";
import type { MitigationList, SystemList } from "@/lib/api-types";
import { label } from "@/lib/format";
import { PILLARS } from "@/lib/governance/scoring";
import { toMitigationRow } from "@/lib/mitigation-rows";
import { applyView, DEFAULT_VIEW, FILTER_KEYS, PAGE_SIZES, SORTS, type Sort } from "@/lib/mitigation-view";
import { parseView, serializeView, useUiStore } from "@/store/use-ui-store";
import { FilterChips } from "./FilterChips";
import { FilterSelect } from "./FilterSelect";
import { MitigationTable, useStatusFocus } from "./MitigationTable";
import { Pagination } from "./Pagination";
import { QueueSkeleton } from "./Skeletons";
import { ErrorCard } from "./States";
import { EmptyState } from "./Surface";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { Checkbox } from "./ui/checkbox";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { linkClass } from "./ui/styles";

const PATH = "/mitigations";
const PRIORITIES = ["CRITICAL", "HIGH", "MEDIUM", "LOW"];
const SORT_TEXT: Record<Sort, string> = {
  due: "Due date, soonest",
  priority: "Priority, highest",
  system: "System name",
};
const same = (value: string) => value;
const unique = (values: string[]) => [...new Set(values)].sort();

// The filters live in the store for instant updates and in the URL for sharing.
function useViewUrlSync() {
  const view = useUiStore((s) => s.mitigationView);

  useEffect(() => {
    const { search } = window.location;
    const store = useUiStore.getState();
    // A link with filters wins; a plain link returns to what was last shown.
    if (search || !store.mitigationView) store.setMitigationView(parseView(new URLSearchParams(search)));
  }, []);

  useEffect(() => {
    const current = useUiStore.getState().mitigationView;
    if (!current || window.location.pathname !== PATH) return;
    const query = serializeView(current);
    window.history.replaceState(null, "", query ? `${PATH}?${query}` : PATH);
  }, [view]);

  return view;
}

export function MitigationQueue({
  initial,
}: {
  initial?: { mitigations: Initial<MitigationList>; systems: Initial<SystemList> };
}) {
  const view = useViewUrlSync();
  const update = useUiStore((s) => s.updateMitigationView);
  const list = useMitigationsQuery({}, initial?.mitigations);
  const systems = useSystemsQuery({}, initial?.systems).data ?? [];
  const { message, root, summary, onUpdated } = useStatusFocus(list.data);
  const pane = useRef<HTMLDivElement>(null);
  const searchId = useId();
  const overdueId = useId();
  // Phones show only the search box until asked.
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    pane.current?.scrollTo({ top: 0 });
  }, [view?.page, view?.pageSize]);

  if (!list.data) {
    if (list.error) return <ErrorCard message={list.error.message} onRetry={() => list.refetch()} />;
    return <QueueSkeleton />;
  }
  // The URL has not been read yet, so showing rows now would flash them unfiltered.
  if (!view) return <QueueSkeleton />;

  const all = list.data.map(toMitigationRow);
  if (all.length === 0) {
    return (
      <EmptyState title="No mitigations yet">
        Mitigations are created when an assessment crosses a risk threshold.
      </EmptyState>
    );
  }

  const { rows, total, page, pageCount, start } = applyView(all, view);
  const systemName = (id: string) => systems.find((s) => s.id === id)?.name ?? "Unknown system";
  const clear = () => update({ ...DEFAULT_VIEW, sort: view.sort, pageSize: view.pageSize });
  const set = (key: "status" | "priority" | "category" | "system" | "owner" | "tag") => (value: string) =>
    update({ [key]: value });

  const chips = FILTER_KEYS.filter((key) => view[key]).map((key) => ({
    key,
    text: {
      search: `Search: ${view.search}`,
      status: `Status: ${label(view.status || "OPEN")}`,
      priority: `Priority: ${label(view.priority || "LOW")}`,
      category: `Pillar: ${label(view.category || "BIAS")}`,
      system: `System: ${systemName(view.system)}`,
      owner: `Owner: ${view.owner}`,
      tag: `Tag: ${view.tag}`,
      overdue: "Overdue only",
    }[key],
    remove: () => update({ [key]: DEFAULT_VIEW[key] }),
  }));

  return (
    <div ref={root} className="flex flex-col gap-3 pinned:min-h-0 pinned:flex-1">
      {list.error && <ErrorCard title="Showing saved data" message={list.error.message} onRetry={() => list.refetch()} />}

      <Card className="gap-2 overflow-visible p-3">
        <div className="grid items-end gap-2 sm:grid-cols-2 lg:grid-cols-5">
          <div className="grid min-w-0 gap-1 lg:col-span-2">
            <Label htmlFor={searchId} className="text-xs font-normal text-muted-foreground">
              Search title, recommendation or system
            </Label>
            <Input id={searchId} type="search" value={view.search} onChange={(e) => update({ search: e.target.value })} />
          </div>
          <Button
            variant="outline"
            className="sm:hidden"
            aria-expanded={showFilters}
            onClick={() => setShowFilters((open) => !open)}
          >
            {showFilters ? "Hide filters" : "Filters and sorting"}
          </Button>
          <div className={showFilters ? "contents" : "hidden sm:contents"}>
          <FilterSelect name="Status" value={view.status} options={Object.values(MitigationStatus)} onChange={set("status")} />
          <FilterSelect name="Priority" value={view.priority} options={PRIORITIES} onChange={set("priority")} />
          <FilterSelect name="Pillar" value={view.category} options={PILLARS.map((p) => p.toUpperCase())} onChange={set("category")} />
          <FilterSelect name="System" value={view.system} options={systems.map((s) => s.id)} text={systemName} onChange={set("system")} />
          <FilterSelect name="Owner role" value={view.owner} options={unique(all.map((m) => m.ownerRole))} text={same} onChange={set("owner")} />
          <FilterSelect name="Compliance tag" value={view.tag} options={unique(all.flatMap((m) => m.tags))} text={same} onChange={set("tag")} />
          <FilterSelect
            name="Sort by"
            value={view.sort}
            options={SORTS}
            text={(sort) => SORT_TEXT[sort as Sort]}
            allLabel={null}
            onChange={(sort) => update({ sort: sort as Sort })}
          />
          <div className="flex h-9 items-center gap-2 pointer-coarse:h-11">
            <Checkbox id={overdueId} checked={view.overdue} onCheckedChange={(value) => update({ overdue: value === true })} />
            <Label htmlFor={overdueId} className="font-normal">
              Overdue only
            </Label>
          </div>
          </div>
        </div>
        <FilterChips chips={chips} onClear={clear} />
      </Card>

      <Card className="gap-0 overflow-hidden p-0 pinned:min-h-0 pinned:flex-1">
        <div ref={pane} role="region" aria-label="Mitigation table" tabIndex={0} className="relative overflow-auto pinned:min-h-0 pinned:flex-1">
          {total === 0 ? (
            <div className="p-4">
              <EmptyState title="No mitigations match these filters">
                <button type="button" onClick={clear} className={linkClass}>
                  Clear filters
                </button>
              </EmptyState>
            </div>
          ) : (
            <MitigationTable rows={rows} showSystem scroll onUpdated={onUpdated} />
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-2">
          <p ref={summary} tabIndex={-1} role="status" className="text-xs text-muted-foreground">
            Showing {total === 0 ? 0 : start + 1}-{start + rows.length} of {total} mitigations
            <span className="sr-only">. {message}</span>
          </p>
          <div className="flex items-center gap-2">
            <span aria-hidden className="text-xs text-muted-foreground">Rows per page</span>
            <div className="w-20 [&_label]:sr-only">
              <FilterSelect
                name="Rows per page"
                value={String(view.pageSize)}
                options={PAGE_SIZES.map(String)}
                text={same}
                allLabel={null}
                onChange={(size) => update({ pageSize: Number(size) })}
              />
            </div>
          </div>
          <Pagination page={page} pageCount={pageCount} onChange={(next) => update({ page: next })} />
        </div>
      </Card>
    </div>
  );
}

export function QueueFallback() {
  const client = useQueryClient();
  return client.getQueryData([...keys.mitigations, {}]) ? <MitigationQueue /> : <QueueSkeleton />;
}
