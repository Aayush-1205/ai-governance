import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { MitigationList } from "@/src/components/MitigationList";
import { PageHeader, Skeleton, Surface } from "@/src/components/Surface";
import { getWorkspaceContext } from "@/src/lib/auth/context";
import { listMitigations } from "@/src/lib/governance/queries";
import { toMitigationRow } from "@/src/lib/mitigation-rows";

export const metadata: Metadata = { title: "Mitigations" };

export default function MitigationsPage() {
  return (
    <>
      <PageHeader title="Mitigations">Actions raised by risk assessments, across all systems.</PageHeader>
      <Suspense fallback={<Skeleton blocks={["h-96"]} />}>
        <Tracker />
      </Suspense>
    </>
  );
}

async function Tracker() {
  await connection();
  const { organizationId } = await getWorkspaceContext();
  const mitigations = await listMitigations(organizationId);

  return (
    <Surface>
      <MitigationList rows={mitigations.map(toMitigationRow)} showSystem />
    </Surface>
  );
}
