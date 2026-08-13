/*
  # Simplify RLS Policies and Fix Permission Issues

  The main issues:
  1. "Admins can view tenant users" policy tries to SELECT from user_profiles
     within a SELECT policy, causing infinite recursion
  2. Need to avoid any subqueries that reference the same table in SELECT policies

  Solution:
  - Use SECURITY DEFINER functions to bypass RLS when needed
  - Simplify policies to avoid recursive checks
*/

-- Drop all problematic policies first
DROP POLICY IF EXISTS "Users can view own profile" ON public.user_profiles;
DROP POLICY IF EXISTS "Admins can view tenant users" ON public.user_profiles;
DROP POLICY IF EXISTS "Superadmins can view all users" ON public.user_profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.user_profiles;
DROP POLICY IF EXISTS "Admins can update tenant users" ON public.user_profiles;
DROP POLICY IF EXISTS "Superadmins can update all users" ON public.user_profiles;
DROP POLICY IF EXISTS "Admins can delete tenant users" ON public.user_profiles;

-- Drop candidate_analysis_results policies
DROP POLICY IF EXISTS "Authenticated users can insert analysis results" ON public.candidate_analysis_results;
DROP POLICY IF EXISTS "Users can view analysis results" ON public.candidate_analysis_results;
DROP POLICY IF EXISTS "Users can update analysis results" ON public.candidate_analysis_results;
DROP POLICY IF EXISTS "Users can delete analysis results" ON public.candidate_analysis_results;
DROP POLICY IF EXISTS "Superadmins can insert analysis results" ON public.candidate_analysis_results;

-- Drop tenants policies
DROP POLICY IF EXISTS "Admins can view own tenant" ON public.tenants;
DROP POLICY IF EXISTS "Superadmins can view all tenants" ON public.tenants;
DROP POLICY IF EXISTS "Superadmins can insert tenants" ON public.tenants;
DROP POLICY IF EXISTS "Superadmins can update tenants" ON public.tenants;
DROP POLICY IF EXISTS "Superadmins can delete tenants" ON public.tenants;

-- Create helper function to get user role safely
CREATE OR REPLACE FUNCTION public.get_user_role(user_id uuid)
RETURNS text
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT role FROM public.user_profiles WHERE id = user_id;
$$;

-- Create helper function to get user tenant safely
CREATE OR REPLACE FUNCTION public.get_user_tenant(user_id uuid)
RETURNS uuid
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT tenant_id FROM public.user_profiles WHERE id = user_id;
$$;

-- Create simple user_profiles policies using helper functions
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
    public.get_user_role(auth.uid()) = 'admin'
    AND tenant_id = public.get_user_tenant(auth.uid())
  );

CREATE POLICY "Superadmins can view all users"
  ON public.user_profiles
  FOR SELECT
  TO authenticated
  USING (public.get_user_role(auth.uid()) = 'superadmin');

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
    public.get_user_role(auth.uid()) = 'admin'
    AND tenant_id = public.get_user_tenant(auth.uid())
  )
  WITH CHECK (
    public.get_user_role(auth.uid()) = 'admin'
    AND tenant_id = public.get_user_tenant(auth.uid())
  );

CREATE POLICY "Superadmins can update all users"
  ON public.user_profiles
  FOR UPDATE
  TO authenticated
  USING (public.get_user_role(auth.uid()) = 'superadmin')
  WITH CHECK (public.get_user_role(auth.uid()) = 'superadmin');

CREATE POLICY "Admins can delete tenant users"
  ON public.user_profiles
  FOR DELETE
  TO authenticated
  USING (
    public.get_user_role(auth.uid()) IN ('admin', 'superadmin')
    AND (
      public.get_user_role(auth.uid()) = 'superadmin'
      OR tenant_id = public.get_user_tenant(auth.uid())
    )
  );

-- Recreate candidate_analysis_results policies
CREATE POLICY "Users can insert own analysis results"
  ON public.candidate_analysis_results
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_email = (SELECT email FROM auth.users WHERE id = auth.uid())
    OR public.get_user_role(auth.uid()) = 'superadmin'
  );

CREATE POLICY "Users can view own analysis results"
  ON public.candidate_analysis_results
  FOR SELECT
  TO authenticated
  USING (
    user_email = (SELECT email FROM auth.users WHERE id = auth.uid())
    OR public.get_user_role(auth.uid()) = 'superadmin'
  );

CREATE POLICY "Users can update own analysis results"
  ON public.candidate_analysis_results
  FOR UPDATE
  TO authenticated
  USING (
    user_email = (SELECT email FROM auth.users WHERE id = auth.uid())
    OR public.get_user_role(auth.uid()) = 'superadmin'
  );

CREATE POLICY "Users can delete own analysis results"
  ON public.candidate_analysis_results
  FOR DELETE
  TO authenticated
  USING (
    user_email = (SELECT email FROM auth.users WHERE id = auth.uid())
    OR public.get_user_role(auth.uid()) = 'superadmin'
  );

-- Recreate tenants policies
CREATE POLICY "Superadmins can view all tenants"
  ON public.tenants
  FOR SELECT
  TO authenticated
  USING (public.get_user_role(auth.uid()) = 'superadmin');

CREATE POLICY "Admins can view own tenant"
  ON public.tenants
  FOR SELECT
  TO authenticated
  USING (
    public.get_user_role(auth.uid()) = 'admin'
    AND id = public.get_user_tenant(auth.uid())
  );

CREATE POLICY "Superadmins can insert tenants"
  ON public.tenants
  FOR INSERT
  TO authenticated
  WITH CHECK (public.get_user_role(auth.uid()) = 'superadmin');

CREATE POLICY "Superadmins can update tenants"
  ON public.tenants
  FOR UPDATE
  TO authenticated
  USING (public.get_user_role(auth.uid()) = 'superadmin')
  WITH CHECK (public.get_user_role(auth.uid()) = 'superadmin');

CREATE POLICY "Superadmins can delete tenants"
  ON public.tenants
  FOR DELETE
  TO authenticated
  USING (public.get_user_role(auth.uid()) = 'superadmin');

-- Grant execute permissions on helper functions
GRANT EXECUTE ON FUNCTION public.get_user_role(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_tenant(uuid) TO authenticated;
