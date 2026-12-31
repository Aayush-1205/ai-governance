import type { Prisma } from "@prisma/client";
import type { WorkspaceContext } from "../auth/context";
import { AuditMetadataSchema, AuditSourcesSchema } from "../schemas";

// Call inside the same transaction as the change it records.
export function writeAudit(
  tx: Prisma.TransactionClient,
  { organizationId, actorId }: WorkspaceContext,
  entry: {
    entityType: "AI_SYSTEM" | "ASSESSMENT" | "MITIGATION";
    entityId: string;
    action: "CREATED" | "UPDATED" | "ASSESSED" | "STATUS_CHANGED" | "DELETED";
    metadata?: Record<string, unknown>;
    model?: string;
  },
) {
  const { metadata, ...rest } = entry;
  return tx.auditLog.create({
    data: {
      ...rest,
      organizationId,
      actorId,
      sources: AuditSourcesSchema.parse([{ type: "API", refId: entry.entityId }]),
      // Round-trip turns Dates into strings and drops undefined.
      metadata: metadata
        ? AuditMetadataSchema.parse(JSON.parse(JSON.stringify(metadata)))
        : undefined,
    },
  });
}
