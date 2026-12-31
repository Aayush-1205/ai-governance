import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ActivityList } from "@/src/components/ActivityList";
import { MitigationList } from "@/src/components/MitigationList";
import { PillarBreakdownChart } from "@/src/components/PillarBreakdownChart";
import { SystemActions } from "@/src/components/SystemActions";
import { RiskBadge, Tag } from "@/src/components/RiskBadge";
import { EmptyState, Skeleton, Surface } from "@/src/components/Surface";
import { Button } from "@/src/components/ui/button";
import { table } from "@/src/components/ui/styles";
import { getWorkspaceContext } from "@/src/lib/auth/context";
import { formatDate, label } from "@/src/lib/format";
import { getAiSystemDetail, getOrgRiskThresholds, getSystemTitle } from "@/src/lib/governance/queries";
import { toMitigationRow } from "@/src/lib/mitigation-rows";
import {
  AiSystemProfileSchema,
  GovernanceContextSchema,
  MitigationDetailsSchema,
  PillarScoresSchema,
  ReviewMetadataSchema,
} from "@/src/lib/schemas";

export async function generateMetadata({ params }: PageProps<"/systems/[id]">): Promise<Metadata> {
  await connection();
  return { title: await getSystemTitle((await params).id) };
}

export default function SystemPage({ params }: PageProps<"/systems/[id]">) {
  return (
    <Suspense fallback={<Skeleton blocks={["h-24", "h-64", "h-80"]} />}>
      <SystemDetail params={params} />
    </Suspense>
  );
}

function Fact({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-x-3 border-b border-border/60 py-2 last:border-0 sm:grid-cols-[10rem_minmax(0,1fr)]">
      <dt className="text-muted-foreground">{name}</dt>
      <dd className="break-words">{children || <span className="text-muted-foreground">Not set</span>}</dd>
    </div>
  );
}

const yesNo = (value: boolean) => (value ? "Yes" : "No");

async function SystemDetail({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const { organizationId } = await getWorkspaceContext();
  const [detail, thresholds] = await Promise.all([
    getAiSystemDetail(organizationId, id),
    getOrgRiskThresholds(organizationId),
  ]);
  if (!detail) notFound();

  const { system, latestAssessment, assessments, mitigations, auditLogs } = detail;
  const profile = AiSystemProfileSchema.parse(system.profile);
  const context = GovernanceContextSchema.parse(system.governanceContext);
  const scores = latestAssessment && PillarScoresSchema.parse(latestAssessment.pillarScores);
  const review = ReviewMetadataSchema.safeParse(latestAssessment?.reviewMetadata ?? {}).data;

  const entityName = (entityId: string) => {
    const assessment = assessments.find((a) => a.id === entityId);
    if (assessment) return `Assessment v${assessment.version}`;
    const mitigation = mitigations.find((m) => m.id === entityId);
    return mitigation
      ? (MitigationDetailsSchema.safeParse(mitigation.details).data?.title ?? "Mitigation")
      : "System record";
  };

  return (
    <div className="grid gap-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold break-words">{system.name}</h1>
          <p className="mt-1 text-muted-foreground">
            {label(system.systemType)} in {system.department}
          </p>
          <p className="mt-2 flex flex-wrap gap-1.5">
            <Tag>{label(system.deploymentStage)}</Tag>
            <Tag>{label(system.status)}</Tag>
            <RiskBadge level={system.riskLevel} score={system.overallRiskScore} />
          </p>
        </div>
        <div className="flex max-w-md flex-wrap justify-end gap-2">
          <Button asChild>
            <Link href={`/systems/${id}/assess`}>{latestAssessment ? "Re-assess" : "Assess"}</Link>
          </Button>
          <SystemActions
            id={id}
            name={system.name}
            assessed={system.lastAssessedAt !== null}
            initial={{
              name: system.name,
              department: system.department,
              systemType: system.systemType,
              deploymentStage: system.deploymentStage,
              description: profile.description,
              usagePurpose: profile.usagePurpose,
              vendor: profile.vendor ?? "",
              modelVersion: profile.modelVersion ?? "",
              affectedUserGroup: profile.affectedUserGroup ?? "",
              docsUrl: profile.docsUrl ?? "",
              humanOversightLevel: context.humanOversightLevel,
              handlesPersonalData: context.handlesPersonalData,
              gdprApplicable: context.gdprApplicable,
              highImpactDomain: context.highImpactDomain,
              dataCategories: context.dataCategories.join("\n"),
              complianceFrameworks: context.complianceFrameworks.join("\n"),
              subprocessors: context.subprocessors.join("\n"),
            }}
          />
        </div>
      </header>

      {system.status === "NEEDS_REASSESSMENT" && (
        <p className="rounded-md bg-warn-bg p-3 text-warn-text">
          This system changed after its last assessment. The scores below describe the earlier version.
        </p>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Surface title="Pillar scores">
          {scores ? (
            <>
              {review?.overrideApplied && (
                <p className="mb-3 rounded-md bg-warn-bg p-3 text-warn-text">
                  Risk raised to at least high: {review.overridePillars?.join(" and ")} scored 80 or more,
                  so a low average cannot hide it.
                </p>
              )}
              <PillarBreakdownChart scores={scores} thresholds={thresholds} />
            </>
          ) : (
            <EmptyState title="Not assessed yet">
              Run the first risk assessment to score bias, privacy, transparency and security.
            </EmptyState>
          )}
        </Surface>

        <Surface title="System and governance context">
          <dl>
            <Fact name="Description">{profile.description}</Fact>
            <Fact name="Purpose">{profile.usagePurpose}</Fact>
            <Fact name="Owner">{system.owner?.name}</Fact>
            <Fact name="Vendor">{profile.vendor}</Fact>
            <Fact name="Model version">{profile.modelVersion}</Fact>
            <Fact name="Affected users">{profile.affectedUserGroup}</Fact>
            <Fact name="Documentation">
              {profile.docsUrl && (
                <a href={profile.docsUrl} target="_blank" rel="noreferrer" className="text-brand underline underline-offset-4">
                  {profile.docsUrl}
                </a>
              )}
            </Fact>
            <Fact name="Human oversight">{label(context.humanOversightLevel)}</Fact>
            <Fact name="Personal data">{yesNo(context.handlesPersonalData)}</Fact>
            <Fact name="GDPR applies">{yesNo(context.gdprApplicable)}</Fact>
            <Fact name="High-impact domain">{yesNo(context.highImpactDomain)}</Fact>
            <Fact name="Data categories">{context.dataCategories.join(", ")}</Fact>
            <Fact name="Frameworks">{context.complianceFrameworks.join(", ")}</Fact>
            <Fact name="Subprocessors">{context.subprocessors.join(", ")}</Fact>
          </dl>
        </Surface>
      </div>

      <Surface title="Mitigations">
        <MitigationList key={id} rows={mitigations.map(toMitigationRow)} />
      </Surface>

      <Surface title="Assessment history">
          {assessments.length === 0 ? (
            <EmptyState title="No assessments yet" />
          ) : (
            <div className="@container">
            <table className={table.root}>
              <thead className={table.head}>
                <tr>
                  {["Version", "Date", "Risk", "Change", "Assessed by"].map((heading) => (
                    <th key={heading} scope="col" className={table.th}>
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className={table.body}>
                {assessments.map((a, i) => {
                  const previous = assessments[i + 1];
                  const delta = previous ? Math.round(a.overallScore - previous.overallScore) : null;
                  return (
                    <tr key={a.id} className={table.row}>
                      <td data-label="Version" className={table.cell}>v{a.version}</td>
                      <td data-label="Date" className={table.cell}>{formatDate(a.assessedAt)}</td>
                      <td data-label="Risk" className={table.cell}>
                        <RiskBadge level={a.riskLevel} score={a.overallScore} />
                      </td>
                      <td data-label="Change" className={`${table.cell} tabular-nums`}>
                        {delta === null ? "First" : delta === 0 ? "No change" : delta > 0 ? `+${delta}` : delta}
                      </td>
                      <td data-label="Assessed by" className={table.cell}>{a.assessedBy?.name ?? "Unknown"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
          )}
      </Surface>

      <Surface title="System audit log">
          <div className="max-h-96 overflow-y-auto pr-1" tabIndex={0} role="region" aria-label="System audit log">
            <ActivityList items={auditLogs.map((log) => ({ ...log, entityName: entityName(log.entityId) }))} />
          </div>
      </Surface>
    </div>
  );
}
