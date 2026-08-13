/*
  # Add Tenant Isolation to Analysis Results

  1. Problem
    - Current RLS policies don't check tenant_id
    - Users from different tenants could potentially see each other's data
    - Admins see ALL results, not just their tenant's results

  2. Solution
    - Add tenant_id check to all policies
    - Users can only see results from their own tenant
    - Admins can only see results from their own tenant
    - Multi-tenant isolation is enforced at database level

  3. Security
    - CRITICAL: Tenant isolation prevents cross-tenant data access
    - Users must match: tenant_id AND (user_email OR admin role)
    - Even admins are restricted to their own tenant
*/

-- Drop existing policies
DROP POLICY IF EXISTS "Users can view own analysis results" ON candidate_analysis_results;
DROP POLICY IF EXISTS "Users can update own analysis results" ON candidate_analysis_results;
DROP POLICY IF EXISTS "Users can delete own analysis results" ON candidate_analysis_results;

-- SELECT: Users see only their tenant's results
CREATE POLICY "Users can view own tenant analysis results"
  ON candidate_analysis_results
  FOR SELECT
  TO authenticated
  USING (
    -- Must be in the same tenant
    tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
    AND
    (
      -- User owns the result by user_id
      user_id = auth.uid()
      OR
      -- User owns the result by email
      user_email = (SELECT email FROM user_profiles WHERE id = auth.uid())
      OR
      -- User is admin (but only for their tenant)
      EXISTS (
        SELECT 1 
        FROM user_profiles 
        WHERE id = auth.uid() 
        AND role = 'admin'
        LIMIT 1
      )
    )
  );

-- UPDATE: Users can update only their tenant's results
CREATE POLICY "Users can update own tenant analysis results"
  ON candidate_analysis_results
  FOR UPDATE
  TO authenticated
  USING (
    tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
    AND
    (
      user_id = auth.uid()
      OR
      user_email = (SELECT email FROM user_profiles WHERE id = auth.uid())
      OR
      EXISTS (SELECT 1 FROM user_profiles WHERE id = auth.uid() AND role = 'admin' LIMIT 1)
    )
  )
  WITH CHECK (
    tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
    AND
    (
      user_id = auth.uid()
      OR
      user_email = (SELECT email FROM user_profiles WHERE id = auth.uid())
      OR
      EXISTS (SELECT 1 FROM user_profiles WHERE id = auth.uid() AND role = 'admin' LIMIT 1)
    )
  );

-- DELETE: Users can delete only their tenant's results
CREATE POLICY "Users can delete own tenant analysis results"
  ON candidate_analysis_results
  FOR DELETE
  TO authenticated
  USING (
    tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
    AND
    (
      user_id = auth.uid()
      OR
      user_email = (SELECT email FROM user_profiles WHERE id = auth.uid())
      OR
      EXISTS (SELECT 1 FROM user_profiles WHERE id = auth.uid() AND role = 'admin' LIMIT 1)
    )
  );

-- Add index for tenant-based queries
CREATE INDEX IF NOT EXISTS idx_analysis_results_tenant_user 
  ON candidate_analysis_results(tenant_id, user_id);

CREATE INDEX IF NOT EXISTS idx_analysis_results_tenant_email 
  ON candidate_analysis_results(tenant_id, user_email);
