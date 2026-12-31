# Architecture

One Next.js 16 App Router project holds the pages, the API and the governance engine.
Data lives in Supabase PostgreSQL and is reached only from the server, through Prisma 6.

## Request and data flow

```text
                        Browser
   +-------------------------------------------------------+
   |  React components                                      |
   |    TanStack Query  : server data, cached               |
   |    Zustand         : persona, filters, sidebar         |
   +-------+---------------------------------+-------------+
           | page request                    | fetch /api/*
           v                                 |
        proxy.ts  (session cookie refresh, 404 for unknown systems)
           |                                 |
           v                                 v
   +----------------------+      +------------------------+
   | Server Components    |      | Route handlers         |
   | app/(app), app/login |      | app/api/*              |
   | first render         |      | Zod validation         |
   +----------+-----------+      +-----------+------------+
              |                              |
              |          reads               |  reads and writes
              v                              v
   +-------------------------------------------------------+
   | lib/governance                                         |
   |   queries.ts  : shared reads, scoped by organization   |
   |   scoring.ts, mitigations.ts, maturity.ts : pure rules |
   |   audit.ts    : audit row in the same transaction      |
   +---------------------------+---------------------------+
                               v
                     Prisma 6 (lib/db.ts)
                               v
             Supabase PostgreSQL (RLS on, no policies)
```

- **First load:** a Server Component calls `queries.ts` directly and passes the result to the
  client as React Query `initialData`.
- **Later reads:** React Query calls the `GET` routes, which call the same helpers.
- **Writes:** always through `app/api/*`. Each runs in a transaction with its audit row, then the
  client invalidates the dashboard, system and mitigation caches.
- **RLS** blocks Supabase's public API. Prisma connects as the table owner and bypasses it, so
  tenant scoping is done in code.

## `app/`

| Path | Purpose |
| --- | --- |
| `layout.tsx` | Root HTML, font, providers, and the inline script that applies theme and session before paint |
| `globals.css` | Every colour token and the Tailwind theme |
| `not-found.tsx` | 404 page inside the app shell |
| `favicon.ico` | Browser tab icon |
| `login/page.tsx` | Demo persona sign-in and the four pillar summary |
| `(app)/layout.tsx` | Wraps signed-in pages in `AppShell` |
| `(app)/page.tsx` | Overview dashboard |
| `(app)/error.tsx` | Error screen for the signed-in pages |
| `(app)/mitigations/page.tsx` | Mitigations queue |
| `(app)/systems/new/page.tsx` | Register an AI system |
| `(app)/systems/[id]/page.tsx` | System detail, assessment history and activity |
| `(app)/systems/[id]/assess/page.tsx` | Risk assessment wizard |

The `(app)` folder is a route group: it shares a layout and does not appear in URLs.

### `app/api/`

| Route file | Methods | Purpose |
| --- | --- | --- |
| `dashboard/route.ts` | GET | Counts, maturity, top mitigations, recent activity |
| `workspace/route.ts` | GET | Organization name and plan, demo personas |
| `systems/route.ts` | GET, POST | List and register AI systems |
| `systems/[id]/route.ts` | GET, PATCH, DELETE | Detail, edit, soft delete |
| `systems/[id]/assessments/route.ts` | POST | Score answers, store a new version, create mitigations |
| `mitigations/route.ts` | GET | List mitigations |
| `mitigations/[id]/route.ts` | PATCH | Change status and notes |

Responses are `{ data }` on success and `{ error, details? }` on failure.

## `components/`

| File | Purpose |
| --- | --- |
| **Shell** | |
| `AppShell.tsx` | Sidebar, top bar, footer, mobile drawer, scroll area, signed-out redirect |
| `UserMenu.tsx` | Avatar, persona switch, theme choices, sign out |
| `ThemeSwitcher.tsx` | Light, Dark and System menu |
| `Logo.tsx` | Four-tile mark |
| `Providers.tsx` | React Query client and store rehydration |
| `Surface.tsx` | Page header, section card, empty state |
| `Skeletons.tsx`, `States.tsx` | Loading placeholders and the error card |
| **Login** | |
| `LoginScreen.tsx` | The two persona buttons |
| **Dashboard** | |
| `DashboardView.tsx` | Dashboard layout and count cards |
| `MaturityCard.tsx` | Governance maturity ring |
| `NeedsAttention.tsx` | Overdue and critical work, systems needing reassessment |
| `RiskDistributionChart.tsx` | Systems per risk level, open work per pillar |
| `ActivityList.tsx` | Audit trail feed |
| `LedgerBars.tsx` | Shared horizontal CSS bars |
| **Systems** | |
| `SystemsTable.tsx` | Inventory with search and filters |
| `SystemForm.tsx` | Register and edit form |
| `SystemDetailView.tsx` | Detail page body |
| `SystemActions.tsx` | Edit and delete dialogs |
| `AssessmentWizard.tsx` | Step-by-step questionnaire with live score preview |
| `PillarBreakdownChart.tsx` | Pillar scores for one system |
| `RiskGuide.tsx` | How scoring works, shown beside registration |
| `RiskBadge.tsx` | Risk level as text plus colour |
| **Mitigations** | |
| `MitigationQueue.tsx` | Filters, sorting, URL sync |
| `MitigationList.tsx` | Mitigations of one system |
| `MitigationTable.tsx` | Table shared by both |
| `MitigationStatusControl.tsx` | Status menu and note dialog |
| `FilterSelect.tsx`, `FilterChips.tsx`, `Pagination.tsx` | Shared list controls |

`ui/` holds the shadcn/ui primitives (`badge`, `button`, `card`, `checkbox`, `dialog`,
`dropdown-menu`, `input`, `label`, `select`, `separator`, `sheet`, `textarea`) and `styles.ts`,
the shared link and table classes.

## `hooks/` and `store/`

| File | Purpose |
| --- | --- |
| `hooks/use-governance-queries.ts` | All React Query keys, queries, mutations and invalidation |
| `hooks/use-close-on-leave.ts` | Closes overlays when a page is left or hidden |
| `store/use-session-store.ts` | Persona, organization and signed-in flag, saved in `localStorage` |
| `store/use-ui-store.ts` | Sidebar state, system filters, mitigation filters and paging |

## `lib/`

| File | Purpose |
| --- | --- |
| `db.ts` | The single Prisma client |
| `auth/context.ts` | Decides organization and actor for each request |
| `api/http.ts` | Response envelope, errors, JSON body and query parsing |
| `schemas/governance.ts`, `schemas/index.ts` | Zod schemas, input limits, `SystemType` |
| `governance/queries.ts` | Shared read queries |
| `governance/scoring.ts` | Questions, weights, thresholds, scoring |
| `governance/mitigations.ts` | Recommendation rules, status transitions, overdue |
| `governance/maturity.ts` | Maturity score and band |
| `governance/audit.ts` | Writes audit rows |
| `governance/demo.ts` | Demo organization slug and seeded-system protection |
| `supabase/proxy.ts`, `supabase/env.ts` | Cookie refresh and environment access |
| `supabase/client.ts`, `supabase/server.ts` | Supabase clients ready for real auth; nothing imports them yet |
| `client-api.ts` | Browser `fetch` wrappers, adds the persona header |
| `api-types.ts`, `json.ts` | Client-side data types and the server snapshot helper |
| `mitigation-rows.ts` | Prepares mitigation rows for tables |
| `mitigation-view.ts` | Filter, sort, page and URL logic for the queue |
| `format.ts` | Labels and UTC dates |
| `theme.ts`, `session.ts` | Storage keys and the pre-paint scripts |

## Database, scripts, root files

| Path | Purpose |
| --- | --- |
| `prisma/schema.prisma` | Six models: organization, user, AI system, assessment, mitigation, audit log |
| `prisma/seed.ts` | Idempotent demo data with five AI systems; `--reset` rebuilds the demo workspace |
| `prisma/rls.sql` | Enables row level security; paste into the Supabase SQL Editor |
| `scripts/verify-engine.ts` | Checks scoring, rules and maturity |
| `scripts/verify-ui.mjs` | Checks colour usage, em dashes and contrast |
| `proxy.ts` | Runs before requests: session refresh and real 404 for unknown systems |
| `next.config.ts` | Cache Components and Tailwind loader |
| `components.json` | shadcn/ui settings |
| `eslint.config.mjs`, `tsconfig.json` | Lint and TypeScript settings |
| `public/` | Unused starter icons |

## `docs/`

| File | Purpose |
| --- | --- |
| [ARCHITECTURE.md](ARCHITECTURE.md) | This map |
| [RULES.md](RULES.md) | How to change the code safely |
| [DECISIONS.md](DECISIONS.md) | Why it is built this way |
| [DESIGN.md](DESIGN.md) | Visual direction and layout |
