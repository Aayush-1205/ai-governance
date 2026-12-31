import { Card } from "./ui/card";

export function Surface({
  title,
  action,
  children,
  className = "",
}: {
  title?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Card className={`min-w-0 gap-3 overflow-visible p-4 ${className}`}>
      {title && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">{title}</h2>
          {action}
        </div>
      )}
      <div className="min-w-0 flex-1">{children}</div>
    </Card>
  );
}

export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-md border border-dashed border-line-strong p-6 text-center">
      <p className="font-medium">{title}</p>
      {children && <div className="mt-1 text-muted-foreground">{children}</div>}
    </div>
  );
}

export function PageHeader({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-semibold">{title}</h1>
      {children && <p className="mt-1 max-w-2xl text-muted-foreground">{children}</p>}
    </div>
  );
}

// Blocks sized like the content they stand in for.
export function Skeleton({ blocks }: { blocks: string[] }) {
  return (
    <div role="status" className="grid gap-6">
      <span className="sr-only">Loading</span>
      {blocks.map((height, i) => (
        <div key={i} aria-hidden className={`animate-pulse rounded-xl bg-muted ${height}`} />
      ))}
    </div>
  );
}
