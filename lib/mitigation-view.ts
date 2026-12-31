// Filters, sorting and paging of the mitigation queue, and their URL form.
import type { MitigationRow } from "./mitigation-rows";

export const PAGE_SIZES = [5, 10, 25, 50] as const;
export const SORTS = ["due", "priority", "system"] as const;
export type Sort = (typeof SORTS)[number];

export type MitigationView = {
  search: string;
  status: string;
  priority: string;
  category: string;
  system: string;
  owner: string;
  tag: string;
  overdue: boolean;
  sort: Sort;
  page: number;
  pageSize: number;
};

export const DEFAULT_VIEW: MitigationView = {
  search: "",
  status: "",
  priority: "",
  category: "",
  system: "",
  owner: "",
  tag: "",
  overdue: false,
  sort: "due",
  page: 1,
  pageSize: 10,
};

export const FILTER_KEYS = ["search", "status", "priority", "category", "system", "owner", "tag", "overdue"] as const;
const TEXT_KEYS = ["search", "status", "priority", "category", "system", "owner", "tag"] as const;

export function parseView(params: URLSearchParams): MitigationView {
  const view = { ...DEFAULT_VIEW };
  for (const key of TEXT_KEYS) view[key] = params.get(key) ?? "";
  view.overdue = params.get("overdue") === "1";
  const sort = params.get("sort") as Sort;
  if (SORTS.includes(sort)) view.sort = sort;
  const page = Number(params.get("page"));
  if (Number.isInteger(page) && page > 0) view.page = page;
  const pageSize = Number(params.get("pageSize"));
  if ((PAGE_SIZES as readonly number[]).includes(pageSize)) view.pageSize = pageSize;
  return view;
}

// Only what differs from the default, so a plain visit keeps a plain URL.
export function serializeView(view: MitigationView) {
  const params = new URLSearchParams();
  for (const key of [...TEXT_KEYS, "sort", "page", "pageSize"] as const) {
    if (view[key] !== DEFAULT_VIEW[key]) params.set(key, String(view[key]));
  }
  if (view.overdue) params.set("overdue", "1");
  return params.toString();
}

const RANK: Record<string, number> = { URGENT: 0, CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };
const due = (row: MitigationRow) => (row.dueDate ? Date.parse(row.dueDate) : Infinity);

export function applyView(rows: MitigationRow[], view: MitigationView) {
  const term = view.search.trim().toLowerCase();
  const matches = rows.filter(
    (m) =>
      (!term || `${m.title} ${m.recommendation} ${m.system?.name ?? ""}`.toLowerCase().includes(term)) &&
      // "Overdue" comes from the due date; no record is stored with that status.
      (!view.status || (view.status === "OVERDUE" ? m.isOverdue : m.status === view.status)) &&
      (!view.priority || RANK[m.priority] === RANK[view.priority]) &&
      (!view.category || m.category === view.category) &&
      (!view.system || m.system?.id === view.system) &&
      (!view.owner || m.ownerRole === view.owner) &&
      (!view.tag || m.tags.includes(view.tag)) &&
      (!view.overdue || m.isOverdue),
  );
  matches.sort((a, b) => {
    if (view.sort === "priority") return RANK[a.priority] - RANK[b.priority] || due(a) - due(b);
    if (view.sort === "system") return (a.system?.name ?? "").localeCompare(b.system?.name ?? "") || due(a) - due(b);
    return due(a) - due(b);
  });
  const pageCount = Math.max(1, Math.ceil(matches.length / view.pageSize));
  const page = Math.min(view.page, pageCount);
  const start = (page - 1) * view.pageSize;
  return { total: matches.length, rows: matches.slice(start, start + view.pageSize), page, pageCount, start };
}

// 1 … 4 5 6 … 12
export function pageItems(page: number, count: number): (number | "gap")[] {
  const shown = [...new Set([1, page - 1, page, page + 1, count])]
    .filter((n) => n >= 1 && n <= count)
    .sort((a, b) => a - b);
  return shown.flatMap((n, i) => {
    const step = i === 0 ? 1 : n - shown[i - 1];
    // A gap of exactly one page shows that page instead of an ellipsis.
    return step === 1 ? [n] : step === 2 ? [n - 1, n] : (["gap", n] as const);
  });
}
