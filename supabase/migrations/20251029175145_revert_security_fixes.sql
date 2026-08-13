/*
  # Revert Security Fixes Migration

  This migration reverts all changes made in the fix_security_performance_issues migration
  and restores the original RLS policies.
*/

-- Drop the consolidated policies
DROP POLICY IF EXISTS "Users can view profiles" ON public.user_profiles;
DROP POLICY IF EXISTS "Users can update profiles" ON public.user_profiles;
DROP POLICY IF EXISTS "Admins can delete tenant users" ON public.user_profiles;

DROP POLICY IF EXISTS "Users can insert analysis results" ON public.candidate_analysis_results;
DROP POLICY IF EXISTS "Users can view analysis results" ON public.candidate_analysis_results;
DROP POLICY IF EXISTS "Users can update analysis results" ON public.candidate_analysis_results;
DROP POLICY IF EXISTS "Users can delete analysis results" ON public.candidate_analysis_results;

DROP POLICY IF EXISTS "Users can view tenants" ON public.tenants;
DROP POLICY IF EXISTS "Superadmins can manage tenants" ON public.tenants;

-- Restore original user_profiles policies
CREATE POLICY "Users can view own profile"
  ON public.user_profiles
  FOR SELECT
  TO authenticated
  USING (id = auth.uid());

CREATE POLICY "Admins and superadmins can view tenant users"
  ON public.user_profiles
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles up
      WHERE up.id = auth.uid()
      AND up.role IN ('admin', 'superadmin')
      AND (up.role = 'superadmin' OR up.tenant_id = user_profiles.tenant_id)
    )
  );

CREATE POLICY "user_update_own_profile"
  ON public.user_profiles
  FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

CREATE POLICY "admin_update_tenant_users"
  ON public.user_profiles
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles up
      WHERE up.id = auth.uid()
      AND up.role = 'admin'
      AND up.tenant_id = user_profiles.tenant_id
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.user_profiles up
      WHERE up.id = auth.uid()
      AND up.role = 'admin'
      AND up.tenant_id = user_profiles.tenant_id
    )
  );

CREATE POLICY "superadmin_update_all"
  ON public.user_profiles
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles
      WHERE id = auth.uid()
      AND role = 'superadmin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.user_profiles
      WHERE id = auth.uid()
      AND role = 'superadmin'
    )
  );

CREATE POLICY "Admins and superadmins can delete users"
  ON public.user_profiles
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles up
      WHERE up.id = auth.uid()
      AND up.role IN ('admin', 'superadmin')
      AND (up.role = 'superadmin' OR up.tenant_id = user_profiles.tenant_id)
    )
  );

-- Restore original candidate_analysis_results policies
CREATE POLICY "Authenticated users can insert analysis results"
  ON public.candidate_analysis_results
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_email = (SELECT email FROM auth.users WHERE id = auth.uid())
  );

CREATE POLICY "System can insert analysis results"
  ON public.candidate_analysis_results
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.user_profiles
      WHERE id = auth.uid()
      AND role = 'superadmin'
    )
  );

CREATE POLICY "Users can view analysis results with superadmin access"
  ON public.candidate_analysis_results
  FOR SELECT
  TO authenticated
  USING (
    user_email = (SELECT email FROM auth.users WHERE id = auth.uid())
    OR
    EXISTS (
      SELECT 1 FROM public.user_profiles up
      WHERE up.id = auth.uid()
      AND up.role = 'superadmin'
    )
  );

CREATE POLICY "Users can update analysis results with superadmin access"
  ON public.candidate_analysis_results
  FOR UPDATE
  TO authenticated
  USING (
    user_email = (SELECT email FROM auth.users WHERE id = auth.uid())
    OR
    EXISTS (
      SELECT 1 FROM public.user_profiles
      WHERE id = auth.uid()
      AND role = 'superadmin'
    )
  );

CREATE POLICY "Users can delete analysis results with superadmin access"
  ON public.candidate_analysis_results
  FOR DELETE
  TO authenticated
  USING (
    user_email = (SELECT email FROM auth.users WHERE id = auth.uid())
    OR
    EXISTS (
      SELECT 1 FROM public.user_profiles
      WHERE id = auth.uid()
      AND role = 'superadmin'
    )
  );

-- Restore original tenants policies
CREATE POLICY "Superadmins can view all tenants"
  ON public.tenants
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles
      WHERE id = auth.uid()
      AND role = 'superadmin'
    )
  );

CREATE POLICY "Admins can view own tenant"
  ON public.tenants
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles up
      WHERE up.id = auth.uid()
      AND up.role = 'admin'
      AND up.tenant_id = tenants.id
    )
  );

CREATE POLICY "Superadmins can insert tenants"
  ON public.tenants
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.user_profiles
      WHERE id = auth.uid()
      AND role = 'superadmin'
    )
  );

CREATE POLICY "Superadmins can update tenants"
  ON public.tenants
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles
      WHERE id = auth.uid()
      AND role = 'superadmin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.user_profiles
      WHERE id = auth.uid()
      AND role = 'superadmin'
    )
  );

CREATE POLICY "Superadmins can delete tenants"
  ON public.tenants
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles
      WHERE id = auth.uid()
      AND role = 'superadmin'
    )
  );

-- Restore original sync_user_role_to_jwt function
CREATE OR REPLACE FUNCTION public.sync_user_role_to_jwt()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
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

-- Restore the unused indexes
CREATE INDEX IF NOT EXISTS idx_candidates_portal_id ON public.candidates(portal_id);
CREATE INDEX IF NOT EXISTS idx_scraper_logs_portal_id ON public.scraper_logs(portal_id);
CREATE INDEX IF NOT EXISTS idx_analysis_results_tenant_user ON public.candidate_analysis_results(tenant_id, user_email);
CREATE INDEX IF NOT EXISTS idx_user_profiles_id_role ON public.user_profiles(id, role);

-- Keep the tenant_id index as it's still useful
-- The idx_user_profiles_tenant_id will remain
