import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { MitigationQueue, QueueFallback } from "@/components/MitigationQueue";
import { PageHeader } from "@/components/Surface";
import { getWorkspaceContext } from "@/lib/auth/context";
import { listAiSystems, listMitigations } from "@/lib/governance/queries";
import { snapshot } from "@/lib/json";

export const metadata: Metadata = { title: "Mitigations" };

export default function MitigationsPage() {
  return (
    // 3rem is the content padding around this page.
    <div className="flex flex-col pinned:h-[calc(100cqh-3rem)]">
      <PageHeader title="Mitigations">Actions raised by risk assessments, across all systems.</PageHeader>
      <Suspense fallback={<QueueFallback />}>
        <Tracker />
      </Suspense>
    </div>
  );
}

async function Tracker() {
  await connection();
  const { organizationId } = await getWorkspaceContext();
  const [mitigations, systems] = await Promise.all([
    listMitigations(organizationId),
    listAiSystems(organizationId),
  ]);
  return (
    <MitigationQueue initial={{ mitigations: snapshot(mitigations), systems: snapshot(systems) }} />
  );
}
