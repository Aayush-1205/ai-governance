"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { formatDate, label } from "@/lib/format";
import type { MitigationRow } from "@/lib/mitigation-rows";
import { MitigationStatusControl } from "./MitigationStatusControl";
import { PriorityBadge, Tag } from "./RiskBadge";
import { recordLinkClass, scrollTable, table } from "./ui/styles";

// After a status change the refreshed row can replace its control or leave the
// filtered list. Put focus back on it, or on the result count.
export function useStatusFocus(rows: unknown) {
  const [message, setMessage] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const summary = useRef<HTMLParagraphElement>(null);
  const changed = useRef<string | null>(null);

  useEffect(() => {
    const id = changed.current;
    if (!id) return;
    changed.current = null;
    if (document.activeElement && document.activeElement !== document.body) return;
    const control = root.current?.querySelector<HTMLElement>(`[data-status-control="${id}"]`);
    (control ?? summary.current)?.focus();
  }, [rows, message]);

  const onUpdated = (id: string, text: string) => {
    changed.current = id;
    setMessage(text);
  };
  return { message, root, summary, onUpdated };
}

// "scroll" keeps real columns under a fixed header; otherwise narrow containers
// reflow each row into a labelled block.
export function MitigationTable({
  rows,
  showSystem = false,
  scroll = false,
  onUpdated,
}: {
  rows: MitigationRow[];
  showSystem?: boolean;
  scroll?: boolean;
  onUpdated: (id: string, message: string) => void;
}) {
  const style = scroll ? scrollTable : table;
  const headings = ["Mitigation", ...(showSystem ? ["System"] : []), "Pillar", "Priority", "Owner", "Due", "Tags", "Status"];

  return (
    <table className={style.root}>
      <thead className={style.head}>
        <tr>
          {headings.map((heading) => (
            <th key={heading} scope="col" className={style.th}>
              {heading}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className={style.body}>
        {rows.map((m) => (
          <tr key={m.id} className={style.row}>
            <td data-label="Mitigation" className={style.cell}>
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
              <td data-label="System" className={`${style.cell} @4xl:min-w-[180px]`}>
                {m.system && (
                  <Link href={`/systems/${m.system.id}`} className={recordLinkClass}>
                    {m.system.name}
                  </Link>
                )}
              </td>
            )}
            <td data-label="Pillar" className={style.cell}>{label(m.category)}</td>
            <td data-label="Priority" className={style.cell}>
              <PriorityBadge priority={m.priority} />
            </td>
            <td data-label="Owner" className={`${style.cell} whitespace-nowrap`}>{m.ownerRole}</td>
            <td data-label="Due" className={style.cell}>
              <span className="grid justify-items-start gap-1.5 @max-4xl:justify-items-end">
                <span className="whitespace-nowrap">{formatDate(m.dueDate)}</span>
                {m.isOverdue && <Tag tone="danger">Overdue</Tag>}
              </span>
            </td>
            <td data-label="Tags" className={style.cell}>
              <span className="flex flex-wrap gap-1 @max-4xl:justify-end">
                {m.tags.map((tag) => (
                  <Tag key={tag}>{tag}</Tag>
                ))}
              </span>
            </td>
            <td data-label="Status" className={style.cell}>
              <MitigationStatusControl
                id={m.id}
                status={m.status}
                title={m.title}
                onUpdated={(text) => onUpdated(m.id, text)}
              />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
