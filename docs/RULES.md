# Codebase rules

For contributors and AI agents. The file map is in [ARCHITECTURE.md](ARCHITECTURE.md) and the
reasons are in [DECISIONS.md](DECISIONS.md). Read `AGENTS.md` first: this Next.js version differs
from older ones, and its docs ship in `node_modules/next/dist/docs/`.

## Design and styling

- Declare colours only in `app/globals.css`, as `light-dark(light, dark)`.
- Keep `--color-*: initial;`. It disables the default Tailwind palette.
- No hex values and no default palette classes (`bg-slate-50`, `text-red-600`) in components.
- Always show a risk level's name as text. Colour is never the only signal.
- No em dashes in UI text.
- Every change must work in Light, Dark and System.

## Database and schema

- Prisma 6 with Zod. Keep `url` and `directUrl` in `schema.prisma`. Do not upgrade to Prisma 7 or
  later without moving the connection settings first.
- Stable, indexed values are Prisma enums. Growing lists such as `SystemType` live in Zod.
- `Json` columns have no database checks. Parse with Zod on every write.
- For partial updates, merge the patch over the stored JSON, then validate the whole object.
- Never call `.partial()` on a schema with `.default([])`: the default overwrites stored arrays.

## Security and tenant isolation

- Scope every Prisma query by `organizationId`. Scope `Mitigation` through
  `system: { organizationId, isDeleted: false }`. Row level security does not protect Prisma
  queries.
- Get the organization and actor from `getWorkspaceContext()`, never from the request body.
- `PATCH /api/systems/[id]` must reject `status`, `riskLevel` and `overallRiskScore`. Only the
  scoring engine sets them.
- Never commit `.env` or any secret. Only the publishable (anon) key may be `NEXT_PUBLIC_`.
- Keep `prisma/rls.sql` applied on Supabase, and add new tables to it.
- The demo persona is a label, not authentication. Do not build permissions on it.

## What to edit

### Safe extension points

| Task | Where | Also |
| --- | --- | --- |
| Add a question | `ASSESSMENT_QUESTIONS` in `scoring.ts` | Add the id to `AssessmentAnswersSchema`, update seed answers and `verify-engine.ts`, bump `METHODOLOGY_VERSION`. Old assessments lack the answer |
| Add a `SystemType` | `SystemTypeSchema` in `lib/schemas/governance.ts` | Add a label in `format.ts` if the automatic one reads badly. No migration |
| Add a mitigation rule | `RULES` in `mitigations.ts` | Give it a new, permanent `ruleId` and cover it in `verify-engine.ts` |
| Add a UI component | `components/` | Reuse `ui/` primitives and theme tokens |
| Add a read | `queries.ts`, then a `GET` route and a hook | Scope by organization |
| Add a write | A route in `app/api/`, then a mutation hook | Validate with Zod, write the audit row in the same transaction |

### Protected files: change on purpose, and re-verify

| File or behaviour | Why it matters |
| --- | --- |
| `prisma/rls.sql` | Stops the public Supabase API from reading or writing tables |
| Token names in `app/globals.css` | Components and `verify:ui` depend on them |
| Weights, thresholds and modifiers in `scoring.ts` | Changing them changes what a stored score means |
| 404 check in `proxy.ts` | Without it a missing system answers HTTP 200 |
| `lib/auth/context.ts` | The tenant boundary |
| Seeded system delete protection (`governance/demo.ts`) | Visitors cannot remove the sample data |

## Verification before committing

Run all of these:

```bash
npx prisma validate
npx prisma generate
npx tsc --noEmit
npm run lint
npm run build
npm run verify:engine
npm run verify:ui
```

Then try what you changed in a browser, in both themes and at phone width. Say what you did not
test when you report the change.
