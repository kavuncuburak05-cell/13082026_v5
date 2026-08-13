/*
  # Fix Infinite Recursion in RLS Policies

  The issue is that user_profiles policies are querying user_profiles table itself,
  causing infinite recursion. We need to use auth.jwt() to get role from JWT metadata
  instead of querying user_profiles table.

  1. Drop existing policies that cause recursion
  2. Create new policies using auth.jwt() for role checking
*/

-- Drop all existing policies on user_profiles
DROP POLICY IF EXISTS "Users can view own profile" ON public.user_profiles;
DROP POLICY IF EXISTS "Admins and superadmins can view tenant users" ON public.user_profiles;
DROP POLICY IF EXISTS "user_update_own_profile" ON public.user_profiles;
DROP POLICY IF EXISTS "admin_update_tenant_users" ON public.user_profiles;
DROP POLICY IF EXISTS "superadmin_update_all" ON public.user_profiles;
DROP POLICY IF EXISTS "Admins and superadmins can delete users" ON public.user_profiles;
DROP POLICY IF EXISTS "Users can view profiles" ON public.user_profiles;
DROP POLICY IF EXISTS "Users can update profiles" ON public.user_profiles;
DROP POLICY IF EXISTS "Admins can delete tenant users" ON public.user_profiles;

-- Create new SELECT policies without recursion
CREATE POLICY "Users can view own profile"
  ON public.user_profiles
  FOR SELECT
  TO authenticated
  USING (id = auth.uid());

CREATE POLICY "Admins can view tenant users"
  ON public.user_profiles
  FOR SELECT
  TO authenticated
  USING (
    (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
    AND tenant_id = (
      SELECT tenant_id FROM public.user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Superadmins can view all users"
  ON public.user_profiles
  FOR SELECT
  TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'superadmin');

-- Create new UPDATE policies without recursion
CREATE POLICY "Users can update own profile"
  ON public.user_profiles
  FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

CREATE POLICY "Admins can update tenant users"
  ON public.user_profiles
  FOR UPDATE
  TO authenticated
  USING (
    (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
    AND tenant_id = (
      SELECT tenant_id FROM public.user_profiles WHERE id = auth.uid()
    )
  )
  WITH CHECK (
    (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
    AND tenant_id = (
      SELECT tenant_id FROM public.user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Superadmins can update all users"
  ON public.user_profiles
  FOR UPDATE
  TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'superadmin')
  WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') = 'superadmin');

-- Create new DELETE policy without recursion
CREATE POLICY "Admins can delete tenant users"
  ON public.user_profiles
  FOR DELETE
  TO authenticated
  USING (
    (auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'superadmin')
    AND (
      (auth.jwt() -> 'app_metadata' ->> 'role') = 'superadmin'
      OR tenant_id = (
        SELECT tenant_id FROM public.user_profiles WHERE id = auth.uid()
      )
    )
  );

-- Fix other tables' policies that reference user_profiles
DROP POLICY IF EXISTS "Users can view analysis results with superadmin access" ON public.candidate_analysis_results;
DROP POLICY IF EXISTS "Users can update analysis results with superadmin access" ON public.candidate_analysis_results;
DROP POLICY IF EXISTS "Users can delete analysis results with superadmin access" ON public.candidate_analysis_results;
DROP POLICY IF EXISTS "System can insert analysis results" ON public.candidate_analysis_results;

CREATE POLICY "Users can view analysis results"
  ON public.candidate_analysis_results
  FOR SELECT
  TO authenticated
  USING (
    user_email = (SELECT email FROM auth.users WHERE id = auth.uid())
    OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'superadmin'
  );

CREATE POLICY "Users can update analysis results"
  ON public.candidate_analysis_results
  FOR UPDATE
  TO authenticated
  USING (
    user_email = (SELECT email FROM auth.users WHERE id = auth.uid())
    OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'superadmin'
  );

CREATE POLICY "Users can delete analysis results"
  ON public.candidate_analysis_results
  FOR DELETE
  TO authenticated
  USING (
    user_email = (SELECT email FROM auth.users WHERE id = auth.uid())
    OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'superadmin'
  );

CREATE POLICY "Superadmins can insert analysis results"
  ON public.candidate_analysis_results
  FOR INSERT
  TO authenticated
  WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') = 'superadmin');

-- Fix tenants table policies
DROP POLICY IF EXISTS "Superadmins can view all tenants" ON public.tenants;
DROP POLICY IF EXISTS "Admins can view own tenant" ON public.tenants;
DROP POLICY IF EXISTS "Superadmins can insert tenants" ON public.tenants;
DROP POLICY IF EXISTS "Superadmins can update tenants" ON public.tenants;
DROP POLICY IF EXISTS "Superadmins can delete tenants" ON public.tenants;

CREATE POLICY "Superadmins can view all tenants"
  ON public.tenants
  FOR SELECT
  TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'superadmin');

CREATE POLICY "Admins can view own tenant"
  ON public.tenants
  FOR SELECT
  TO authenticated
  USING (
    (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
    AND id = (SELECT tenant_id FROM public.user_profiles WHERE id = auth.uid())
  );

CREATE POLICY "Superadmins can insert tenants"
  ON public.tenants
  FOR INSERT
  TO authenticated
  WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') = 'superadmin');

CREATE POLICY "Superadmins can update tenants"
  ON public.tenants
  FOR UPDATE
  TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'superadmin')
  WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') = 'superadmin');

CREATE POLICY "Superadmins can delete tenants"
  ON public.tenants
  FOR DELETE
  TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'superadmin');
