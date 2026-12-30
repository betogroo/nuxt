-- Migration: 20261230103000_restrict_iirgd_demands_delete_to_admin.sql
-- Description: Replace the broad FOR ALL policy on public.iirgd_demands with explicit policies
--              so that SELECT/INSERT/UPDATE remain available to admin, iirgd_user, and iirgd_manager,
--              while DELETE is strictly restricted to admin users only.

DROP POLICY IF EXISTS "Admin and IIRGD full access on iirgd_demands" ON public.iirgd_demands;
DROP POLICY IF EXISTS "IIRGD roles can read iirgd_demands" ON public.iirgd_demands;
DROP POLICY IF EXISTS "IIRGD roles can insert iirgd_demands" ON public.iirgd_demands;
DROP POLICY IF EXISTS "IIRGD roles can update iirgd_demands" ON public.iirgd_demands;
DROP POLICY IF EXISTS "Only admin can delete iirgd_demands" ON public.iirgd_demands;

CREATE POLICY "IIRGD roles can read iirgd_demands"
  ON public.iirgd_demands
  FOR SELECT
  TO authenticated
  USING (
    public.get_my_current_role() IN ('admin'::public.user_role, 'iirgd_user'::public.user_role, 'iirgd_manager'::public.user_role)
  );

CREATE POLICY "IIRGD roles can insert iirgd_demands"
  ON public.iirgd_demands
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.get_my_current_role() IN ('admin'::public.user_role, 'iirgd_user'::public.user_role, 'iirgd_manager'::public.user_role)
  );

CREATE POLICY "IIRGD roles can update iirgd_demands"
  ON public.iirgd_demands
  FOR UPDATE
  TO authenticated
  USING (
    public.get_my_current_role() IN ('admin'::public.user_role, 'iirgd_user'::public.user_role, 'iirgd_manager'::public.user_role)
  )
  WITH CHECK (
    public.get_my_current_role() IN ('admin'::public.user_role, 'iirgd_user'::public.user_role, 'iirgd_manager'::public.user_role)
  );

CREATE POLICY "Only admin can delete iirgd_demands"
  ON public.iirgd_demands
  FOR DELETE
  TO authenticated
  USING (public.is_admin());
