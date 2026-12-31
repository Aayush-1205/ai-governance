import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { DetailSkeleton } from "@/components/Skeletons";
import { SystemDetailView } from "@/components/SystemDetailView";
import { getWorkspaceContext } from "@/lib/auth/context";
import { getSystemDetail, getSystemTitle } from "@/lib/governance/queries";
import { snapshot } from "@/lib/json";

export async function generateMetadata({ params }: PageProps<"/systems/[id]">): Promise<Metadata> {
  await connection();
  return { title: await getSystemTitle((await params).id) };
}

export default function SystemPage({ params }: PageProps<"/systems/[id]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const { organizationId } = await getWorkspaceContext();
  const detail = await getSystemDetail(organizationId, id);
  if (!detail) notFound();

  return <SystemDetailView key={id} id={id} initial={snapshot(detail)} />;
}
