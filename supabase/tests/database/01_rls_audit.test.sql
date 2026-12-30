-- Security Audit: Structural RLS, Policy Coverage, Anon Exposure & SECURITY DEFINER Hardening
-- Runs inside a transaction and rolls back automatically without modifying database state.

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET LOCAL search_path = public, extensions;

SELECT plan(5);

-- 1. Every table in the public schema MUST have Row Level Security enabled
SELECT is(
  (
    SELECT count(*)::int
    FROM pg_tables
    WHERE schemaname = 'public'
      AND rowsecurity = false
  ),
  0,
  'All tables in public schema must have RLS enabled'
);

-- 2. Every table in the public schema MUST have at least one RLS policy defined
SELECT is(
  (
    SELECT count(*)::int
    FROM pg_tables t
    WHERE t.schemaname = 'public'
      AND NOT EXISTS (
        SELECT 1
        FROM pg_policies p
        WHERE p.schemaname = 'public'
          AND p.tablename = t.tablename
      )
  ),
  0,
  'All tables in public schema must define at least one RLS policy'
);

-- 3. No RLS policy may grant unconditional (true) access to anon or public roles
SELECT is(
  (
    SELECT count(*)::int
    FROM pg_policies
    WHERE schemaname = 'public'
      AND ('anon' = ANY(roles) OR 'public' = ANY(roles))
      AND (qual = 'true' OR with_check = 'true')
  ),
  0,
  'No RLS policy in public schema may grant unconditional USING(true)/WITH CHECK(true) to anon or public'
);

-- 4. Critical SECURITY DEFINER functions MUST define an explicit search_path
SELECT is(
  (
    SELECT count(*)::int
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prosecdef = true
      AND p.proname IN (
        'generate_system_backup',
        'restore_system_backup',
        'is_admin',
        'can_read_own_profile',
        'can_create_school_incidents',
        'can_manage_school_incidents',
        'is_demand_responsible',
        'mark_school_incident_as_read',
        'handle_new_profile'
      )
      AND (
        p.proconfig IS NULL
        OR NOT EXISTS (
          SELECT 1
          FROM unnest(p.proconfig) AS cfg
          WHERE cfg LIKE 'search_path=%'
        )
      )
  ),
  0,
  'Critical SECURITY DEFINER functions must explicitly pin search_path'
);

-- 5. Confirm critical sensitive tables exist and have RLS enabled
SELECT is(
  (
    SELECT count(*)::int
    FROM pg_tables
    WHERE schemaname = 'public'
      AND rowsecurity = true
      AND tablename IN (
        'profiles',
        'logs',
        'demands',
        'iirgd_citizens',
        'iirgd_demands',
        'school_incidents',
        'school_incident_participants',
        'elections',
        'election_votes',
        'election_voters',
        'election_committee_members',
        'ballot_boxes'
      )
  ),
  12,
  'All 12 core sensitive domain tables must exist with RLS enabled'
);

SELECT * FROM finish();

ROLLBACK;
