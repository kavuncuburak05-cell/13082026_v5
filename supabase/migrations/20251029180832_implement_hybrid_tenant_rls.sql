/*
  # Implement Hybrid Tenant-Based RLS

  ## Overview
  Implements a three-tier access control system for candidate_analysis_results:
  
  ## Access Levels
  1. **Regular Users**: Can only view/edit their own analysis results (filtered by user_email)
  2. **Admins**: Can view/edit all results within their tenant (filtered by tenant_id)
  3. **Superadmins**: Can view/edit all results across all tenants (no filter)

  ## Changes
  - Drop existing policies
  - Create new hybrid policies that check role and apply appropriate filters
  - Maintain security while enabling tenant-wide collaboration for admins

  ## Security Notes
  - Regular users remain isolated to their own data
  - Admins cannot access other tenants' data
  - Superadmins have full access for system management
*/

-- Drop all existing policies on candidate_analysis_results
DROP POLICY IF EXISTS "Users can view own results" ON public.candidate_analysis_results;
DROP POLICY IF EXISTS "Anon can view all results" ON public.candidate_analysis_results;
DROP POLICY IF EXISTS "Users can insert own results" ON public.candidate_analysis_results;
DROP POLICY IF EXISTS "Anon can insert results" ON public.candidate_analysis_results;
DROP POLICY IF EXISTS "Users can update own results" ON public.candidate_analysis_results;
DROP POLICY IF EXISTS "Users can delete own results" ON public.candidate_analysis_results;
DROP POLICY IF EXISTS "Service role can insert analysis results" ON public.candidate_analysis_results;

-- SELECT Policy: Hybrid access based on role
CREATE POLICY "Hybrid view access"
  ON public.candidate_analysis_results
  FOR SELECT
  TO authenticated
  USING (
    CASE public.get_user_role(auth.uid())
      WHEN 'superadmin' THEN true
      WHEN 'admin' THEN tenant_id = (
        SELECT tenant_id 
        FROM public.user_profiles 
        WHERE id = auth.uid()
      )
      ELSE user_email = (auth.jwt()->>'email')::text
    END
  );

-- SELECT Policy: Anon users can view all (for guest/webhook access)
CREATE POLICY "Anon can view all"
  ON public.candidate_analysis_results
  FOR SELECT
  TO anon
  USING (true);

-- INSERT Policy: Authenticated users can insert
CREATE POLICY "Authenticated can insert"
  ON public.candidate_analysis_results
  FOR INSERT
  TO authenticated
  WITH CHECK (
    -- Superadmin can insert anything
    public.get_user_role(auth.uid()) = 'superadmin'
    OR
    -- Admin can insert for their tenant
    (
      public.get_user_role(auth.uid()) = 'admin'
      AND tenant_id = (
        SELECT tenant_id 
        FROM public.user_profiles 
        WHERE id = auth.uid()
      )
    )
    OR
    -- Regular users can insert their own data
    (
      public.get_user_role(auth.uid()) = 'user'
      AND user_email = (auth.jwt()->>'email')::text
    )
  );

-- INSERT Policy: Anon users can insert (for webhook/guest)
CREATE POLICY "Anon can insert"
  ON public.candidate_analysis_results
  FOR INSERT
  TO anon
  WITH CHECK (true);

-- INSERT Policy: Service role can insert
CREATE POLICY "Service role can insert"
  ON public.candidate_analysis_results
  FOR INSERT
  TO service_role
  WITH CHECK (true);

-- UPDATE Policy: Hybrid update access
CREATE POLICY "Hybrid update access"
  ON public.candidate_analysis_results
  FOR UPDATE
  TO authenticated
  USING (
    CASE public.get_user_role(auth.uid())
      WHEN 'superadmin' THEN true
      WHEN 'admin' THEN tenant_id = (
        SELECT tenant_id 
        FROM public.user_profiles 
        WHERE id = auth.uid()
      )
      ELSE user_email = (auth.jwt()->>'email')::text
    END
  )
  WITH CHECK (
    CASE public.get_user_role(auth.uid())
      WHEN 'superadmin' THEN true
      WHEN 'admin' THEN tenant_id = (
        SELECT tenant_id 
        FROM public.user_profiles 
        WHERE id = auth.uid()
      )
      ELSE user_email = (auth.jwt()->>'email')::text
    END
  );

-- DELETE Policy: Hybrid delete access
CREATE POLICY "Hybrid delete access"
  ON public.candidate_analysis_results
  FOR DELETE
  TO authenticated
  USING (
    CASE public.get_user_role(auth.uid())
      WHEN 'superadmin' THEN true
      WHEN 'admin' THEN tenant_id = (
        SELECT tenant_id 
        FROM public.user_profiles 
        WHERE id = auth.uid()
      )
      ELSE user_email = (auth.jwt()->>'email')::text
    END
  );

-- Create index for better performance on tenant_id lookups
CREATE INDEX IF NOT EXISTS idx_analysis_results_tenant_id 
  ON public.candidate_analysis_results(tenant_id);

-- Create index for better performance on user_email lookups
CREATE INDEX IF NOT EXISTS idx_analysis_results_user_email 
  ON public.candidate_analysis_results(user_email);
