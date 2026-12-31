import { connection } from "next/server";
import { Suspense } from "react";
import { ActivityList } from "@/src/components/ActivityList";
import { MaturityCard } from "@/src/components/MaturityCard";
import { RiskDistributionChart } from "@/src/components/RiskDistributionChart";
import { SystemsTable } from "@/src/components/SystemsTable";
import { PageHeader, Skeleton, Surface } from "@/src/components/Surface";
import { Card } from "@/src/components/ui/card";
import { getWorkspaceContext } from "@/src/lib/auth/context";
import { getDashboardData, listAiSystems } from "@/src/lib/governance/queries";

export default function OverviewPage() {
  return (
    <>
      <PageHeader title="Overview">AI systems in this workspace, their risk, and the work still open.</PageHeader>
      <Suspense fallback={<Skeleton blocks={["h-36", "h-24", "h-64", "h-80"]} />}>
        <Dashboard />
      </Suspense>
    </>
  );
}

function Stat({ name, value, note }: { name: string; value: number; note: string }) {
  return (
    <Card className="gap-0 p-4">
      <dt className="text-muted-foreground">{name}</dt>
      <dd className="text-4xl font-semibold tabular-nums">{value}</dd>
      <dd className="text-xs text-muted-foreground">{note}</dd>
    </Card>
  );
}

async function Dashboard() {
  await connection();
  const { organizationId } = await getWorkspaceContext();
  const [data, systems] = await Promise.all([
    getDashboardData(organizationId),
    listAiSystems(organizationId),
  ]);
  const { riskLevels, mitigations } = data;

  return (
    <div className="grid gap-6">
      <MaturityCard maturity={data.maturity} />

      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat name="Total systems" value={data.totalSystems} note="Registered and not deleted" />
        <Stat
          name="Assessed systems"
          value={data.assessedSystems}
          note={`${data.totalSystems - data.assessedSystems} not yet assessed`}
        />
        <Stat
          name="High or critical risk"
          value={riskLevels.HIGH + riskLevels.CRITICAL}
          note={`${riskLevels.CRITICAL} critical`}
        />
        <Stat name="Open mitigations" value={mitigations.open} note={`${mitigations.overdue} overdue`} />
      </dl>

      <div className="grid items-stretch gap-6 lg:grid-cols-[3fr_2fr]">
        <Surface title="Risk distribution">
          <RiskDistributionChart counts={riskLevels} />
        </Surface>
        <Surface title="Recent audit activity">
          <ActivityList items={data.recentActivity.slice(0, 5)} />
        </Surface>
      </div>

      <Surface title="Registered AI systems">
        <SystemsTable
          systems={systems.map((s) => ({
            id: s.id,
            name: s.name,
            department: s.department,
            systemType: s.systemType,
            deploymentStage: s.deploymentStage,
            status: s.status,
            riskLevel: s.riskLevel,
            overallRiskScore: s.overallRiskScore,
          }))}
        />
      </Surface>
    </div>
  );
}
