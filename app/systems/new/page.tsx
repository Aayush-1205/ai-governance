import type { Metadata } from "next";
import { RiskGuide } from "@/src/components/RiskGuide";
import { PageHeader } from "@/src/components/Surface";
import { SystemForm } from "@/src/components/SystemForm";

export const metadata: Metadata = { title: "Register system" };

export default function NewSystemPage() {
  return (
    <>
      <PageHeader title="Register system">
        Add an AI system to the inventory. Its context shapes the risk score of every assessment.
      </PageHeader>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(260px,1fr)]">
        <SystemForm mode="create" />
        <RiskGuide />
      </div>
    </>
  );
}
