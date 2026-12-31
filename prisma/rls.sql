-- Not run automatically. Paste into the Supabase SQL Editor AFTER the tables exist
-- (after `npm run db:push` or `npm run db:migrate`).
--
-- Why: Supabase exposes the `public` schema through PostgREST, and the anon key ships
-- to the browser. With RLS enabled and no policies, the `anon` and `authenticated`
-- roles can read and write nothing.
--
-- Prisma is unaffected: it connects server-side as the `postgres` role, which owns
-- these tables and bypasses RLS. That also means RLS does NOT isolate tenants in
-- Prisma queries. Always filter by organizationId in server code.
--
-- Re-run whenever you add a table, or if tables are dropped and recreated
-- (e.g. `prisma migrate reset`).

ALTER TABLE public."organizations"    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."users"            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."ai_systems"       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."risk_assessments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."mitigations"      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."audit_logs"       ENABLE ROW LEVEL SECURITY;

-- Created by `prisma migrate`; absent if you only used `db push`.
ALTER TABLE IF EXISTS public."_prisma_migrations" ENABLE ROW LEVEL SECURITY;

-- Check: every row should show rowsecurity = true.
SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename;
