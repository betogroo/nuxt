-- Security Escalation & RPC Authorization Tests
-- Self-contained: tests privilege escalation attempts, created_by spoofing, and admin-only RPCs.

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET LOCAL search_path = public, extensions;

SELECT plan(10);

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

-- Ephemeral users
INSERT INTO auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
  created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token
) VALUES
  ('33333333-3333-4333-8333-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'esc-admin@test.local', 'hash', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''),
  ('33333333-3333-4333-8333-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'esc-user@test.local', 'hash', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''),
  ('33333333-3333-4333-8333-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'esc-iirgd-mgr@test.local', 'hash', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''),
  ('33333333-3333-4333-8333-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'esc-sch-user@test.local', 'hash', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');

UPDATE public.profiles SET role = 'admin', name = 'Esc Admin', is_active = true WHERE id = '33333333-3333-4333-8333-000000000001';
UPDATE public.profiles SET role = 'user', name = 'Esc User', is_active = true WHERE id = '33333333-3333-4333-8333-000000000002';
UPDATE public.profiles SET role = 'iirgd_manager', name = 'Esc IIRGD Mgr', is_active = true WHERE id = '33333333-3333-4333-8333-000000000003';
UPDATE public.profiles SET role = 'school-user', name = 'Esc School User', is_active = true WHERE id = '33333333-3333-4333-8333-000000000004';

-- 1. Self-promotion of role in profiles MUST be rejected
SELECT pg_temp.impersonate_user('33333333-3333-4333-8333-000000000002'); -- user
SELECT throws_ok(
  $$UPDATE public.profiles SET role = 'admin' WHERE id = '33333333-3333-4333-8333-000000000002'$$,
  '42501',
  NULL,
  'standard user cannot self-promote role to admin'
);

-- 2. Updating own non-privileged profile fields (name) MUST still succeed
SELECT lives_ok(
  $$UPDATE public.profiles SET name = 'Esc User Renamed' WHERE id = '33333333-3333-4333-8333-000000000002'$$,
  'standard user can update own name without changing role'
);

-- 3. Updating another user's profile MUST affect 0 rows
WITH updated AS (
  UPDATE public.profiles
  SET name = 'Hacked Admin'
  WHERE id = '33333333-3333-4333-8333-000000000001'
  RETURNING id
)
SELECT is((SELECT count(*)::int FROM updated), 0, 'standard user cannot update another users profile');

-- 4. Standard user MUST be blocked from generate_system_backup()
SELECT throws_ok(
  $$SELECT public.generate_system_backup()$$,
  'P0001',
  'Acesso negado: apenas administradores podem gerar backups do sistema.',
  'standard user cannot execute generate_system_backup()'
);

-- 5. Standard user MUST be blocked from restore_system_backup()
SELECT throws_ok(
  $$SELECT public.restore_system_backup('{}'::jsonb)$$,
  'P0001',
  'Acesso negado: apenas administradores podem restaurar backups do sistema.',
  'standard user cannot execute restore_system_backup()'
);

RESET ROLE;

-- 6. Manager-level non-admin (iirgd_manager) MUST also be blocked from backup RPCs
SELECT pg_temp.impersonate_user('33333333-3333-4333-8333-000000000003'); -- iirgd_manager
SELECT throws_ok(
  $$SELECT public.generate_system_backup()$$,
  'P0001',
  'Acesso negado: apenas administradores podem gerar backups do sistema.',
  'iirgd_manager cannot execute generate_system_backup()'
);
SELECT throws_ok(
  $$SELECT public.restore_system_backup('{}'::jsonb)$$,
  'P0001',
  'Acesso negado: apenas administradores podem restaurar backups do sistema.',
  'iirgd_manager cannot execute restore_system_backup()'
);

RESET ROLE;

-- 7. Anon MUST be blocked from backup RPCs
SELECT pg_temp.impersonate_anon();
SELECT throws_ok(
  $$SELECT public.generate_system_backup()$$,
  NULL,
  NULL,
  'anon cannot execute generate_system_backup()'
);
SELECT throws_ok(
  $$SELECT public.restore_system_backup('{}'::jsonb)$$,
  NULL,
  NULL,
  'anon cannot execute restore_system_backup()'
);

RESET ROLE;

-- 8. created_by spoofing on school_incidents MUST be rejected by RLS
SELECT pg_temp.impersonate_user('33333333-3333-4333-8333-000000000004'); -- school-user
SELECT throws_ok(
  $$
    INSERT INTO public.school_incidents (id, title, description, created_by)
    VALUES (
      '44444444-4444-4444-8444-000000000001',
      'Spoof Attempt',
      'Trying to attribute to admin',
      '33333333-3333-4333-8333-000000000001'
    )
  $$,
  '42501',
  NULL,
  'school_incidents rejects forged created_by via RLS'
);

RESET ROLE;

SELECT * FROM finish();

ROLLBACK;
