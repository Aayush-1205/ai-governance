// Flattens a mitigation record's Json columns into the plain shape the UI renders.
import type { MitigationStatus, Priority, RiskPillar } from "@prisma/client";
import {
  MitigationAssignmentSchema,
  MitigationDetailsSchema,
  MitigationTrackingSchema,
} from "./schemas";

export type MitigationRow = {
  id: string;
  title: string;
  recommendation: string;
  category: RiskPillar;
  priority: Priority;
  status: MitigationStatus;
  dueDate: string | null;
  isOverdue: boolean;
  ownerRole: string;
  tags: string[];
  note: string | null;
  system?: { id: string; name: string };
};

export function toMitigationRow(m: {
  id: string;
  category: RiskPillar;
  priority: Priority;
  status: MitigationStatus;
  dueDate: Date | string | null;
  isOverdue: boolean;
  details: unknown;
  assignment: unknown;
  tracking: unknown;
  system?: { id: string; name: string };
}): MitigationRow {
  const details = MitigationDetailsSchema.safeParse(m.details).data;
  const assignment = MitigationAssignmentSchema.safeParse(m.assignment).data;
  const tracking = MitigationTrackingSchema.safeParse(m.tracking ?? {}).data;
  // Show the note that explains the current status.
  const note = {
    BLOCKED: tracking?.blockedBy,
    FAILED: tracking?.failureReason,
    COMPLETED: tracking?.verificationNotes,
    ACCEPTED_RISK: tracking?.verificationNotes,
  }[m.status as string];

  return {
    id: m.id,
    title: details?.title ?? "Untitled mitigation",
    recommendation: details?.recommendation ?? "",
    category: m.category,
    priority: m.priority,
    status: m.status,
    dueDate: m.dueDate ? new Date(m.dueDate).toISOString() : null,
    isOverdue: m.isOverdue,
    ownerRole: assignment?.ownerRole ?? "Unassigned",
    tags: assignment?.complianceTags ?? [],
    note: note ?? null,
    system: m.system,
  };
}
