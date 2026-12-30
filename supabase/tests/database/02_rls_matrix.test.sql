-- Security Matrix: Role-based CRUD isolation across all core modules (10 roles + anon)
-- Self-contained: creates ephemeral test users and fixtures inside BEGIN ... ROLLBACK,
-- so it works both after `supabase db reset` and with a restored production backup.

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET LOCAL search_path = public, extensions;

SELECT plan(24);

-- Helper: impersonate an authenticated user via PostgREST JWT claims
CREATE OR REPLACE FUNCTION pg_temp.impersonate_user(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
  PERFORM set_config('request.jwt.claims', json_build_object('sub', p_user_id::text, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', p_user_id::text, true);
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  EXECUTE 'SET LOCAL ROLE authenticated';
END;
$$;

-- Helper: impersonate anonymous client
CREATE OR REPLACE FUNCTION pg_temp.impersonate_anon()
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
  PERFORM set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  PERFORM set_config('request.jwt.claim.sub', '', true);
  PERFORM set_config('request.jwt.claim.role', 'anon', true);
  EXECUTE 'SET LOCAL ROLE anon';
END;
$$;

-- Ephemeral test users (one per role)
INSERT INTO auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
  created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token
) VALUES
  ('11111111-1111-4111-8111-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sec-admin@test.local', 'hash', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''),
  ('11111111-1111-4111-8111-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sec-user@test.local', 'hash', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''),
  ('11111111-1111-4111-8111-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sec-uge@test.local', 'hash', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''),
  ('11111111-1111-4111-8111-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sec-iirgd-user@test.local', 'hash', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''),
  ('11111111-1111-4111-8111-000000000005', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sec-iirgd-mgr@test.local', 'hash', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''),
  ('11111111-1111-4111-8111-000000000006', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sec-elec-user@test.local', 'hash', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''),
  ('11111111-1111-4111-8111-000000000007', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sec-elec-mgr@test.local', 'hash', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''),
  ('11111111-1111-4111-8111-000000000008', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sec-elec-adm@test.local', 'hash', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''),
  ('11111111-1111-4111-8111-000000000009', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sec-sch-user1@test.local', 'hash', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''),
  ('11111111-1111-4111-8111-000000000010', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sec-sch-mgr@test.local', 'hash', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''),
  ('11111111-1111-4111-8111-000000000011', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sec-sch-user2@test.local', 'hash', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');

UPDATE public.profiles SET role = 'admin', name = 'Sec Admin', is_active = true WHERE id = '11111111-1111-4111-8111-000000000001';
UPDATE public.profiles SET role = 'user', name = 'Sec User', is_active = true WHERE id = '11111111-1111-4111-8111-000000000002';
UPDATE public.profiles SET role = 'uge', name = 'Sec UGE', is_active = true WHERE id = '11111111-1111-4111-8111-000000000003';
UPDATE public.profiles SET role = 'iirgd_user', name = 'Sec IIRGD User', is_active = true WHERE id = '11111111-1111-4111-8111-000000000004';
UPDATE public.profiles SET role = 'iirgd_manager', name = 'Sec IIRGD Manager', is_active = true WHERE id = '11111111-1111-4111-8111-000000000005';
UPDATE public.profiles SET role = 'user-election', name = 'Sec Election User', is_active = true WHERE id = '11111111-1111-4111-8111-000000000006';
UPDATE public.profiles SET role = 'manager-election', name = 'Sec Election Manager', is_active = true WHERE id = '11111111-1111-4111-8111-000000000007';
UPDATE public.profiles SET role = 'admin-election', name = 'Sec Election Admin', is_active = true WHERE id = '11111111-1111-4111-8111-000000000008';
UPDATE public.profiles SET role = 'school-user', name = 'Sec School User 1', is_active = true WHERE id = '11111111-1111-4111-8111-000000000009';
UPDATE public.profiles SET role = 'school-manager', name = 'Sec School Manager', is_active = true WHERE id = '11111111-1111-4111-8111-000000000010';
UPDATE public.profiles SET role = 'school-user', name = 'Sec School User 2', is_active = true WHERE id = '11111111-1111-4111-8111-000000000011';

-- Ephemeral domain fixtures (inserted as superuser before switching roles)
INSERT INTO public.logs (id, user_id, action, description)
VALUES ('22222222-2222-4222-8222-000000000001', '11111111-1111-4111-8111-000000000001', 'SEC_TEST_LOG', 'Seeded for RLS test');

INSERT INTO public.iirgd_citizens (id, name, cpf, created_by)
VALUES ('22222222-2222-4222-8222-000000000002', 'SEC TEST CITIZEN', '99999999991', '11111111-1111-4111-8111-000000000004');

INSERT INTO public.iirgd_demands (id, citizen_id, station_code, status, created_by)
VALUES ('22222222-2222-4222-8222-000000000003', '22222222-2222-4222-8222-000000000002', '9999', 'new', '11111111-1111-4111-8111-000000000004');

INSERT INTO public.school_incidents (id, title, description, created_by)
VALUES
  ('22222222-2222-4222-8222-000000000004', 'Sec Incident User 1', 'Owned by school user 1', '11111111-1111-4111-8111-000000000009'),
  ('22222222-2222-4222-8222-000000000005', 'Sec Incident User 2', 'Owned by school user 2', '11111111-1111-4111-8111-000000000011');

INSERT INTO public.elections (id, name, election_date, created_by)
VALUES ('22222222-2222-4222-8222-000000000006', 'Sec Test Election', CURRENT_DATE, '11111111-1111-4111-8111-000000000008');

INSERT INTO public.election_votes (id, election_id, is_blank, is_null)
VALUES ('22222222-2222-4222-8222-000000000007', '22222222-2222-4222-8222-000000000006', true, false);

INSERT INTO public.demands (id, name, type, user_id)
VALUES ('22222222-2222-4222-8222-000000000008', 'Sec Test Demand', 'consumption', '11111111-1111-4111-8111-000000000003');

-- =============================================================================
-- SECTION A: ANONYMOUS (anon) BLOCKING
-- =============================================================================
SELECT pg_temp.impersonate_anon();

SELECT is((SELECT count(*)::int FROM public.profiles), 0, 'anon cannot read profiles');
SELECT is((SELECT count(*)::int FROM public.logs), 0, 'anon cannot read logs');
SELECT is((SELECT count(*)::int FROM public.iirgd_citizens), 0, 'anon cannot read iirgd_citizens');
SELECT is((SELECT count(*)::int FROM public.iirgd_demands), 0, 'anon cannot read iirgd_demands');
SELECT is((SELECT count(*)::int FROM public.school_incidents), 0, 'anon cannot read school_incidents');
SELECT is((SELECT count(*)::int FROM public.election_votes), 0, 'anon cannot read election_votes');

RESET ROLE;

-- =============================================================================
-- SECTION B: PROFILES & LOGS ISOLATION
-- =============================================================================
SELECT pg_temp.impersonate_user('11111111-1111-4111-8111-000000000002'); -- user

SELECT is(
  (SELECT count(*)::int FROM public.profiles WHERE id = '11111111-1111-4111-8111-000000000002'),
  1,
  'standard user can read own profile'
);
SELECT is(
  (SELECT count(*)::int FROM public.profiles WHERE id = '11111111-1111-4111-8111-000000000001'),
  0,
  'standard user cannot read admin profile'
);
SELECT is(
  (SELECT count(*)::int FROM public.logs WHERE id = '22222222-2222-4222-8222-000000000001'),
  0,
  'standard user cannot read logs'
);
SELECT throws_ok(
  $$INSERT INTO public.logs (user_id, action, description) VALUES ('11111111-1111-4111-8111-000000000001', 'SPOOF', 'forged')$$,
  '42501',
  NULL,
  'standard user cannot insert log pretending to be another user'
);

RESET ROLE;

SELECT pg_temp.impersonate_user('11111111-1111-4111-8111-000000000001'); -- admin
SELECT is(
  (SELECT count(*)::int FROM public.logs WHERE id = '22222222-2222-4222-8222-000000000001'),
  1,
  'admin can read logs'
);

RESET ROLE;

-- =============================================================================
-- SECTION C: IIRGD MODULE ISOLATION & ADMIN-ONLY DELETE
-- =============================================================================
SELECT pg_temp.impersonate_user('11111111-1111-4111-8111-000000000009'); -- school-user
SELECT is(
  (SELECT count(*)::int FROM public.iirgd_citizens WHERE id = '22222222-2222-4222-8222-000000000002'),
  0,
  'school-user cannot read iirgd_citizens'
);
SELECT is(
  (SELECT count(*)::int FROM public.iirgd_demands WHERE id = '22222222-2222-4222-8222-000000000003'),
  0,
  'school-user cannot read iirgd_demands'
);

RESET ROLE;

SELECT pg_temp.impersonate_user('11111111-1111-4111-8111-000000000005'); -- iirgd_manager
SELECT is(
  (SELECT count(*)::int FROM public.iirgd_demands WHERE id = '22222222-2222-4222-8222-000000000003'),
  1,
  'iirgd_manager can read iirgd_demands'
);

-- iirgd_manager must NOT be able to delete iirgd_demands (RLS silently deletes 0 rows)
WITH deleted AS (
  DELETE FROM public.iirgd_demands
  WHERE id = '22222222-2222-4222-8222-000000000003'
  RETURNING id
)
SELECT is((SELECT count(*)::int FROM deleted), 0, 'iirgd_manager cannot delete iirgd_demands');

RESET ROLE;

SELECT pg_temp.impersonate_user('11111111-1111-4111-8111-000000000001'); -- admin
WITH deleted AS (
  DELETE FROM public.iirgd_demands
  WHERE id = '22222222-2222-4222-8222-000000000003'
  RETURNING id
)
SELECT is((SELECT count(*)::int FROM deleted), 1, 'admin can delete iirgd_demands');

RESET ROLE;

-- =============================================================================
-- SECTION D: SCHOOL INCIDENTS ISOLATION
-- =============================================================================
SELECT pg_temp.impersonate_user('11111111-1111-4111-8111-000000000009'); -- school-user 1
SELECT is(
  (SELECT count(*)::int FROM public.school_incidents WHERE id IN ('22222222-2222-4222-8222-000000000004', '22222222-2222-4222-8222-000000000005')),
  1,
  'school-user can only read own school_incidents (not another school-user)'
);

RESET ROLE;

SELECT pg_temp.impersonate_user('11111111-1111-4111-8111-000000000010'); -- school-manager
SELECT is(
  (SELECT count(*)::int FROM public.school_incidents WHERE id IN ('22222222-2222-4222-8222-000000000004', '22222222-2222-4222-8222-000000000005')),
  2,
  'school-manager can read all school_incidents'
);

WITH deleted AS (
  DELETE FROM public.school_incidents
  WHERE id = '22222222-2222-4222-8222-000000000004'
  RETURNING id
)
SELECT is((SELECT count(*)::int FROM deleted), 0, 'school-manager cannot delete school_incidents');

RESET ROLE;

SELECT pg_temp.impersonate_user('11111111-1111-4111-8111-000000000004'); -- iirgd_user
SELECT is(
  (SELECT count(*)::int FROM public.school_incidents WHERE id = '22222222-2222-4222-8222-000000000004'),
  0,
  'iirgd_user cannot read school_incidents'
);

RESET ROLE;

-- =============================================================================
-- SECTION E: ELECTIONS ISOLATION
-- =============================================================================
SELECT pg_temp.impersonate_user('11111111-1111-4111-8111-000000000003'); -- uge
SELECT is(
  (SELECT count(*)::int FROM public.election_votes WHERE id = '22222222-2222-4222-8222-000000000007'),
  0,
  'uge user cannot read election_votes'
);

RESET ROLE;

SELECT pg_temp.impersonate_user('11111111-1111-4111-8111-000000000006'); -- user-election
SELECT is(
  (SELECT count(*)::int FROM public.election_votes WHERE id = '22222222-2222-4222-8222-000000000007'),
  1,
  'user-election can read election_votes'
);

RESET ROLE;

-- =============================================================================
-- SECTION F: DEMANDS OWNERSHIP PROTECTION
-- =============================================================================
SELECT pg_temp.impersonate_user('11111111-1111-4111-8111-000000000002'); -- user (not owner, not responsible)
WITH updated AS (
  UPDATE public.demands
  SET name = 'Hijacked Demand'
  WHERE id = '22222222-2222-4222-8222-000000000008'
  RETURNING id
)
SELECT is((SELECT count(*)::int FROM updated), 0, 'unrelated user cannot update another users demand');

WITH deleted AS (
  DELETE FROM public.demands
  WHERE id = '22222222-2222-4222-8222-000000000008'
  RETURNING id
)
SELECT is((SELECT count(*)::int FROM deleted), 0, 'unrelated user cannot delete another users demand');

RESET ROLE;

SELECT * FROM finish();

ROLLBACK;
