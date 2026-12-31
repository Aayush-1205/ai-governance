This hybrid **Prisma + Zod** approach is a smart move—it keeps Postgres migrations minimal as your governance taxonomy evolves, while still enforcing strict runtime validation and keeping dashboard queries fast via indexed SQL columns.

### Answers to Your Schema Decisions

- **Should** `RiskLevel` **and** `Priority` **stay separate?** **Yes.** Even when their values look similar, they represent different concepts: `RiskLevel` measures the *severity and likelihood of harm* (e.g., `HIGH` risk), while `Priority` measures *remediation urgency* (e.g., a `MEDIUM` risk with an easy fix can be `HIGH` priority, or a `HIGH` risk pending a vendor patch might be `CRITICAL` priority). Keeping them as separate enums prevents semantic confusion in reporting and future SLA rules.
- **Should** `MitigationStatus` **include failure statuses?** **Yes.** Real governance workflows stall or fail verification. Adding `BLOCKED`, `FAILED`, `OVERDUE`, `DEFERRED`, `CANCELLED`, and `VERIFICATION_PENDING` gives you an honest audit trail instead of forcing teams to leave failed items stuck in `IN_PROGRESS`.
- **What to keep as SQL columns vs.** `Json`**?** Keep foreign keys, soft-delete flags, timestamps, and anything you **filter, sort, or aggregate on the dashboard** (`status`, `riskLevel`, `overallRiskScore`, `deploymentStage`, `department`, `category`, `priority`) as real SQL columns with indexes. Move evolving descriptors, questionnaires, and metadata into Zod-validated `Json` columns.

### 1. Updated `prisma/schema.prisma`

Code snippet

```
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL") // Supabase transaction pooler (port 6543)
  directUrl = env("DIRECT_URL")   // Supabase direct connection for migrations (port 5432)
}

// ---------------------------------------------------------------------------
// CORE PRISMA ENUMS (Stable lifecycle, status & indexed values)
// Note: Fast-evolving taxonomies like SystemType live in Zod.
// ---------------------------------------------------------------------------

enum UserRole {
  ADMIN
  GOVERNANCE_LEAD
  REVIEWER
  AUDITOR
  VIEWER
}

enum OrgPlan {
  FREE
  STARTER
  PRO
  ENTERPRISE
}

enum OrgStatus {
  ACTIVE
  TRIAL
  SUSPENDED
  ARCHIVED
}

enum DeploymentStage {
  IDEA
  DESIGN
  PROTOTYPE
  INTERNAL_PILOT
  STAGING
  LIMITED_ROLLOUT
  PRODUCTION
  MONITORING
  PAUSED
  DEPRECATED
  RETIRED
}

enum AssessmentStatus {
  NOT_STARTED
  PENDING_ASSESSMENT
  DRAFT
  IN_PROGRESS
  IN_REVIEW
  CHANGES_REQUESTED
  ASSESSED
  APPROVED
  CONDITIONALLY_APPROVED
  REJECTED
  NEEDS_REASSESSMENT
  EXPIRED
}

enum RiskLevel {
  MINIMAL
  LOW
  MEDIUM
  HIGH
  CRITICAL
}

enum Priority {
  LOW
  MEDIUM
  HIGH
  URGENT
  CRITICAL
}

enum RiskPillar {
  BIAS
  PRIVACY
  TRANSPARENCY
  SECURITY
  ACCOUNTABILITY
  SAFETY
  RELIABILITY
  COMPLIANCE
}

enum MitigationStatus {
  OPEN
  IN_PROGRESS
  VERIFICATION_PENDING
  BLOCKED
  FAILED
  OVERDUE
  DEFERRED
  COMPLETED
  ACCEPTED_RISK
  CANCELLED
  SUPERSEDED
}

// ---------------------------------------------------------------------------
// TENANCY & ACCESS
// ---------------------------------------------------------------------------

model Organization {
  id        String    @id @default(cuid())
  name      String
  slug      String    @unique
  email     String
  plan      OrgPlan   @default(FREE)
  status    OrgStatus @default(ACTIVE)

  // Optional org context & config (validated via Zod)
  profile   Json?     // { domain, industry, country, size, contactName }
  settings  Json?     // { defaultFrameworks, riskThresholds, reassessmentCycleDays }

  isDeleted Boolean   @default(false) @map("is_deleted")
  deletedAt DateTime? @map("deleted_at")
  createdAt DateTime  @default(now()) @map("created_at")
  updatedAt DateTime  @updatedAt @map("updated_at")

  users     User[]
  aiSystems AiSystem[]
  auditLogs AuditLog[]

  @@index([status, isDeleted])
  @@map("organizations")
}

model User {
  id                   String    @id @default(cuid())
  organizationId       String    @map("organization_id")
  email                String    @unique
  name                 String
  role                 UserRole  @default(VIEWER)
  active               Boolean   @default(true)
  isDeleted            Boolean   @default(false) @map("is_deleted")
  credentialsChangedAt DateTime? @map("credentials_changed_at")
  lastLoginAt          DateTime? @map("last_login_at")

  preferences          Json?     // { notifications, timezone, dashboardLayout }

  createdAt            DateTime  @default(now()) @map("created_at")
  updatedAt            DateTime  @updatedAt @map("updated_at")

  organization         Organization     @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  ownedSystems         AiSystem[]       @relation("SystemOwner")
  assessments          RiskAssessment[] @relation("AssessedBy")
  auditLogs            AuditLog[]

  @@index([organizationId, active, isDeleted])
  @@map("users")
}

// ---------------------------------------------------------------------------
// CORE GOVERNANCE INVENTORY
// ---------------------------------------------------------------------------

model AiSystem {
  id                String           @id @default(cuid())
  organizationId    String           @map("organization_id")
  ownerId           String?          @map("owner_id")

  // Indexed fields for fast dashboard queries & filters
  name              String
  department        String
  systemType        String           @map("system_type") // Validated via Zod SystemTypeSchema
  deploymentStage   DeploymentStage  @default(PROTOTYPE) @map("deployment_stage")
  status            AssessmentStatus @default(PENDING_ASSESSMENT)
  overallRiskScore  Float?           @map("overall_risk_score")
  riskLevel         RiskLevel?       @map("risk_level")
  lastAssessedAt    DateTime?        @map("last_assessed_at")

  // Grouped JSON metadata (validated via Zod)
  profile           Json             // { description, usagePurpose, vendor, modelVersion, affectedUserGroup, docsUrl }
  governanceContext Json             @map("governance_context") // { humanOversightLevel, handlesPersonalData, gdprApplicable, highImpactDomain, dataCategories, complianceFrameworks, subprocessors }

  isDeleted         Boolean          @default(false) @map("is_deleted")
  deletedAt         DateTime?        @map("deleted_at")
  createdAt         DateTime         @default(now()) @map("created_at")
  updatedAt         DateTime         @updatedAt @map("updated_at")

  organization      Organization     @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  owner             User?            @relation("SystemOwner", fields: [ownerId], references: [id], onDelete: SetNull)
  assessments       RiskAssessment[]
  mitigations       Mitigation[]

  @@index([organizationId, isDeleted])
  @@index([riskLevel, status])
  @@index([systemType, deploymentStage])
  @@map("ai_systems")
}

// ---------------------------------------------------------------------------
// IMMUTABLE, VERSIONED RISK ASSESSMENTS
// ---------------------------------------------------------------------------

model RiskAssessment {
  id             String    @id @default(cuid())
  systemId       String    @map("system_id")
  assessedById   String?   @map("assessed_by_id")
  version        Int       @default(1)

  // Indexed headline result
  overallScore   Float     @map("overall_score")
  riskLevel      RiskLevel @map("risk_level")

  // Grouped JSON payloads (validated via Zod)
  pillarScores   Json      @map("pillar_scores")   // { bias, privacy, transparency, security, ...optional }
  answers        Json                              // Structured Q&A map for auditability
  reviewMetadata Json?     @map("review_metadata") // { reviewerNotes, methodologyVersion, evidenceUrls, confidence }

  assessedAt     DateTime  @default(now()) @map("assessed_at")

  system         AiSystem     @relation(fields: [systemId], references: [id], onDelete: Cascade)
  assessedBy     User?        @relation("AssessedBy", fields: [assessedById], references: [id], onDelete: SetNull)
  mitigations    Mitigation[]

  @@index([systemId, version])
  @@index([riskLevel, assessedAt])
  @@map("risk_assessments")
}

// ---------------------------------------------------------------------------
// ACTIONABLE MITIGATIONS & RECOMMENDATIONS
// ---------------------------------------------------------------------------

model Mitigation {
  id           String           @id @default(cuid())
  systemId     String           @map("system_id")
  assessmentId String?          @map("assessment_id")

  // Indexed workflow columns
  category     RiskPillar
  priority     Priority
  status       MitigationStatus @default(OPEN)
  dueDate      DateTime?        @map("due_date")
  completedAt  DateTime?        @map("completed_at")

  // Grouped JSON payloads (validated via Zod)
  details      Json             // { title, recommendation, rationale, acceptanceCriteria }
  assignment   Json             // { ownerRole, ownerEmail, complianceTags, externalTicketUrl }
  tracking     Json?            // { failureReason, blockedBy, verificationNotes, attemptCount }

  createdAt    DateTime         @default(now()) @map("created_at")
  updatedAt    DateTime         @updatedAt @map("updated_at")

  system       AiSystem         @relation(fields: [systemId], references: [id], onDelete: Cascade)
  assessment   RiskAssessment?  @relation(fields: [assessmentId], references: [id], onDelete: SetNull)

  @@index([systemId, status])
  @@index([category, priority])
  @@map("mitigations")
}

// ---------------------------------------------------------------------------
// COMPLIANCE AUDIT LOG (Append-Only)
// ---------------------------------------------------------------------------

model AuditLog {
  id             String   @id @default(cuid())
  organizationId String   @map("organization_id")
  actorId        String?  @map("actor_id")

  entityType     String   @map("entity_type") // "AI_SYSTEM", "ASSESSMENT", "MITIGATION", "USER", "ORG"
  entityId       String   @map("entity_id")
  action         String   // "CREATED", "UPDATED", "ASSESSED", "STATUS_CHANGED", "DELETED"

  model          String?  // e.g., "rule-engine-v1" or LLM model identifier if used
  sources        Json?    // e.g., [{ type: "ASSESSMENT_FORM", refId: "...", url: "..." }]
  agent          Json?    // { name, tokensIn, tokensOut, durationMs, responseSummary, status }
  metadata       Json?    // Flexible diff/before-after snapshot

  createdAt      DateTime @default(now()) @map("created_at")

  organization   Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  actor          User?        @relation(fields: [actorId], references: [id], onDelete: SetNull)

  @@index([organizationId, createdAt])
  @@index([entityType, entityId])
  @@map("audit_logs")
}

```

### 2. Companion Zod Schemas (`src/lib/schemas/governance.ts`)

Here is the expanded `SystemType` list plus the JSON payload schemas so your TypeScript types and runtime validation stay in sync:

TypeScript

```typescript
import { z } from "zod";

// Expanded SystemType (maintained in code — zero DB migrations needed)
export const SystemTypeSchema = z.enum([
  "LLM",
  "MULTIMODAL_GENAI",
  "RAG_SYSTEM",
  "AGENTIC_WORKFLOW",
  "PREDICTIVE_ML",
  "CLASSIFICATION_SCORING",
  "RECOMMENDATION_SYSTEM",
  "COMPUTER_VISION",
  "SPEECH_NLP",
  "BIOMETRIC_SYSTEM",
  "ROBOTICS_AUTONOMOUS",
  "RPA_HYBRID",
  "EXPERT_RULES_ENGINE",
  "OTHER",
]);

export const HumanOversightSchema = z.enum([
  "HUMAN_IN_THE_LOOP",
  "HUMAN_ON_THE_LOOP",
  "HUMAN_OUT_OF_THE_LOOP",
]);

export const AiSystemProfileSchema = z.object({
  description: z.string().min(10),
  usagePurpose: z.string().min(5),
  vendor: z.string().optional(),
  modelVersion: z.string().optional(),
  affectedUserGroup: z.string().optional(),
  docsUrl: z.string().url().optional(),
});

export const GovernanceContextSchema = z.object({
  humanOversightLevel: HumanOversightSchema,
  handlesPersonalData: z.boolean(),
  gdprApplicable: z.boolean(),
  highImpactDomain: z.boolean(),
  dataCategories: z.array(z.string()).default([]),
  complianceFrameworks: z.array(z.string()).default([]), // e.g., ["GDPR", "EU AI Act", "ISO 42001"]
  subprocessors: z.array(z.string()).default([]),
});

export const PillarScoresSchema = z.object({
  bias: z.number().min(0).max(100),
  privacy: z.number().min(0).max(100),
  transparency: z.number().min(0).max(100),
  security: z.number().min(0).max(100),
  // Optional extended pillars
  accountability: z.number().min(0).max(100).optional(),
  safety: z.number().min(0).max(100).optional(),
  reliability: z.number().min(0).max(100).optional(),
  compliance: z.number().min(0).max(100).optional(),
});

export const MitigationDetailsSchema = z.object({
  title: z.string().min(3),
  recommendation: z.string().min(10),
  rationale: z.string().optional(),
  acceptanceCriteria: z.string().optional(),
});

export const MitigationAssignmentSchema = z.object({
  ownerRole: z.string(),
  ownerEmail: z.string().email().optional(),
  complianceTags: z.array(z.string()).default([]),
  externalTicketUrl: z.string().url().optional(),
});

export const MitigationTrackingSchema = z.object({
  failureReason: z.string().optional(),
  blockedBy: z.string().optional(),
  verificationNotes: z.string().optional(),
  attemptCount: z.number().int().nonnegative().default(0),
});

export const AuditAgentSchema = z.object({
  name: z.string(),
  tokensIn: z.number().int().nonnegative().optional(),
  tokensOut: z.number().int().nonnegative().optional(),
  durationMs: z.number().int().nonnegative().optional(),
  responseSummary: z.string().optional(),
  status: z.enum(["SUCCESS", "FAILED", "PARTIAL"]).default("SUCCESS"),
});

export const AuditSourceSchema = z.object({
  type: z.string(), // e.g., "ASSESSMENT_FORM", "RULE_ENGINE", "MANUAL_EDIT"
  refId: z.string().optional(),
  label: z.string().optional(),
  url: z.string().url().optional(),
});

```

### Extra Suggested Fields Worth Adding (Optional)

- `Organization.profile`**:** `domain`, `industry`, `country`, `size`, and `contactName` (helpful for multi-tenant onboarding and regulatory jurisdiction like UK/EU GDPR).
- `AiSystem`**:** A top-level `reviewDueAt DateTime?` column if you later want automated reassessment reminders on the dashboard.
- `User.preferences`**:** Timezone and notification flags for future email alerts on `OVERDUE` or `FAILED` mitigations.

 