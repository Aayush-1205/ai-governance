"use client";

import Link from "next/link";
import { useSystemDetailQuery, type Initial } from "@/hooks/use-governance-queries";
import type { SystemDetail } from "@/lib/api-types";
import { ApiError } from "@/lib/client-api";
import { formatDate, label } from "@/lib/format";
import { toMitigationRow } from "@/lib/mitigation-rows";
import {
  AiSystemProfileSchema,
  GovernanceContextSchema,
  MitigationDetailsSchema,
  PillarScoresSchema,
  ReviewMetadataSchema,
} from "@/lib/schemas";
import { ActivityList } from "./ActivityList";
import { MitigationList } from "./MitigationList";
import { PillarBreakdownChart } from "./PillarBreakdownChart";
import { RiskBadge, Tag } from "./RiskBadge";
import { ErrorCard } from "./States";
import { EmptyState, Surface } from "./Surface";
import { SystemActions } from "./SystemActions";
import { Button } from "./ui/button";
import { table } from "./ui/styles";

function Fact({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-x-3 border-b border-border/60 py-2 last:border-0 sm:grid-cols-[10rem_minmax(0,1fr)]">
      <dt className="text-muted-foreground">{name}</dt>
      <dd className="break-words">{children || <span className="text-muted-foreground">Not set</span>}</dd>
    </div>
  );
}

const yesNo = (value: boolean) => (value ? "Yes" : "No");

export function SystemDetailView({ id, initial }: { id: string; initial: Initial<SystemDetail> }) {
  const { data, error, refetch } = useSystemDetailQuery(id, initial);

  if (error instanceof ApiError && error.status === 404) {
    return <EmptyState title="This system no longer exists">It may have been deleted in another tab.</EmptyState>;
  }
  if (!data) return <ErrorCard message={error?.message} onRetry={() => refetch()} />;

  const { system, latestAssessment, assessments, mitigations, auditLogs, riskThresholds } = data;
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
      {error && <ErrorCard title="Showing saved data" message={error.message} onRetry={() => refetch()} />}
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
              <PillarBreakdownChart scores={scores} thresholds={riskThresholds} />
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
