import Link from "next/link";
import { formatDateTime, label } from "@/lib/format";
import { EmptyState } from "./Surface";
import { Separator } from "./ui/separator";
import { recordLinkClass } from "./ui/styles";

export type ActivityItem = {
  id: string;
  action: string;
  createdAt: Date | string;
  actor: { name: string } | null;
  entityName?: string;
  systemId?: string | null;
  systemName?: string;
  systemDeleted?: boolean;
};

export function ActivityList({ items }: { items: ActivityItem[] }) {
  if (items.length === 0) return <EmptyState title="No activity yet" />;

  return (
    <ol className="grid gap-2">
      {items.map((item, i) => (
        <li key={item.id} className="grid gap-2">
          {i > 0 && <Separator />}
          <div>
            {item.systemName &&
              (item.systemId && !item.systemDeleted ? (
                <Link href={`/systems/${item.systemId}`} className={recordLinkClass}>
                  {item.systemName}
                </Link>
              ) : (
                <span className="font-medium">
                  {item.systemName}
                  {item.systemDeleted && " (deleted)"}
                </span>
              ))}
            <p className="break-words">
              {label(item.action)}
              {item.entityName && item.entityName !== item.systemName && `: ${item.entityName}`}
            </p>
            <p className="text-xs text-muted-foreground">
              <time dateTime={new Date(item.createdAt).toISOString()}>{formatDateTime(item.createdAt)}</time>
              {item.actor && ` by ${item.actor.name}`}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
