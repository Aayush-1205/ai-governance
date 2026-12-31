# Decisions log

Architecture, product and audit decisions from Steps 1 to 4. All are accepted and in the code.

## ADR-01: One Next.js app on Supabase

- **Context:** A small product needing pages, an API and a database. A separate FastAPI backend was
  the alternative.
- **Decision:** Next.js App Router for UI and API, Supabase PostgreSQL for data.
- **Consequence:** One language, one deployment, shared types. Heavy background work would need a
  separate worker.

## ADR-02: Pin Prisma 6

- **Context:** The app uses a pooled connection at runtime and a direct one for schema changes.
  Prisma 7 moves these settings out of `schema.prisma`.
- **Decision:** Stay on Prisma 6 with `url` and `directUrl`.
- **Consequence:** PgBouncer works with `?pgbouncer=true`. Upgrading needs a config refactor.

## ADR-03: Hybrid Prisma and Zod schema

- **Context:** Governance vocabulary changes often; dashboard filters must stay fast.
- **Decision:** Filtered and aggregated fields are indexed SQL columns. Descriptive data is grouped
  into `Json` columns checked by Zod. `SystemType` is a Zod enum.
- **Consequence:** New types need no migration. The database does not check JSON shapes.

## ADR-04: `RiskLevel` and `Priority` stay separate

- **Context:** The values look alike.
- **Decision:** Two enums: severity of harm, and urgency of the fix.
- **Consequence:** A medium risk can carry a high priority without confusing reports.

## ADR-05: Mitigation statuses include failure

- **Context:** Real work gets stuck, fails checks or is replaced.
- **Decision:** Add `VERIFICATION_PENDING`, `BLOCKED`, `FAILED`, `OVERDUE`, `DEFERRED`,
  `CANCELLED` and `SUPERSEDED`, with an explicit table of allowed transitions.
- **Consequence:** The audit trail stays honest. "Overdue" is computed from the due date; nothing
  stores that status automatically.

## ADR-06: Deterministic scoring

- **Context:** A score must be explainable and repeatable.
- **Decision:** A rule engine, no model calls. 16 questions, 0 to 100, higher is riskier. Vendor
  questions accept `"NA"`. Context adds modifiers (high impact, no human in the loop, personal data
  or GDPR, and `LIMITED_ROLLOUT`, `PRODUCTION` or `MONITORING`). Any pillar at 80 or more raises the
  level to at least High. The GDPR tag appears only when GDPR applies. `ruleId` prevents duplicate
  mitigations.
- **Consequence:** Same input, same result, testable with `verify:engine`. The weights are a
  judgement call, not a certified standard.

## ADR-07: Versioned assessments

- **Context:** Two people could submit at once.
- **Decision:** `@@unique([systemId, version])`; a conflict returns HTTP 409.
- **Consequence:** History is never overwritten. The second submitter retries.

## ADR-08: Explicit write safeguards

- **Context:** Partial updates can silently damage JSON data or set engine fields.
- **Decision:** Strict request schemas, merge before validate, `null` clears optional profile
  fields, trimmed text with length limits, required notes for some status changes, and an assessed
  system becomes `NEEDS_REASSESSMENT` when its stage or context changes.
- **Consequence:** Bad requests fail with field errors instead of being half applied.

## ADR-09: One-time demo sign-in, no login wall

- **Context:** Reviewers should get in with one click, and the audit log needs a name.
- **Decision:** `/login` offers two personas, remembered with Zustand in `localStorage`. The persona
  is sent as a header and recorded as the actor in `AuditLog`.
- **Consequence:** This is **not authentication**. Anyone can call the API, and the header can be
  forged. Real use needs Supabase Auth and server-side roles.

## ADR-10: Protect the sample data

- **Context:** The demo is public.
- **Decision:** Deleting any of the five seeded systems returns HTTP 403. `npm run db:reseed`
  rebuilds the demo workspace only.
- **Consequence:** Samples stay available. They can still be edited until a reseed.

## ADR-11: Design system

- **Context:** One place to restyle, readable in both themes, keyboard friendly.
- **Decision:** `light-dark()` tokens with `--color-*: initial`, risk text colours at 4.5:1 or
  better, shadcn/ui primitives, horizontal CSS bars in place of `recharts`, a shell locked to
  `h-dvh`, and a `proxy.ts` check that returns a real HTTP 404 for missing systems.
- **Consequence:** Rebranding is a one-file change. `verify:ui` enforces the rules. The proxy check
  costs one query on system pages.

## ADR-12: Client state and caching

- **Context:** Moving between pages refetched and flickered.
- **Decision:** TanStack Query for server data, Zustand for UI state. `/mitigations` filters, sorts
  and pages in the browser, and keeps the view in the URL.
- **Consequence:** Filtering is instant and links are shareable. It loads every mitigation, so large
  workspaces need server-side pagination.

## ADR-13: Fixes from audits

- **Context:** Browser audits found state surviving navigation and lists disagreeing with data.
- **Decision:** Close dialogs, menus and the drawer on Back, Forward and leaving the page (the drawer
  also on widening the window); match the Overdue filter to computed `isOverdue`; restore focus
  after a status change; clear stale registration errors; give each system page its own tab title.
- **Consequence:** New overlays should use `useCloseOnLeave`.
