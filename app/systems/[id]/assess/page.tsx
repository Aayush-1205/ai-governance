import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AssessmentWizard } from "@/src/components/AssessmentWizard";
import { PageHeader, Skeleton } from "@/src/components/Surface";
import { getWorkspaceContext } from "@/src/lib/auth/context";
import { getAiSystemDetail, getOrgRiskThresholds, getSystemTitle } from "@/src/lib/governance/queries";
import { GovernanceContextSchema } from "@/src/lib/schemas";

export async function generateMetadata({ params }: PageProps<"/systems/[id]/assess">): Promise<Metadata> {
  await connection();
  return { title: `Assess ${await getSystemTitle((await params).id)}` };
}

export default function AssessPage({ params }: PageProps<"/systems/[id]/assess">) {
  return (
    <Suspense fallback={<Skeleton blocks={["h-16", "h-12", "h-96"]} />}>
      <Assess params={params} />
    </Suspense>
  );
}

async function Assess({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const { organizationId } = await getWorkspaceContext();
  const [detail, riskThresholds] = await Promise.all([
    getAiSystemDetail(organizationId, id),
    getOrgRiskThresholds(organizationId),
  ]);
  if (!detail) notFound();

  return (
    <>
      <PageHeader title={`Assess ${detail.system.name}`}>
        16 questions across four pillars. Submitting saves a new version that cannot be edited.
      </PageHeader>
      <AssessmentWizard
        // A different system must never inherit another one's answers.
        key={id}
        systemId={id}
        governanceContext={GovernanceContextSchema.parse(detail.system.governanceContext)}
        deploymentStage={detail.system.deploymentStage}
        riskThresholds={riskThresholds}
      />
    </>
  );
}
