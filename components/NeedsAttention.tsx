import Link from "next/link";
import type { DashboardData, SystemList } from "@/lib/api-types";
import { formatDate } from "@/lib/format";
import { PriorityBadge, Tag } from "./RiskBadge";
import { EmptyState, Surface } from "./Surface";
import { linkClass, recordLinkClass } from "./ui/styles";

export function NeedsAttention({
  mitigations,
  systems,
  className,
}: {
  mitigations: DashboardData["topMitigations"];
  systems: SystemList;
  className?: string;
}) {
  const reassess = systems.filter((s) => s.status === "NEEDS_REASSESSMENT");
  const top = mitigations.filter((m) => m.isOverdue || m.priority === "CRITICAL").slice(0, 5);

  return (
    <Surface
      title="Needs attention"
      className={className}
      action={
        <Link href="/mitigations?sort=priority" className={linkClass}>
          Open the queue
        </Link>
      }
    >
      {reassess.length === 0 && top.length === 0 ? (
        <EmptyState title="Nothing urgent">No overdue or critical work, and no system waiting for reassessment.</EmptyState>
      ) : (
        <ul className="divide-y divide-border/60">
          {reassess.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <Link href={`/systems/${s.id}`} className={recordLinkClass}>
                {s.name}
              </Link>
              <Tag tone="warn">Needs reassessment</Tag>
            </li>
          ))}
          {top.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div className="min-w-0 flex-1 basis-56">
                <Link href={`/systems/${m.system.id}`} className={recordLinkClass}>
                  {m.title}
                </Link>
                <p className="text-xs text-muted-foreground">
                  {m.system.name}, due {formatDate(m.dueDate)}
                </p>
              </div>
              <span className="flex gap-1.5">
                <PriorityBadge priority={m.priority} />
                {m.isOverdue && <Tag tone="danger">Overdue</Tag>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Surface>
  );
}
