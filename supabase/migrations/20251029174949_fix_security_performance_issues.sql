/*
  # Fix Security and Performance Issues

  1. Add Missing Index
    - Add index on `user_profiles.tenant_id` for foreign key performance

  2. Optimize RLS Policies
    - Replace `auth.uid()` with `(select auth.uid())` in all RLS policies
    - This prevents re-evaluation for each row, improving query performance

  3. Remove Unused Indexes
    - Drop unused indexes that are not being utilized

  4. Consolidate Multiple Permissive Policies
    - Combine multiple permissive policies into single policies where possible

  5. Fix Function Search Path
    - Set explicit search_path for function to prevent security issues
*/

-- 1. Add missing index for tenant_id foreign key
CREATE INDEX IF NOT EXISTS idx_user_profiles_tenant_id ON public.user_profiles(tenant_id);

-- 2. Drop and recreate RLS policies with optimized auth.uid() pattern

-- Drop existing policies for user_profiles
DROP POLICY IF EXISTS "user_update_own_profile" ON public.user_profiles;
DROP POLICY IF EXISTS "admin_update_tenant_users" ON public.user_profiles;
DROP POLICY IF EXISTS "superadmin_update_all" ON public.user_profiles;
DROP POLICY IF EXISTS "Admins and superadmins can view tenant users" ON public.user_profiles;
DROP POLICY IF EXISTS "Users can view own profile" ON public.user_profiles;
DROP POLICY IF EXISTS "Admins and superadmins can delete users" ON public.user_profiles;

-- Drop existing policies for candidate_analysis_results
DROP POLICY IF EXISTS "Users can view analysis results with superadmin access" ON public.candidate_analysis_results;
DROP POLICY IF EXISTS "Users can update analysis results with superadmin access" ON public.candidate_analysis_results;
DROP POLICY IF EXISTS "Users can delete analysis results with superadmin access" ON public.candidate_analysis_results;
DROP POLICY IF EXISTS "Authenticated users can insert analysis results" ON public.candidate_analysis_results;
DROP POLICY IF EXISTS "System can insert analysis results" ON public.candidate_analysis_results;

-- Drop existing policies for tenants
DROP POLICY IF EXISTS "Superadmins can view all tenants" ON public.tenants;
DROP POLICY IF EXISTS "Admins can view own tenant" ON public.tenants;
DROP POLICY IF EXISTS "Superadmins can insert tenants" ON public.tenants;
DROP POLICY IF EXISTS "Superadmins can update tenants" ON public.tenants;
DROP POLICY IF EXISTS "Superadmins can delete tenants" ON public.tenants;

-- Recreate user_profiles policies (consolidated and optimized)
CREATE POLICY "Users can view profiles"
  ON public.user_profiles
  FOR SELECT
  TO authenticated
  USING (
    id = (select auth.uid())
    OR
    (
      EXISTS (
        SELECT 1 FROM public.user_profiles up
        WHERE up.id = (select auth.uid())
        AND up.role IN ('admin', 'superadmin')
        AND (up.role = 'superadmin' OR up.tenant_id = user_profiles.tenant_id)
      )
    )
  );

CREATE POLICY "Users can update profiles"
  ON public.user_profiles
  FOR UPDATE
  TO authenticated
  USING (
    id = (select auth.uid())
    OR
    (
      EXISTS (
        SELECT 1 FROM public.user_profiles up
        WHERE up.id = (select auth.uid())
        AND up.role IN ('admin', 'superadmin')
        AND (up.role = 'superadmin' OR up.tenant_id = user_profiles.tenant_id)
      )
    )
  )
  WITH CHECK (
    id = (select auth.uid())
    OR
    (
      EXISTS (
        SELECT 1 FROM public.user_profiles up
        WHERE up.id = (select auth.uid())
        AND up.role IN ('admin', 'superadmin')
        AND (up.role = 'superadmin' OR up.tenant_id = user_profiles.tenant_id)
      )
    )
  );

CREATE POLICY "Admins can delete tenant users"
  ON public.user_profiles
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles up
      WHERE up.id = (select auth.uid())
      AND up.role IN ('admin', 'superadmin')
      AND (up.role = 'superadmin' OR up.tenant_id = user_profiles.tenant_id)
    )
  );

-- Recreate candidate_analysis_results policies (consolidated and optimized)
CREATE POLICY "Users can insert analysis results"
  ON public.candidate_analysis_results
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_email = (SELECT email FROM auth.users WHERE id = (select auth.uid()))
    OR
    EXISTS (
      SELECT 1 FROM public.user_profiles
      WHERE id = (select auth.uid())
      AND role = 'superadmin'
    )
  );

CREATE POLICY "Users can view analysis results"
  ON public.candidate_analysis_results
  FOR SELECT
  TO authenticated
  USING (
    user_email = (SELECT email FROM auth.users WHERE id = (select auth.uid()))
    OR
    EXISTS (
      SELECT 1 FROM public.user_profiles up
      WHERE up.id = (select auth.uid())
      AND up.role = 'superadmin'
    )
  );

CREATE POLICY "Users can update analysis results"
  ON public.candidate_analysis_results
  FOR UPDATE
  TO authenticated
  USING (
    user_email = (SELECT email FROM auth.users WHERE id = (select auth.uid()))
    OR
    EXISTS (
      SELECT 1 FROM public.user_profiles
      WHERE id = (select auth.uid())
      AND role = 'superadmin'
    )
  );

CREATE POLICY "Users can delete analysis results"
  ON public.candidate_analysis_results
  FOR DELETE
  TO authenticated
  USING (
    user_email = (SELECT email FROM auth.users WHERE id = (select auth.uid()))
    OR
    EXISTS (
      SELECT 1 FROM public.user_profiles
      WHERE id = (select auth.uid())
      AND role = 'superadmin'
    )
  );

-- Recreate tenants policies (consolidated and optimized)
CREATE POLICY "Users can view tenants"
  ON public.tenants
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles up
      WHERE up.id = (select auth.uid())
      AND (
        up.role = 'superadmin'
        OR (up.role = 'admin' AND up.tenant_id = tenants.id)
      )
    )
  );

CREATE POLICY "Superadmins can manage tenants"
  ON public.tenants
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles
      WHERE id = (select auth.uid())
      AND role = 'superadmin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.user_profiles
      WHERE id = (select auth.uid())
      AND role = 'superadmin'
    )
  );

-- 3. Remove unused indexes
DROP INDEX IF EXISTS public.idx_candidates_portal_id;
DROP INDEX IF EXISTS public.idx_scraper_logs_portal_id;
DROP INDEX IF EXISTS public.idx_analysis_results_tenant_user;
DROP INDEX IF EXISTS public.idx_user_profiles_id_role;

-- 4. Fix function search path mutability
CREATE OR REPLACE FUNCTION public.sync_user_role_to_jwt()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  UPDATE auth.users
  SET raw_app_meta_data = jsonb_set(
    COALESCE(raw_app_meta_data, '{}'::jsonb),
    '{role}',
    to_jsonb(NEW.role)
  )
  WHERE id = NEW.id;
  
  RETURN NEW;
END;
$$;
