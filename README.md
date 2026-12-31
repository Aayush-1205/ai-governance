# Mini AI Governance Application

A small tool for governing AI systems responsibly: keep an inventory, assess each system for bias,
privacy, transparency and security risk, work through the mitigations that follow, and see how
mature your governance is, with an audit trail of every change.

| | |
| --- | --- |
| **Live demo** | https://ai-governance-umber.vercel.app |
| **Repository** | https://github.com/Aayush-1205/ai-governance |

## Approach and design highlights

**Deterministic scoring.** Sixteen questions, four per pillar, each answered 0 (lowest risk) to 3.
Two vendor questions can be marked not applicable.

1. Pillar score = answer points as a percentage of the maximum, plus context modifiers, capped at 100.
2. Overall = 25% bias + 30% privacy + 20% transparency + 25% security.
3. Level: Critical from 80, High from 60, Medium from 40, Low from 20, otherwise Minimal.
4. Any single pillar at 80 or more raises the level to at least High.

**Human-centred recommendations.** Rules turn scores into mitigations with a plain-language action,
priority, owner role, due date and compliance tag. People decide what happens next, and blocked,
failed or accepted-risk outcomes must be explained.

**Hybrid Prisma and Zod model.** Fields the dashboard filters on are SQL columns. Evolving detail is
JSON validated by Zod.

**Governance maturity.** `50% assessment coverage + 50% mitigation closure`. Closure counts
completed and accepted-risk items, ignoring cancelled and superseded ones. Bands: Mature from 75,
Managed from 50, Developing from 25, otherwise Initial.

**Demo-mode trade-offs.** One shared workspace, one-click personas instead of real sign-in, and
filtering in the browser rather than server-side paging.

## Features

- Register, edit and delete AI systems, with sample systems protected from deletion
- Four-pillar risk assessment wizard with a live score preview
- Rule-based mitigations queue with search, filters, sorting and pagination synced to the URL
- Overview dashboard: counts, maturity, needs attention, risk distribution, activity, inventory
- System detail with versioned assessment history and audit activity
- One-time demo sign-in as Governance lead or Reviewer
- Light, Dark and System themes

## Screenshots

![Overview dashboard](docs/screenshots/overview.png)
*Overview: maturity, needs attention, risk distribution and inventory.*

![Mitigations queue](docs/screenshots/mitigations.png)
*Mitigations: filters, sorting and pagination.*

![Register system form](docs/screenshots/register-system.png)
*Registering an AI system.*

![System detail page](docs/screenshots/system-detail.png)
*System detail: pillar scores, history and mitigations.*

![Assessment wizard](docs/screenshots/assessment-wizard.png)
*Risk assessment wizard.*

![Demo sign-in](docs/screenshots/login.png)
*One-time demo sign-in.*

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| Database | Supabase PostgreSQL with row level security |
| ORM and validation | Prisma 6, Zod 4 |
| Client data and state | TanStack Query 5, Zustand 5 |
| UI | Tailwind CSS 4, shadcn/ui (Radix), lucide-react |

## Local setup

You need Node.js 20.9 or later and a Supabase project.

1. Clone and install:

   ```bash
   git clone https://github.com/Aayush-1205/ai-governance.git
   cd ai-governance
   npm install
   ```

2. Create your environment file (do not overwrite an existing one):

   ```bash
   cp .env.example .env
   ```

3. Fill in `.env` from the Supabase dashboard:

   | Variable | Value |
   | --- | --- |
   | `DATABASE_URL` | Transaction pooler string, port 6543, with `?pgbouncer=true` |
   | `DIRECT_URL` | Direct connection, port 5432 (on IPv4 networks use the session pooler) |
   | `NEXT_PUBLIC_SUPABASE_URL` | Project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Publishable (anon) key. Never the service role key |

4. Create the client and tables:

   ```bash
   npm run db:generate
   npm run db:push
   ```

5. Paste the contents of `prisma/rls.sql` into the Supabase SQL Editor and run it.

6. Add the demo data and start:

   ```bash
   npm run db:seed
   npm run dev
   ```

   Open http://localhost:3000.

> **Warning:** `npm run db:reseed` is optional and destructive. It deletes the demo workspace and
> everything in it, including anything you or visitors added, then seeds it again.

## Scripts and verification

| Script | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm run lint` | ESLint |
| `npm run db:generate` | Generate the Prisma client |
| `npm run db:push` | Apply the schema to the database |
| `npm run db:migrate` | Create and apply a development migration (none are committed yet) |
| `npm run db:seed` | Add missing demo data; never overwrites edits |
| `npm run db:reseed` | Delete and rebuild the demo workspace |
| `npm run verify:engine` | Check scoring, rules and maturity |
| `npm run verify:ui` | Check colour usage, em dashes and contrast |

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Codebase rules](docs/RULES.md)
- [Decisions log](docs/DECISIONS.md)
- [Design direction](docs/DESIGN.md)

## Security and demo scope

This is a prototype. It uses a public demo workspace with **no real authentication** and no real
personal data. The persona you pick is only a label: anyone who can reach the app can read and
change the workspace. Do not deploy it publicly with real data until Supabase Auth and server-side
role checks (RBAC) are in place.
