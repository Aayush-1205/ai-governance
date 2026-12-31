"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Boxes, ClipboardCheck, ListTodo, TriangleAlert } from "lucide-react";
import Link from "next/link";
import {
  keys,
  useDashboardQuery,
  useSystemsQuery,
  type Initial,
} from "@/hooks/use-governance-queries";
import type { DashboardData, SystemList } from "@/lib/api-types";
import { ActivityList } from "./ActivityList";
import { MaturityCard } from "./MaturityCard";
import { NeedsAttention } from "./NeedsAttention";
import { RiskDistributionChart } from "./RiskDistributionChart";
import { DashboardSkeleton } from "./Skeletons";
import { ErrorCard } from "./States";
import { Surface } from "./Surface";
import { SystemsTable } from "./SystemsTable";
import { Card } from "./ui/card";

function Kpi({
  name,
  value,
  note,
  Icon,
  href,
}: {
  name: string;
  value: string | number;
  note: string;
  Icon: typeof Boxes;
  href?: string;
}) {
  const card = (
    <Card className={`h-full gap-1 p-4 ${href ? "hover:bg-muted" : ""}`}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-muted-foreground">{name}</p>
        <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-brand-soft">
          <Icon aria-hidden className="size-4" />
        </span>
      </div>
      <p className="text-4xl font-semibold tabular-nums">{value}</p>
      <p className="text-xs text-muted-foreground">{note}</p>
    </Card>
  );
  return href ? (
    <Link href={href} className="rounded-xl">
      {card}
    </Link>
  ) : (
    card
  );
}

export function DashboardView({
  initial,
}: {
  initial?: { dashboard: Initial<DashboardData>; systems: Initial<SystemList> };
}) {
  const dashboard = useDashboardQuery(initial?.dashboard);
  const inventory = useSystemsQuery({}, initial?.systems);
  const data = dashboard.data;
  const systems = inventory.data;
  const error = dashboard.error ?? inventory.error;
  const retry = () => {
    void dashboard.refetch();
    void inventory.refetch();
  };

  if (!data || !systems) return <ErrorCard message={error?.message} onRetry={retry} />;

  const { riskLevels, mitigations, totalSystems, assessedSystems } = data;

  return (
    <div className="grid gap-4">
      {error && <ErrorCard title="Showing saved data" message={error.message} onRetry={retry} />}

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Kpi name="Total systems" value={totalSystems} note="Registered and not deleted" Icon={Boxes} />
        <Kpi
          name="Assessed coverage"
          value={`${data.maturity.coverage}%`}
          note={`${assessedSystems} of ${totalSystems} assessed`}
          Icon={ClipboardCheck}
        />
        <Kpi
          name="High or critical risk"
          value={riskLevels.HIGH + riskLevels.CRITICAL}
          note={`${riskLevels.CRITICAL} critical`}
          Icon={TriangleAlert}
        />
        <Kpi
          name="Open mitigations"
          value={mitigations.open}
          note={`${mitigations.overdue} overdue`}
          Icon={ListTodo}
          href="/mitigations"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-12">
        <MaturityCard maturity={data.maturity} className="xl:col-span-5" />
        <NeedsAttention mitigations={data.topMitigations} systems={systems} className="xl:col-span-7" />
      </div>

      <div className="grid gap-4 xl:grid-cols-12">
        <Surface title="Risk distribution" className="xl:col-span-7">
          <RiskDistributionChart counts={riskLevels} openByPillar={data.openByPillar} />
        </Surface>
        <Surface title="Recent audit activity" className="xl:col-span-5">
          <ActivityList items={data.recentActivity.slice(0, 4)} />
        </Surface>
      </div>

      <Surface title="Registered AI systems">
        <SystemsTable systems={systems} />
      </Surface>
    </div>
  );
}

// While the server renders a revisit, show what is already cached.
export function DashboardFallback() {
  const client = useQueryClient();
  const cached = client.getQueryData(keys.dashboard) && client.getQueryData([...keys.systems, {}]);
  return cached ? <DashboardView /> : <DashboardSkeleton />;
}
