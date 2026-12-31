import { connection } from "next/server";
import { Suspense } from "react";
import { DashboardFallback, DashboardView } from "@/components/DashboardView";
import { PageHeader } from "@/components/Surface";
import { getWorkspaceContext } from "@/lib/auth/context";
import { getDashboardData, listAiSystems } from "@/lib/governance/queries";
import { snapshot } from "@/lib/json";

export default function OverviewPage() {
  return (
    <>
      <PageHeader title="Overview">AI systems in this workspace, their risk, and the work still open.</PageHeader>
      <Suspense fallback={<DashboardFallback />}>
        <Dashboard />
      </Suspense>
    </>
  );
}

async function Dashboard() {
  await connection();
  const { organizationId } = await getWorkspaceContext();
  const [data, systems] = await Promise.all([
    getDashboardData(organizationId),
    listAiSystems(organizationId),
  ]);
  return (
    <DashboardView initial={{ dashboard: snapshot(data), systems: snapshot(systems) }} />
  );
}
